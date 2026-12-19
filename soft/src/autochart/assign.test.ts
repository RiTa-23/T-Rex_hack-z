import { describe, expect, it } from "vite-plus/test";

import {
  balanceParts,
  BAR_LIMITS,
  CHORD_LIMIT,
  FILL_THRESHOLD,
  MIN_SHARE,
} from "#/autochart/assign";
import { PARTS, type PartId } from "#/config";
import { STEPS_PER_BAR } from "#/score/chart";

const BARS = 10;
const STEPS = BARS * STEPS_PER_BAR;
/** 最初の小節は流し始めてすぐ、最後の小節は全員で叩く小節として、足す範囲から外す。 */
const RANGE = { from: STEPS_PER_BAR, to: (BARS - 1) * STEPS_PER_BAR };
/** 静かな小節。ここには足さない。 */
const QUIET_BAR = 5;

// 小節の中の位置ごとの値から、曲全体の並びを作る。
const everyBar = (pattern: Record<number, number>) =>
  Array.from({ length: STEPS }, (_, step) => pattern[step % STEPS_PER_BAR] ?? 0);

function setup() {
  const picked: Record<PartId, boolean[]> = {
    taiko: everyBar({ 0: 1, 2: 1, 4: 1, 6: 1 }).map(Boolean),
    handbell: everyBar({ 0: 1, 4: 1 }).map(Boolean),
    castanets: everyBar({ 2: 1 }).map(Boolean),
    // トライアングルは、ふつうの閾値を超える音がなく、1 つも置かれていない。
    triangle: everyBar({}).map(Boolean),
  };
  const weighted: Record<PartId, number[]> = {
    taiko: everyBar({ 0: 1, 2: 1, 4: 1, 6: 1 }),
    handbell: everyBar({ 0: 1, 4: 1 }),
    // カスタネットも少ないが、弱すぎる音しかないので足せない。
    castanets: everyBar({ 2: 1, 5: FILL_THRESHOLD / 2 }),
    // 4 はいちばん強いが、太鼓とハンドベルがもう叩いている。3 は FILL_THRESHOLD より弱い。
    triangle: everyBar({ 1: 0.2, 3: FILL_THRESHOLD / 2, 4: 0.9, 6: 0.25 }),
  };
  const loudness = Array.from({ length: BARS }, (_, bar) => (bar === QUIET_BAR ? 0.05 : 1));
  return { picked, weighted, loudness };
}

const countOf = (marks: boolean[], from = RANGE.from, to = RANGE.to) =>
  marks.slice(from, to).filter(Boolean).length;

describe("balanceParts", () => {
  const { picked, weighted, loudness } = setup();
  const before = Object.fromEntries(PARTS.map(({ id }) => [id, [...picked[id]]])) as Record<
    PartId,
    boolean[]
  >;
  balanceParts(picked, weighted, loudness, RANGE);
  const average = PARTS.reduce((sum, { id }) => sum + countOf(before[id]), 0) / PARTS.length;

  it("少ないパートを、4 パートの平均の MIN_SHARE 倍まで増やす", () => {
    expect(countOf(before.triangle)).toBe(0);
    expect(countOf(picked.triangle)).toBeGreaterThanOrEqual(Math.ceil(average * MIN_SHARE));
  });

  it("FILL_THRESHOLD より弱いところには足さない", () => {
    expect(picked.castanets).toEqual(before.castanets);
    for (let step = 0; step < STEPS; step++) {
      if (picked.triangle[step])
        expect(weighted.triangle[step]).toBeGreaterThanOrEqual(FILL_THRESHOLD);
    }
  });

  it("多いパートのノーツは動かさない", () => {
    expect(picked.taiko).toEqual(before.taiko);
    expect(picked.handbell).toEqual(before.handbell);
  });

  it("小節ごと・同時に叩く数の上限を守る", () => {
    for (let bar = 0; bar < BARS; bar++) {
      const start = bar * STEPS_PER_BAR;
      for (const { id } of PARTS) {
        expect(countOf(picked[id], start, start + STEPS_PER_BAR)).toBeLessThanOrEqual(
          BAR_LIMITS[id],
        );
      }
    }
    for (let step = 0; step < STEPS; step++) {
      expect(PARTS.filter(({ id }) => picked[id][step]).length).toBeLessThanOrEqual(CHORD_LIMIT);
    }
  });

  it("範囲の外と静かな小節には足さず、ほかの小節には 1 つずつ行き渡らせる", () => {
    expect(countOf(picked.triangle, 0, RANGE.from)).toBe(0);
    expect(countOf(picked.triangle, RANGE.to, STEPS)).toBe(0);
    for (let bar = RANGE.from / STEPS_PER_BAR; bar < RANGE.to / STEPS_PER_BAR; bar++) {
      const start = bar * STEPS_PER_BAR;
      const count = countOf(picked.triangle, start, start + STEPS_PER_BAR);
      if (bar === QUIET_BAR) expect(count).toBe(0);
      else expect(count).toBeGreaterThanOrEqual(1);
    }
  });
});
