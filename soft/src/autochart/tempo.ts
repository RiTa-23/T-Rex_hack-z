import { frameAt, sampleAt, timeAt, type Onsets } from "#/autochart/onset";

// 立ち上がりの並びから、BPM と拍の位置を推定する。
// 候補の BPM ごとに、拍の位置に立ち上がりがどれだけ乗るかを数え、いちばん乗る BPM と位置を選ぶ。
// テンポは曲の頭から終わりまで変わらないものとする。

/** 推定する BPM の範囲。今の曲 (97.5〜158) に合わせる。倍や半分は、この範囲に折りたたむ。 */
export const BPM_RANGE = { min: 80, max: 180 } as const;

export type Tempo = {
  bpm: number;
  /** 拍の頭の 1 つの時刻のミリ秒。曲の頭から 1 拍ぶんのあいだにある。 */
  beatMs: number;
};

/** 荒く探すときの BPM の刻み。 */
const COARSE_STEP = 0.05;
/** 細かく探すときの BPM の刻みと、荒い答えのまわりを探す幅。 */
const FINE_STEP = 0.005;
const FINE_SPAN = 0.1;
/** 人が書く BPM は 0.5 刻みのことが多い。拍への乗り方がこの割合より落ちなければ、0.5 刻みに丸める。 */
const SNAP_RATIO = 0.98;

/** onProgress には、0 から 1 までの進み具合を渡す。 */
export function estimateTempo(onsets: Onsets, onProgress?: (ratio: number) => void): Tempo {
  // 少しぼかしてから見る。立ち上がりの位置が区間 1 つぶんずれても拾えるように。
  const envelope = smooth(onsets.envelope.all, 1.5);

  let best: { bpm: number; phase: number; score: number } = {
    bpm: BPM_RANGE.min,
    phase: 0,
    score: -Infinity,
  };
  for (let bpm = BPM_RANGE.min; bpm < BPM_RANGE.max; bpm += COARSE_STEP) {
    const candidate = bestPhase(envelope, onsets, bpm, 1);
    if (candidate.score > best.score) best = { bpm, ...candidate };
    onProgress?.((bpm - BPM_RANGE.min) / (BPM_RANGE.max - BPM_RANGE.min));
  }
  const coarse = best.bpm;
  // 細かく探すときも BPM_RANGE の外には出ない。
  const fineMin = Math.max(BPM_RANGE.min, coarse - FINE_SPAN);
  const fineMax = Math.min(BPM_RANGE.max, coarse + FINE_SPAN);
  for (let bpm = fineMin; bpm <= fineMax; bpm += FINE_STEP) {
    const candidate = bestPhase(envelope, onsets, bpm, 0.25);
    if (candidate.score > best.score) best = { bpm, ...candidate };
  }
  const snapped = Math.round(best.bpm * 2) / 2;
  const atSnapped = bestPhase(envelope, onsets, snapped, 0.25);
  if (atSnapped.score >= best.score * SNAP_RATIO) best = { bpm: snapped, ...atSnapped };
  else best.bpm = Math.round(best.bpm * 100) / 100;

  onProgress?.(1);
  const periodMs = 60_000 / best.bpm;
  const beatMs = timeAt(onsets, best.phase);
  return { bpm: best.bpm, beatMs: ((beatMs % periodMs) + periodMs) % periodMs };
}

// bpm で拍を打ったとき、立ち上がりがいちばん乗る拍の位置 (区間の番号) と、そのときの乗り方。
// 拍の頭に加えて、8 分の裏にも半分の重みで乗っていればよしとする。
function bestPhase(
  envelope: Float32Array,
  onsets: Onsets,
  bpm: number,
  resolution: number,
): { phase: number; score: number } {
  const period = (onsets.frameRate * 60) / bpm;
  const beats = Math.floor(envelope.length / period);
  let best = { phase: 0, score: -Infinity };
  for (let phase = 0; phase < period; phase += resolution) {
    let score = 0;
    for (let beat = 0; beat < beats; beat++) {
      const frame = phase + beat * period;
      score += sampleAt(envelope, frame) + 0.5 * sampleAt(envelope, frame + period / 2);
    }
    if (score > best.score) best = { phase, score };
  }
  return { phase: best.phase, score: best.score / Math.max(1, beats) };
}

/**
 * 小節の頭 (1 拍目) の位置。和音はたいてい小節の頭で変わるので、前と後ろで響き (クロマ) がいちばん変わる位置を選ぶ。
 * 曲の頭から 1 小節ぶんのあいだの時刻を返す。
 * 候補は拍の頭だけでなく 8 分の裏も入れる。裏拍が強い曲では、estimateTempo の拍が裏に乗ることがあるため。
 * 低い音 (バスドラム) は 1・3 拍目と 2・4 拍目で曲ごとに強さが違い、当てにならなかった。
 */
export function findFirstBar(onsets: Onsets, { bpm, beatMs }: Tempo): number {
  const periodMs = 60_000 / bpm;
  const stepMs = periodMs / 2;
  const steps = Math.floor((onsets.durationMs - beatMs) / stepMs);
  const scores = Array.from({ length: 8 }, () => 0);
  // 前後 2 拍ぶんが曲に収まる位置だけを見る。曲の頭や終わりでは、無音と比べて変わったように見えてしまう。
  for (let step = 4; step < steps - 4; step++) {
    const ms = beatMs + step * stepMs;
    // 1 拍ぶんと 2 拍ぶんの両方で比べる。1 拍だけだと、3 拍目で和音が変わる曲に迷う。
    for (const span of [1, 2]) scores[step % 8] += chordChangeAt(onsets, ms, periodMs * span);
  }
  const head = scores.indexOf(Math.max(...scores));
  return (beatMs + head * stepMs) % (periodMs * 4);
}

/** 時刻 ms の前後 spanMs ずつで、響き (クロマ) がどれだけ変わるか。0 (同じ) 〜 1。 */
export function chordChangeAt(onsets: Onsets, ms: number, spanMs: number): number {
  const frame = frameAt(onsets, ms);
  const span = (spanMs * onsets.frameRate) / 1000;
  const before = meanChroma(onsets.chroma, frame - span, frame);
  const after = meanChroma(onsets.chroma, frame, frame + span);
  // 片方が無音なら、和音が変わったとは言えない。
  if (!before || !after) return 0;
  return 1 - dot(before, after);
}

// 区間 from から to の前までのクロマを平均し、長さ 1 にそろえる。
// 無音なら undefined。
function meanChroma(chroma: Float32Array, from: number, to: number): Float64Array | undefined {
  const result = new Float64Array(12);
  const frames = chroma.length / 12;
  for (let frame = Math.max(0, Math.ceil(from)); frame < Math.min(frames, to); frame++) {
    for (let pitch = 0; pitch < 12; pitch++) result[pitch] += chroma[frame * 12 + pitch];
  }
  const norm = Math.hypot(...result);
  if (norm < 1e-6) return undefined;
  return result.map((value) => value / norm);
}

function dot(a: Float64Array, b: Float64Array): number {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

// ガウス窓でぼかす。sigma は区間の数。
function smooth(values: Float32Array, sigma: number): Float32Array {
  const radius = Math.ceil(sigma * 3);
  const kernel = Array.from({ length: radius * 2 + 1 }, (_, index) =>
    Math.exp(-0.5 * ((index - radius) / sigma) ** 2),
  );
  const total = kernel.reduce((sum, value) => sum + value, 0);
  const result = new Float32Array(values.length);
  for (let index = 0; index < values.length; index++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const at = index + k;
      if (at >= 0 && at < values.length) sum += values[at] * kernel[k + radius];
    }
    result[index] = sum / total;
  }
  return result;
}
