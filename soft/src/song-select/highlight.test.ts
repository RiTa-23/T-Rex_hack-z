import { describe, expect, it } from "vite-plus/test";

import type { Audio } from "#/autochart/onset";
import { cutExcerpt, findHighlight, loudnessDb } from "#/song-select/highlight";

const RATE = 8000;

/** 区間ごとに振幅を決めた正弦波。parts は [長さの秒, 振幅] の並び。 */
function synth(parts: [seconds: number, amplitude: number][], channels = 2): Audio {
  const total = parts.reduce((sum, [seconds]) => sum + Math.round(seconds * RATE), 0);
  const samples = new Float32Array(total);
  let offset = 0;
  for (const [seconds, amplitude] of parts) {
    const length = Math.round(seconds * RATE);
    for (let index = 0; index < length; index++) {
      samples[offset + index] = amplitude * Math.sin((2 * Math.PI * 440 * (offset + index)) / RATE);
    }
    offset += length;
  }
  return { channels: Array.from({ length: channels }, () => samples.slice()), sampleRate: RATE };
}

describe("findHighlight", () => {
  it("大きい音が続くところの頭を選ぶ", () => {
    const audio = synth([
      [60, 0.1],
      [30, 0.8],
      [60, 0.1],
    ]);
    expect(findHighlight(audio, { lengthMs: 20_000 })).toBe(60_000);
  });

  it("大きい音が流す長さより長く続いても、大きくなったところから流す", () => {
    const audio = synth([
      [50, 0.1],
      [60, 0.8],
      [40, 0.1],
    ]);
    expect(findHighlight(audio, { lengthMs: 20_000 })).toBe(50_000);
  });

  it("出だしの大きい音は選ばない", () => {
    // 頭の 10 秒がいちばん大きいが、曲の頭 15% (18 秒) までは選ばない。
    const audio = synth([
      [10, 1],
      [50, 0.1],
      [25, 0.6],
      [35, 0.1],
    ]);
    expect(findHighlight(audio, { lengthMs: 20_000 })).toBe(60_000);
  });

  it("テンポがわかれば、小節の頭に合わせる", () => {
    // 120 BPM で 1 小節 2 秒、最初の小節は 0.5 秒から。大きくなるのは 61 秒からなので、61.5 秒の小節を選ぶ。
    const audio = synth([
      [61, 0.1],
      [30, 0.8],
      [60, 0.1],
    ]);
    const start = findHighlight(audio, { lengthMs: 20_000, bpm: 120, firstBarMs: 500 });
    expect((start - 500) % 2000).toBe(0);
    expect(start).toBe(60_500);
  });

  it("流す長さより短い曲は、頭から流す", () => {
    expect(findHighlight(synth([[15, 0.5]]), { lengthMs: 20_000 })).toBe(0);
  });

  it("出だしを飛ばすと選べない短い曲でも、流せる範囲に収める", () => {
    const start = findHighlight(
      synth([
        [5, 0.1],
        [17, 0.8],
      ]),
      { lengthMs: 20_000 },
    );
    expect(start).toBeGreaterThanOrEqual(0);
    expect(start).toBeLessThanOrEqual(2_000);
  });
});

describe("loudnessDb", () => {
  it("無音は下限にそろえ、大きい音ほど大きい", () => {
    const loudness = loudnessDb(
      synth([
        [1, 0],
        [1, 0.1],
        [1, 1],
      ]),
      100,
    );
    expect(loudness).toHaveLength(30);
    expect(loudness[0]).toBe(-60);
    expect(loudness[15]).toBeCloseTo(-23, 0);
    expect(loudness[25]).toBeCloseTo(-3, 0);
  });
});

describe("cutExcerpt", () => {
  it("決めた範囲を切り出し、頭と終わりを 0 にする", () => {
    const audio = synth([[10, 1]], 1);
    const [excerpt] = cutExcerpt(audio, 2000, 3000, 500);
    expect(excerpt).toHaveLength(3 * RATE);
    expect(excerpt[0]).toBe(0);
    expect(Math.abs(excerpt[excerpt.length - 1])).toBeLessThan(1e-3);
    // 真ん中は元の波形のまま。
    const middle = 1.5 * RATE;
    expect(excerpt[middle]).toBe(audio.channels[0][2 * RATE + middle]);
  });

  it("曲の終わりを越える分は切り詰める", () => {
    const [excerpt] = cutExcerpt(synth([[4, 1]], 1), 3000, 5000, 200);
    expect(excerpt).toHaveLength(RATE);
  });
});
