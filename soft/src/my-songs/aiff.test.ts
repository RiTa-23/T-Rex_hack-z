import { describe, expect, it } from "vite-plus/test";
import {
  aiffFrameCount,
  aiffToWav,
  isAiffHeader,
  parseAiff,
  readExtended,
  toWav,
} from "#/my-songs/aiff";

// テスト用の AIFF を組み立てる。samples はチャンネルを交互に並べた値。
function buildAiff({
  channels = 2,
  bitDepth = 16,
  sampleRate = 44_100,
  samples,
  compression,
  ssndOffset = 0,
  extraChunk = false,
}: {
  channels?: number;
  bitDepth?: number;
  sampleRate?: number;
  samples: number[];
  compression?: "NONE" | "sowt" | "ima4";
  ssndOffset?: number;
  extraChunk?: boolean;
}): Uint8Array<ArrayBuffer> {
  const littleEndian = compression === "sowt";
  const width = bitDepth / 8;
  const parts: number[] = [];
  const text = (value: string) => parts.push(...Array.from(value, (c) => c.charCodeAt(0)));
  const u32 = (value: number) =>
    parts.push((value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
  const u16 = (value: number) => parts.push((value >>> 8) & 255, value & 255);

  text("FORM");
  u32(0); // あとで埋める
  text(compression ? "AIFC" : "AIFF");

  // 奇数長のチャンク。詰め物 1 バイトを読み飛ばせるか確かめる。
  if (extraChunk) {
    text("NAME");
    u32(3);
    text("abc");
    parts.push(0);
  }

  text("COMM");
  u32(compression ? 18 + 4 + 2 : 18);
  u16(channels);
  u32(samples.length / channels);
  u16(bitDepth);
  parts.push(...extended(sampleRate));
  if (compression) {
    text(compression);
    parts.push(0, 0); // 空の名前 (pstring) と詰め物
  }

  text("SSND");
  u32(8 + ssndOffset + samples.length * width);
  u32(ssndOffset);
  u32(0);
  for (let i = 0; i < ssndOffset; i++) parts.push(0xee);
  for (const sample of samples) {
    const bytes: number[] = [];
    for (let b = width - 1; b >= 0; b--) bytes.push((sample >> (b * 8)) & 255);
    parts.push(...(littleEndian ? bytes.reverse() : bytes));
  }

  const result = new Uint8Array(parts);
  new DataView(result.buffer).setUint32(4, result.length - 8);
  return result;
}

function extended(value: number): number[] {
  const exponent = Math.floor(Math.log2(value));
  const mantissa = BigInt(value) << BigInt(63 - exponent);
  const bytes = [((exponent + 16383) >> 8) & 255, (exponent + 16383) & 255];
  for (let b = 7; b >= 0; b--) bytes.push(Number((mantissa >> BigInt(b * 8)) & 255n));
  return bytes;
}

function readWav(wav: Uint8Array) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const text = (at: number) => String.fromCharCode(...wav.subarray(at, at + 4));
  const dataSize = view.getUint32(40, true);
  return {
    riff: text(0),
    wave: text(8),
    channels: view.getUint16(22, true),
    sampleRate: view.getUint32(24, true),
    bitDepth: view.getUint16(34, true),
    dataSize,
    samples: Array.from({ length: dataSize / 2 }, (_, i) => view.getInt16(44 + i * 2, true)),
  };
}

describe("AIFF を見分ける", () => {
  it("FORM と AIFF / AIFC で見分ける", () => {
    expect(isAiffHeader(buildAiff({ samples: [0, 0] }))).toBe(true);
    expect(isAiffHeader(buildAiff({ samples: [0, 0], compression: "sowt" }))).toBe(true);
    expect(isAiffHeader(new TextEncoder().encode("RIFF....WAVEfmt "))).toBe(false);
    expect(isAiffHeader(new Uint8Array(4))).toBe(false);
  });
});

describe("サンプルレート (80bit の浮動小数点)", () => {
  it.each([44_100, 48_000, 22_050, 96_000])("%i を読める", (rate) => {
    const view = new DataView(new Uint8Array(extended(rate)).buffer);
    expect(readExtended(view, 0)).toBe(rate);
  });
});

describe("AIFF を WAV にする", () => {
  const samples = [0, 1, -1, 32_767, -32_768, 0x1234];

  it("CD と同じ 16bit ステレオの AIFF を、値を変えずに WAV にする", () => {
    const wav = readWav(toWav(parseAiff(buildAiff({ samples }))));
    expect(wav).toEqual({
      riff: "RIFF",
      wave: "WAVE",
      channels: 2,
      sampleRate: 44_100,
      bitDepth: 16,
      dataSize: samples.length * 2,
      samples,
    });
  });

  it("AIFC の sowt (リトルエンディアン) と NONE も読める", () => {
    for (const compression of ["sowt", "NONE"] as const) {
      expect(readWav(toWav(parseAiff(buildAiff({ samples, compression })))).samples).toEqual(
        samples,
      );
    }
  });

  it("SSND の offset と、奇数長のチャンクの詰め物を読み飛ばす", () => {
    const aiff = buildAiff({ samples, ssndOffset: 3, extraChunk: true });
    expect(readWav(toWav(parseAiff(aiff))).samples).toEqual(samples);
  });

  it("モノラルと、ほかのサンプルレートもそのまま引き継ぐ", () => {
    const wav = readWav(toWav(parseAiff(buildAiff({ channels: 1, sampleRate: 48_000, samples }))));
    expect(wav.channels).toBe(1);
    expect(wav.sampleRate).toBe(48_000);
    expect(wav.samples).toEqual(samples);
  });

  it("8bit と 24bit は、上位 16bit にする", () => {
    const eight = readWav(
      toWav(parseAiff(buildAiff({ bitDepth: 8, samples: [1, -1, 127, -128] }))),
    );
    expect(eight.samples).toEqual([256, -256, 32_512, -32_768]);
    const twentyFour = parseAiff(buildAiff({ bitDepth: 24, samples: [0x123456, -0x123456] }));
    expect(readWav(toWav(twentyFour)).samples).toEqual([0x1234, -0x1235]);
  });

  it("途中で切れたファイルは、そろっているフレームだけを使う", () => {
    const aiff = buildAiff({ samples });
    const pcm = parseAiff(aiff.subarray(0, aiff.length - 3));
    expect(pcm.frames).toBe(2);
    expect(readWav(toWav(pcm)).samples).toEqual(samples.slice(0, 4));
  });

  it("圧縮した AIFC と、AIFF でないファイルはエラーにする", () => {
    expect(() => parseAiff(buildAiff({ samples, compression: "ima4" }))).toThrow("ima4");
    expect(() => parseAiff(new TextEncoder().encode("RIFF....WAVEfmt "))).toThrow();
  });

  it("Blob から読み、進み具合を 1 まで知らせて、audio/wav の Blob を返す", async () => {
    const progress: number[] = [];
    const wav = await aiffToWav(new Blob([buildAiff({ samples })]), (ratio) =>
      progress.push(ratio),
    );
    expect(wav.type).toBe("audio/wav");
    expect(readWav(new Uint8Array(await wav.arrayBuffer())).samples).toEqual(samples);
    expect(progress.at(-1)).toBe(1);
  });
});

describe("AIFF の長さだけを読む", () => {
  it("COMM チャンクのフレーム数を返す", () => {
    const aiff = buildAiff({ samples: [1, 2, 3, 4, 5, 6], extraChunk: true });
    expect(aiffFrameCount(aiff.subarray(0, 64))).toBe(3);
  });

  it("AIFF でなければ undefined", () => {
    expect(aiffFrameCount(new TextEncoder().encode("RIFF....WAVEfmt "))).toBeUndefined();
  });
});
