import { createFft } from "#/ultrasonic/fft";

// 曲の波形から、音の立ち上がりの強さ (オンセット) を周波数帯ごとに求める。
// 短い区間ごとに FFT し、前の区間より強くなった成分だけを足す (spectral flux)。

/** decodeAudioData の結果と同じ中身。チャンネルごとの波形とサンプリング周波数。 */
export type Audio = { channels: Float32Array[]; sampleRate: number };

/** 立ち上がりを分けて見る周波数帯。 */
export type Band = "low" | "mid" | "high" | "all";

export type Onsets = {
  /** 1 秒あたりの区間の数。envelope の 1 つぶんが 1000 / frameRate ミリ秒。 */
  frameRate: number;
  /** 曲の長さのミリ秒。 */
  durationMs: number;
  /** 区間 0 の時刻のミリ秒。区間 i は startMs + i * 1000 / frameRate。区間の真ん中を、その区間の時刻とする。 */
  startMs: number;
  /** 帯ごとの立ち上がりの強さ。0 以上で、まわりより強く立ち上がったところほど大きい。 */
  envelope: Record<Band, Float32Array>;
  /** 区間ごとの音の大きさ (全帯域の強さの和)。静かな出だしを見分けるのに使う。 */
  energy: Float32Array;
  /** 区間ごとの、ド〜シの 12 音の強さ (クロマ)。区間 i の値は chroma[i * 12 + 音]。和音が変わるところを探すのに使う。 */
  chroma: Float32Array;
  /**
   * 曲全体での、低い帯と高い帯の音の強さ。全帯域の平均を 1 とした比。
   * 低い音が厚い曲ほど low が、高い音がよく鳴る曲ほど high が大きい。背景の絵を選ぶのに使う。
   */
  balance: { low: number; high: number };
};

/** 解析する周波数。これより高いサンプリング周波数の曲は、間引いてから見る。 */
const TARGET_RATE = 22_050;
/** FFT の長さ。22.05kHz で約 46 ミリ秒。 */
const FRAME = 1024;
/** 区間をずらす幅。22.05kHz で約 12 ミリ秒。 */
const HOP = 256;
/** 帯の境目の周波数 (Hz)。低い音はバスドラム、高い音はハイハット、そのあいだはスネアやクラップ。 */
const BANDS: Record<Exclude<Band, "all">, [number, number]> = {
  low: [30, 180],
  mid: [180, 4_000],
  high: [6_000, 11_025],
};
/** まわりの平均を引くときの幅のミリ秒。ずっと鳴っている音を立ち上がりと見なさないため。 */
const LOCAL_MEAN_MS = 400;

/** onProgress には、0 から 1 までの進み具合を渡す。 */
export function detectOnsets(audio: Audio, onProgress?: (ratio: number) => void): Onsets {
  const { samples, sampleRate } = toMono(audio);
  const frames = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  const frameRate = sampleRate / HOP;
  const fft = createFft(FRAME);
  const window = hann(FRAME);
  const binHz = sampleRate / FRAME;
  const bandBins = Object.fromEntries(
    Object.entries(BANDS).map(([band, [from, to]]) => [
      band,
      [Math.max(1, Math.round(from / binHz)), Math.min(FRAME / 2, Math.round(to / binHz))],
    ]),
  ) as Record<Exclude<Band, "all">, [number, number]>;

  const raw: Record<Band, Float32Array> = {
    low: new Float32Array(frames),
    mid: new Float32Array(frames),
    high: new Float32Array(frames),
    all: new Float32Array(frames),
  };
  const energy = new Float32Array(frames);
  const chroma = new Float32Array(frames * 12);
  const pitchOf = chromaBins(FRAME, sampleRate);
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  let previous = new Float64Array(FRAME / 2 + 1);
  let current = new Float64Array(FRAME / 2 + 1);
  const step = Math.max(1, Math.floor(frames / 50));
  // 帯ごとの強さの、曲全体の合計。目 1 つあたりにならしてから足す。
  const level = { low: 0, high: 0, all: 0 };

  for (let frame = 0; frame < frames; frame++) {
    const offset = frame * HOP;
    for (let index = 0; index < FRAME; index++) {
      re[index] = samples[offset + index] * window[index];
      im[index] = 0;
    }
    fft.transform(re, im);
    // 大きな音に引っぱられすぎないよう、強さは対数で縮める。
    for (let bin = 0; bin <= FRAME / 2; bin++) {
      current[bin] = Math.log1p(100 * Math.hypot(re[bin], im[bin]));
    }
    let total = 0;
    for (let bin = 1; bin <= FRAME / 2; bin++) {
      total += current[bin];
      const rise = current[bin] - previous[bin];
      if (rise > 0) raw.all[frame] += rise;
    }
    energy[frame] = total;
    level.all += total / (FRAME / 2);
    for (const [bin, pitch] of pitchOf) chroma[frame * 12 + pitch] += current[bin];
    for (const band of ["low", "mid", "high"] as const) {
      const [from, to] = bandBins[band];
      let flux = 0;
      let sum = 0;
      for (let bin = from; bin < to; bin++) {
        sum += current[bin];
        const rise = current[bin] - previous[bin];
        if (rise > 0) flux += rise;
      }
      if (band !== "mid") level[band] += sum / Math.max(1, to - from);
      // 帯の幅でならし、帯どうしを比べやすくする。
      raw[band][frame] = flux / Math.max(1, to - from);
    }
    raw.all[frame] /= FRAME / 2;
    [previous, current] = [current, previous];
    if (frame === 0) raw.all[0] = raw.low[0] = raw.mid[0] = raw.high[0] = 0;
    if (frame % step === 0) onProgress?.(frame / frames);
  }
  onProgress?.(1);

  const width = Math.max(1, Math.round((LOCAL_MEAN_MS / 1000) * frameRate));
  const envelope = Object.fromEntries(
    Object.entries(raw).map(([band, values]) => [band, aboveLocalMean(values, width)]),
  ) as Record<Band, Float32Array>;
  return {
    frameRate,
    durationMs: (samples.length / sampleRate) * 1000,
    startMs: (FRAME / 2 / sampleRate) * 1000,
    envelope,
    energy,
    chroma,
    balance: {
      low: level.low / Math.max(level.all, Number.EPSILON),
      high: level.high / Math.max(level.all, Number.EPSILON),
    },
  };
}

/** 時刻 ms の区間の番号。小数になる。 */
export function frameAt({ frameRate, startMs }: Onsets, ms: number): number {
  return ((ms - startMs) * frameRate) / 1000;
}

/** 区間の番号 frame の時刻のミリ秒。 */
export function timeAt({ frameRate, startMs }: Onsets, frame: number): number {
  return startMs + (frame * 1000) / frameRate;
}

/** values の小数の位置 frame の値。前後の区間から直線で補う。範囲の外は 0。 */
export function sampleAt(values: ArrayLike<number>, frame: number): number {
  const index = Math.floor(frame);
  if (index < 0 || index >= values.length) return 0;
  const next = index + 1 < values.length ? values[index + 1] : 0;
  return values[index] + (next - values[index]) * (frame - index);
}

/** values の frame から前後 radius 区間のうち、いちばん大きい値。 */
export function peakNear(values: ArrayLike<number>, frame: number, radius: number): number {
  let peak = 0;
  const from = Math.max(0, Math.ceil(frame - radius));
  const to = Math.min(values.length - 1, Math.floor(frame + radius));
  for (let index = from; index <= to; index++) peak = Math.max(peak, values[index]);
  return peak;
}

// チャンネルを混ぜて 1 本にし、TARGET_RATE くらいまで間引く。間引くときは隣どうしの平均を取る。
function toMono({ channels, sampleRate }: Audio): { samples: Float32Array; sampleRate: number } {
  const factor = Math.max(1, Math.round(sampleRate / TARGET_RATE));
  const length = Math.floor((channels[0]?.length ?? 0) / factor);
  const samples = new Float32Array(length);
  const scale = 1 / (factor * Math.max(1, channels.length));
  for (const channel of channels) {
    for (let index = 0; index < length; index++) {
      let sum = 0;
      for (let k = 0; k < factor; k++) sum += channel[index * factor + k];
      samples[index] += sum * scale;
    }
  }
  return { samples, sampleRate: sampleRate / factor };
}

/** 和音を見る周波数の範囲 (Hz)。低すぎる音は FFT の目が粗く、音の高さを分けられない。 */
const CHROMA_RANGE = [130, 2_000] as const;

// FFT の目ごとに、ド〜シのどの音か (0 がド) を決める。
function chromaBins(size: number, sampleRate: number): [number, number][] {
  const pairs: [number, number][] = [];
  for (let bin = 1; bin <= size / 2; bin++) {
    const hz = (bin * sampleRate) / size;
    if (hz < CHROMA_RANGE[0] || hz > CHROMA_RANGE[1]) continue;
    const midi = 69 + 12 * Math.log2(hz / 440);
    pairs.push([bin, ((Math.round(midi) % 12) + 12) % 12]);
  }
  return pairs;
}

function hann(size: number): Float64Array {
  return Float64Array.from(
    { length: size },
    (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size),
  );
}

// まわり width 区間ぶんの平均を引き、負になったところは 0 にする。
function aboveLocalMean(values: Float32Array, width: number): Float32Array {
  const result = new Float32Array(values.length);
  const prefix = new Float64Array(values.length + 1);
  for (let index = 0; index < values.length; index++)
    prefix[index + 1] = prefix[index] + values[index];
  for (let index = 0; index < values.length; index++) {
    const from = Math.max(0, index - width);
    const to = Math.min(values.length, index + width + 1);
    const mean = (prefix[to] - prefix[from]) / (to - from);
    result[index] = Math.max(0, values[index] - mean);
  }
  return result;
}
