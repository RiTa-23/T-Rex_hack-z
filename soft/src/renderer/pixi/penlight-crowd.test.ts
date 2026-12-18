import { describe, expect, it } from "vite-plus/test";

import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, PENLIGHT } from "#/config";
import {
  penlightPart,
  penlightPresence,
  penlightScale,
  penlightSpot,
} from "#/renderer/pixi/penlight-crowd";
import { toTimeline } from "#/timeline/timeline";

const { popMs, areas, minScale } = PENLIGHT;
const tally = (lights: string, parts = "0".repeat(lights.length)): CheerTally => {
  const inRhythm = lights.replaceAll("0", "").length;
  return { audience: lights.length, swinging: inRhythm, inRhythm, lights, parts, ranking: [] };
};

describe("penlightPart", () => {
  it("その人のスマホと同じ色にする", () => {
    const cheers = toTimeline([{ time: 0, value: tally("111", "203") }]);
    expect([0, 1, 2].map((index) => penlightPart(cheers, index))).toEqual([2, 0, 3]);
  });

  it("抜けて消えている途中の人は、直前の集計の色のままにする", () => {
    const cheers = toTimeline([
      { time: 0, value: tally("11", "13") },
      { time: 100, value: tally("1", "1") },
    ]);
    expect(penlightPart(cheers, 1)).toBe(3);
  });
});

describe("penlightPresence", () => {
  it("テンポに合っている人のぶんだけ出る", () => {
    const cheers = toTimeline([{ time: 0, value: tally("101") }]);
    expect([0, 1, 2, 3].map((index) => penlightPresence(cheers, index, popMs))).toEqual([
      1, 0, 1, 0,
    ]);
  });

  it("出るときも消えるときも、少しずつ変わる", () => {
    const cheers = toTimeline([
      { time: 0, value: tally("10") },
      { time: 1000, value: tally("01") },
    ]);
    expect(penlightPresence(cheers, 0, 1000 + popMs / 2)).toBeCloseTo(0.5);
    expect(penlightPresence(cheers, 1, 1000 + popMs / 2)).toBeCloseTo(0.5);
    expect(penlightPresence(cheers, 0, 1000 + popMs)).toBe(0);
    expect(penlightPresence(cheers, 1, 1000 + popMs)).toBe(1);
  });

  it("集計が途絶えたら消える", () => {
    const cheers = toTimeline([{ time: 0, value: tally("1") }]);
    expect(penlightPresence(cheers, 0, CHEER_GAUGE.holdMs)).toBe(1);
    expect(penlightPresence(cheers, 0, CHEER_GAUGE.holdMs + popMs)).toBe(0);
  });

  it("何も届いていなければ出ない", () => {
    expect(penlightPresence(toTimeline<CheerTally>([]), 0, 0)).toBe(0);
  });
});

describe("penlightSpot", () => {
  it("何人目でも、決めた場所の中に立つ", () => {
    for (let index = 0; index < 1000; index++) {
      const { x, y } = penlightSpot(index);
      expect(areas.x.some(([from, to]) => from <= x && x <= to)).toBe(true);
      expect(y).toBeGreaterThanOrEqual(areas.y[0]);
      expect(y).toBeLessThanOrEqual(areas.y[1]);
    }
  });
});

describe("penlightScale", () => {
  it("人数が増えると小さくなるが、小さくなりすぎない", () => {
    expect(penlightScale(1)).toBe(1);
    expect(penlightScale(300)).toBeLessThan(penlightScale(100));
    expect(penlightScale(100_000)).toBe(minScale);
  });
});
