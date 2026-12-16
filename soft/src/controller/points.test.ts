import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import type { Grade, Judge } from "#/controller/judge";
import { bestParts, maxPoints, tallyPart, teamPoints } from "#/controller/points";
import { toTimeline } from "#/timeline/timeline";

// 判定を 100 ミリ秒おきに並べる。最初の判定は 100。
const judgesOf = (part: PartId, grades: Grade[]) =>
  grades.map((grade, index) => ({ time: (index + 1) * 100, value: { part, grade } as Judge }));

const repeat = (grade: Grade, count: number) => Array.from({ length: count }, () => grade);

const stateOf = (...parts: [PartId, Grade[]][]) => ({
  now: Infinity,
  judges: toTimeline(parts.flatMap(([part, grades]) => judgesOf(part, grades))),
  score: toTimeline(
    parts.flatMap(([part, grades]) => grades.map((_, index) => ({ time: index, value: part }))),
  ),
});

const bestIds = (state: ReturnType<typeof stateOf>) => bestParts(state).map((part) => part.id);

describe("tallyPart", () => {
  it("まだ判定がなければ 0 点で、コンボもない", () => {
    expect(tallyPart(stateOf(), "taiko")).toEqual({ points: 0, combo: 0, comboAt: undefined });
  });

  it("Perfect は 10 点、Good は 5 点で、どちらもコンボが続く", () => {
    const state = stateOf(["taiko", ["perfect", "good"]]);
    expect(tallyPart(state, "taiko")).toEqual({ points: 15, combo: 2, comboAt: 200 });
  });

  it("5 コンボになる 1 打から 2 点増え、Good はその半分になる", () => {
    expect(tallyPart(stateOf(["taiko", repeat("perfect", 4)]), "taiko").points).toBe(40);
    expect(tallyPart(stateOf(["taiko", repeat("perfect", 5)]), "taiko").points).toBe(52);
    expect(tallyPart(stateOf(["taiko", repeat("good", 5)]), "taiko").points).toBe(26);
  });

  it("25 コンボからは 1 打 20 点のまま増えない", () => {
    const pointsAt = (count: number) =>
      tallyPart(stateOf(["taiko", repeat("perfect", count)]), "taiko").points;
    expect(pointsAt(24) - pointsAt(23)).toBe(18);
    expect(pointsAt(25) - pointsAt(24)).toBe(20);
    expect(pointsAt(40) - pointsAt(39)).toBe(20);
  });

  it("Miss は 0 点でコンボが途切れ、次の 1 打は 10 点に戻る", () => {
    const missed = stateOf(["taiko", [...repeat("perfect", 5), "miss"]]);
    expect(tallyPart(missed, "taiko")).toEqual({ points: 52, combo: 0, comboAt: undefined });
    const resumed = stateOf(["taiko", [...repeat("perfect", 5), "miss", "perfect"]]);
    expect(tallyPart(resumed, "taiko")).toEqual({ points: 62, combo: 1, comboAt: 700 });
  });

  it("ほかのパートの Miss では途切れない", () => {
    const state = stateOf(["taiko", repeat("perfect", 3)], ["triangle", repeat("miss", 3)]);
    expect(tallyPart(state, "taiko").combo).toBe(3);
  });

  it("now より先の判定は数えない", () => {
    const state = { ...stateOf(["taiko", repeat("perfect", 3)]), now: 200 };
    expect(tallyPart(state, "taiko")).toEqual({ points: 20, combo: 2, comboAt: 200 });
  });
});

describe("teamPoints", () => {
  it("全パートの点数を足す", () => {
    expect(teamPoints(stateOf(["taiko", ["perfect"]], ["triangle", ["good"]]))).toBe(15);
  });
});

describe("maxPoints", () => {
  it("全部 Perfect で叩いたときの点数と同じになる", () => {
    const state = stateOf(["taiko", repeat("perfect", 48)]);
    expect(maxPoints(48)).toBe(tallyPart(state, "taiko").points);
  });
});

describe("bestParts", () => {
  it("点数が低くても、満点に対する割合が高いパートを選ぶ", () => {
    const state = stateOf(["taiko", repeat("good", 48)], ["triangle", repeat("perfect", 14)]);
    expect(tallyPart(state, "taiko").points).toBeGreaterThan(tallyPart(state, "triangle").points);
    expect(bestIds(state)).toEqual(["triangle"]);
  });

  it("割合が同じなら、ノーツの数が違っても全部選ぶ", () => {
    const state = stateOf(
      ["taiko", repeat("perfect", 48)],
      ["handbell", repeat("good", 25)],
      ["triangle", repeat("perfect", 14)],
    );
    expect(bestIds(state)).toEqual(["taiko", "triangle"]);
  });

  it("誰も点を取っていなければ、誰も選ばない", () => {
    expect(bestIds(stateOf(["taiko", ["miss"]], ["triangle", ["miss"]]))).toEqual([]);
  });
});
