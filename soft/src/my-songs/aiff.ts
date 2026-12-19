// AIFF を WAV に変換する。Mac に入れた音楽 CD は、Finder で 1 曲ずつ .aiff として見える。
// decodeAudioData が AIFF を読めるのは Safari だけなので、受け取った時点で WAV にしてから解析・保存する。
// 対応するのは、圧縮していない PCM の AIFF と、AIFC の NONE (ビッグエンディアン) と sowt (リトルエンディアン)。
// 書き出す WAV は 16bit。CD の曲は元から 16bit なので、音は変わらない。

/** AIFF の中身。data は PCM の本体 (元のファイルのバイト列の一部)。 */
export type AiffPcm = {
  channels: number;
  sampleRate: number;
  bitDepth: number;
  frames: number;
  littleEndian: boolean;
  data: Uint8Array;
};

/** 先頭 12 バイトで、AIFF / AIFC かを見分ける。拡張子や MIME は当てにしない。 */
export function isAiffHeader(head: Uint8Array): boolean {
  if (head.length < 12) return false;
  const text = (from: number) => String.fromCharCode(...head.subarray(from, from + 4));
  return text(0) === "FORM" && (text(8) === "AIFF" || text(8) === "AIFC");
}

export async function isAiff(file: Blob): Promise<boolean> {
  return isAiffHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
}

/** AIFF のバイト列を読む。対応しない形式ならエラーにする。 */
export function parseAiff(bytes: Uint8Array): AiffPcm {
  if (!isAiffHeader(bytes)) throw new Error("AIFF ではありません");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const aifc = fourCC(bytes, 8) === "AIFC";

  let comm: Omit<AiffPcm, "data"> | undefined;
  let data: Uint8Array | undefined;
  let at = 12;
  while (at + 8 <= bytes.length) {
    const id = fourCC(bytes, at);
    const size = view.getUint32(at + 4);
    const body = at + 8;
    if (id === "COMM") comm = readComm(bytes, view, body, aifc);
    if (id === "SSND") {
      // offset は本体の前の詰め物の長さ。blockSize は使わない。
      const offset = view.getUint32(body);
      const start = body + 8 + offset;
      data = bytes.subarray(start, Math.min(body + size, bytes.length));
    }
    // チャンクの長さが奇数なら、1 バイト詰め物が入る。
    at = body + size + (size % 2);
  }

  if (!comm) throw new Error("COMM チャンクがありません");
  if (!data) throw new Error("SSND チャンクがありません");
  const frameBytes = comm.channels * (comm.bitDepth / 8);
  // ファイルが途中で切れているときは、そろっているフレームだけを使う。
  const frames = Math.min(comm.frames, Math.floor(data.length / frameBytes));
  return { ...comm, frames, data: data.subarray(0, frames * frameBytes) };
}

function readComm(
  bytes: Uint8Array,
  view: DataView,
  body: number,
  aifc: boolean,
): Omit<AiffPcm, "data"> {
  const channels = view.getUint16(body);
  const frames = view.getUint32(body + 2);
  const bitDepth = view.getUint16(body + 6);
  const sampleRate = readExtended(view, body + 8);
  let littleEndian = false;
  if (aifc) {
    const compression = fourCC(bytes, body + 18);
    if (compression === "sowt") littleEndian = true;
    else if (compression !== "NONE") throw new Error(`圧縮した AIFC (${compression}) は読めません`);
  }
  if (channels < 1) throw new Error("チャンネルがありません");
  if (![8, 16, 24, 32].includes(bitDepth)) throw new Error(`${bitDepth}bit の AIFF は読めません`);
  if (!(sampleRate > 0)) throw new Error("サンプルレートが読めません");
  return { channels, sampleRate, bitDepth, frames, littleEndian };
}

/** 80bit の拡張精度浮動小数点 (サンプルレートの書き方)。 */
export function readExtended(view: DataView, at: number): number {
  const signAndExponent = view.getUint16(at);
  const high = view.getUint32(at + 2);
  const low = view.getUint32(at + 6);
  const exponent = signAndExponent & 0x7fff;
  const sign = signAndExponent & 0x8000 ? -1 : 1;
  if (exponent === 0 && high === 0 && low === 0) return 0;
  return sign * (high * 2 ** 32 + low) * 2 ** (exponent - 16383 - 63);
}

/** PCM を 16bit の WAV (RIFF) にする。 */
export function toWav(pcm: AiffPcm): Uint8Array<ArrayBuffer> {
  const { channels, sampleRate, bitDepth, frames, littleEndian, data } = pcm;
  const samples = frames * channels;
  const dataSize = samples * 2;
  const wav = new Uint8Array(44 + dataSize);
  const view = new DataView(wav.buffer);
  const writeText = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) wav[at + i] = text.charCodeAt(i);
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // リニア PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, dataSize, true);

  const width = bitDepth / 8;
  // 16bit の AIFF は、バイトを入れ替えるだけ。いちばん多い形 (CD) なので速く済ませる。
  if (bitDepth === 16) {
    for (let i = 0; i < samples; i++) {
      const from = i * 2;
      const to = 44 + from;
      if (littleEndian) {
        wav[to] = data[from];
        wav[to + 1] = data[from + 1];
      } else {
        wav[to] = data[from + 1];
        wav[to + 1] = data[from];
      }
    }
    return wav;
  }
  // ほかのビット数は、上位 16bit を取り出す。AIFF の 8bit は符号付きなので、そのまま上位に置けばよい。
  for (let i = 0; i < samples; i++) {
    const from = i * width;
    const most = littleEndian ? data[from + width - 1] : data[from];
    const next = width === 1 ? 0 : littleEndian ? data[from + width - 2] : data[from + 1];
    wav[44 + i * 2] = next;
    wav[44 + i * 2 + 1] = most;
  }
  return wav;
}

/**
 * ファイルを読み切ってから WAV にする。CD から読むのは遅いので、読んだ割合を onProgress に渡す (0 から 1)。
 */
export async function aiffToWav(
  file: Blob,
  onProgress: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const bytes = await readAll(file, onProgress, signal);
  return new Blob([toWav(parseAiff(bytes))], { type: "audio/wav" });
}

// signal が来たら、読むのをやめる (先読みした曲がいらなくなったときなど)。
async function readAll(
  file: Blob,
  onProgress: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const bytes = new Uint8Array(file.size);
  const reader = file.stream().getReader();
  let read = 0;
  for (;;) {
    if (signal?.aborted) {
      await reader.cancel();
      throw new Error("とりやめました");
    }
    const { done, value } = await reader.read();
    if (done) break;
    bytes.set(value.subarray(0, Math.max(0, bytes.length - read)), read);
    read += value.length;
    onProgress(file.size === 0 ? 1 : Math.min(1, read / file.size));
  }
  return bytes;
}

/**
 * AIFF の頭のバイト列から、曲の長さ (1 チャンネルあたりのサンプル数) だけを読む。
 * COMM チャンクは本体より前にあるので、頭の数 KB を読めば足りる。見つからなければ undefined。
 */
export function aiffFrameCount(head: Uint8Array): number | undefined {
  if (!isAiffHeader(head)) return undefined;
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let at = 12;
  while (at + 8 <= head.length) {
    const size = view.getUint32(at + 4);
    if (fourCC(head, at) === "COMM") {
      return at + 8 + 6 <= head.length ? view.getUint32(at + 8 + 2) : undefined;
    }
    at += 8 + size + (size % 2);
  }
  return undefined;
}

/** ファイルの頭を読んで、AIFF の長さ (1 チャンネルあたりのサンプル数) を返す。AIFF でなければ undefined。 */
export async function readAiffFrameCount(file: Blob): Promise<number | undefined> {
  return aiffFrameCount(new Uint8Array(await file.slice(0, 4096).arrayBuffer()));
}

function fourCC(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + 4));
}
