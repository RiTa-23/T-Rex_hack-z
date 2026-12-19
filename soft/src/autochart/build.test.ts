import { describe, expect, it } from "vite-plus/test";

import { BAR_LIMITS, CHORD_LIMIT } from "#/autochart/assign";
import { analyzeAudio, toSong } from "#/autochart/build";
import { synthesize } from "#/autochart/synth";
import { APPROACH_MS, PARTS } from "#/config";
import { createScore, STEPS_PER_BAR } from "#/score/chart";

const META = { id: "custom", title: "てすと", artist: "じぶん", music: "blob:test", gain: 1 };

describe.each([
  { bpm: 120, firstBarMs: 500 },
  { bpm: 97.5, firstBarMs: 1200 },
  { bpm: 158, firstBarMs: 300 },
])("BPM $bpm の曲 (最初の小節は $firstBarMs ミリ秒)", ({ bpm, firstBarMs }) => {
  const durationMs = 30_000;
  const analysis = analyzeAudio(synthesize({ bpm, firstBarMs, durationMs }));
  const barMs = (60_000 / bpm) * 4;
  // 解析で使うのは、拍の位置に立ち上がりが乗っているところ。頭の無音のぶんは何小節前でもよいので、小節の長さで割った余りで比べる。
  const offset = (((analysis.firstBarMs - firstBarMs) % barMs) + barMs) % barMs;

  it("BPM を当てる", () => {
    expect(analysis.bpm).toBeCloseTo(bpm, 1);
  });

  it("小節の頭を 20 ミリ秒以内で当てる", () => {
    expect(Math.min(offset, barMs - offset)).toBeLessThan(20);
  });

  it("バスドラムを太鼓、スネアをカスタネット、ハイハットをトライアングルにする", () => {
    // 曲の頭と最後の小節は、置かない決まりがあるので除いて見る。
    const middle = (part: (typeof PARTS)[number]["id"]) => analysis.bars[part].slice(2, -1);
    const onSteps = (bars: string[], steps: number[]) =>
      bars.every((bar) =>
        bar.split("").every((mark, step) => mark === "." || steps.includes(step)),
      );
    expect(onSteps(middle("taiko"), [0, 4])).toBe(true);
    expect(onSteps(middle("castanets"), [2, 6])).toBe(true);
    expect(onSteps(middle("triangle"), [1, 3, 5, 7])).toBe(true);
    // 叩くところがある程度は拾えている。
    expect(middle("taiko").filter((bar) => bar === "x...x...").length).toBeGreaterThan(
      middle("taiko").length / 2,
    );
  });

  it("ハンドベルは和音が変わる小節の頭で鳴らす", () => {
    const bells = analysis.bars.handbell.slice(2, -1);
    expect(bells.filter((bar) => bar[0] === "x").length).toBeGreaterThan(bells.length / 2);
  });

  it("小節ごと・同時に叩く数の上限を守る", () => {
    for (const { id } of PARTS) {
      for (const bar of analysis.bars[id]) {
        expect(bar).toMatch(/^[x.]{8}$/);
        expect(bar.split("").filter((mark) => mark === "x").length).toBeLessThanOrEqual(
          BAR_LIMITS[id],
        );
      }
    }
    const lastBar = analysis.bars.taiko.length - 1;
    for (let bar = 0; bar < lastBar; bar++) {
      for (let step = 0; step < STEPS_PER_BAR; step++) {
        const together = PARTS.filter(({ id }) => analysis.bars[id][bar][step] === "x");
        expect(together.length).toBeLessThanOrEqual(CHORD_LIMIT);
      }
    }
  });

  it("Song にすると、遊べる形の譜面になる", () => {
    const song = toSong(analysis, META);
    const { entries } = createScore(song, 0);
    // 最初のノーツは、レーンの上から流れてくるのが見えるように、曲が始まってから少したってから。
    expect(entries[0].time).toBeGreaterThan(APPROACH_MS);
    // 最後は全員で同時に叩く。
    const last = entries.at(-1)!.time;
    expect(entries.filter((entry) => entry.time === last)).toHaveLength(PARTS.length);
    // 区切りは 8 小節ずつで、どのパートも同じ小節の数。
    for (const section of song.sections) {
      expect(section.bars.taiko.length).toBeLessThanOrEqual(8);
      for (const { id } of PARTS) expect(section.bars[id]).toHaveLength(section.bars.taiko.length);
    }
  });
});

it("進み具合を 0 から 1 まで、減らさずに知らせる", () => {
  const ratios: number[] = [];
  analyzeAudio(synthesize({ bpm: 120, firstBarMs: 500, durationMs: 5_000 }), (ratio) =>
    ratios.push(ratio),
  );
  expect(ratios.at(-1)).toBe(1);
  expect(ratios.every((ratio, index) => index === 0 || ratio >= ratios[index - 1])).toBe(true);
});

it("とても短い曲でも、流し始めてすぐのところにはノーツを置かない", () => {
  const song = toSong(
    analyzeAudio(synthesize({ bpm: 120, firstBarMs: 500, durationMs: 3_000 })),
    META,
  );
  for (const { time } of createScore(song, 0).entries) expect(time).toBeGreaterThan(APPROACH_MS);
});

it("BPM は 80〜180 の範囲に収める", () => {
  const { bpm } = analyzeAudio(synthesize({ bpm: 79.9, firstBarMs: 500, durationMs: 20_000 }));
  expect(bpm).toBeGreaterThanOrEqual(80);
  expect(bpm).toBeLessThan(180);
});
