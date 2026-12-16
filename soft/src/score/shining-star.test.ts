import { describe, expect, it } from "vite-plus/test";

import { APPROACH_MS, PARTS } from "#/config";
import { createScore, sections, STEPS_PER_BAR, toSteps } from "#/score/shining-star";

describe("シャイニングスターの譜面", () => {
  it.each(sections)(
    "$name は、どのパートも小節の数がそろい、1 小節が 8 文字になっている",
    ({ bars }) => {
      for (const { id } of PARTS) {
        expect(bars[id]).toHaveLength(bars.taiko.length);
        for (const bar of bars[id]) {
          expect(toSteps([bar])).toMatch(/^[x.]+$/);
          expect(toSteps([bar])).toHaveLength(STEPS_PER_BAR);
        }
      }
    },
  );

  it("最初のノーツも、曲が始まってからレーンの上端に現れる", () => {
    expect(createScore(0).entries[0].time).toBeGreaterThan(APPROACH_MS);
  });

  it("最後は全員で同時に叩く", () => {
    const { entries } = createScore(0);
    const last = entries.at(-1)!.time;
    const finale = entries.filter((entry) => entry.time === last).map((entry) => entry.value);
    expect(finale).toHaveLength(PARTS.length);
    expect(new Set(finale)).toEqual(new Set(PARTS.map((part) => part.id)));
  });

  it("曲を流し始める時刻のぶんだけ、全体が後ろにずれる", () => {
    expect(createScore(5000).entries[0].time).toBeCloseTo(createScore(0).entries[0].time + 5000);
  });
});
