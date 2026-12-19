import type { Audio } from "#/autochart/onset";

// テスト用に、テンポと小節の頭が分かっている曲を合成する。
// 1・3 拍目にバスドラム、2・4 拍目にスネア、8 分の裏にハイハット、小節ごとに変わる和音を鳴らす。

export type SynthOptions = {
  bpm: number;
  /** 最初の小節の頭のミリ秒。これより前は無音。 */
  firstBarMs: number;
  durationMs: number;
  sampleRate?: number;
};

/** 小節ごとに C → F → G → Am と変わる和音 (Hz)。 */
const CHORDS = [
  [261.6, 329.6, 392.0],
  [349.2, 440.0, 523.3],
  [392.0, 493.9, 587.3],
  [440.0, 523.3, 659.3],
];

export function synthesize({
  bpm,
  firstBarMs,
  durationMs,
  sampleRate = 22_050,
}: SynthOptions): Audio {
  const samples = new Float32Array(Math.floor((durationMs / 1000) * sampleRate));
  const beatMs = 60_000 / bpm;
  const random = seeded(1);

  const add = (startMs: number, lengthMs: number, wave: (seconds: number) => number) => {
    const from = Math.floor((startMs / 1000) * sampleRate);
    const to = Math.min(samples.length, from + Math.floor((lengthMs / 1000) * sampleRate));
    for (let index = Math.max(0, from); index < to; index++) {
      samples[index] += wave((index - from) / sampleRate);
    }
  };

  for (let beat = 0; firstBarMs + beat * beatMs < durationMs; beat++) {
    const at = firstBarMs + beat * beatMs;
    if (beat % 4 === 0) {
      const chord = CHORDS[(beat / 4) % CHORDS.length];
      add(at, beatMs * 4, (t) =>
        chord.reduce((sum, hz) => sum + 0.08 * Math.sin(2 * Math.PI * hz * t), 0),
      );
    }
    if (beat % 2 === 0) {
      // バスドラム: 低いサイン波がすぐ消える。
      add(at, 150, (t) => 0.8 * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t / 0.06));
    } else {
      // スネア: 中くらいの高さの音の束がすぐ消える。
      const partials = Array.from({ length: 12 }, () => 300 + random() * 2700);
      add(
        at,
        120,
        (t) =>
          partials.reduce((sum, hz) => sum + 0.06 * Math.sin(2 * Math.PI * hz * t), 0) *
          Math.exp(-t / 0.04),
      );
    }
    // ハイハット: 8 分の裏に、高い音がごく短く。
    add(
      at + beatMs / 2,
      60,
      (t) =>
        0.15 *
        (Math.sin(2 * Math.PI * 8_000 * t) + Math.sin(2 * Math.PI * 9_500 * t)) *
        Math.exp(-t / 0.015),
    );
  }
  return { channels: [samples], sampleRate };
}

// 毎回同じ並びになる乱数 (0 以上 1 未満)。
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}
