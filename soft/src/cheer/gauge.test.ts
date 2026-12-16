import { describe, expect, it } from "vite-plus/test";

import { cheerGauge } from "#/cheer/gauge";
import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE } from "#/config";
import type { Phase } from "#/controller/phase";
import { toTimeline } from "#/timeline/timeline";

const { fullMs, offbeatRate, holdMs } = CHEER_GAUGE;
const tally = (swinging: number, inRhythm: number): CheerTally => ({
  audience: swinging,
  swinging,
  inRhythm,
  lights: "1".repeat(inRhythm).padEnd(swinging, "0"),
});
const phases = toTimeline<Phase>([
  { time: 1000, value: "playing" },
  { time: 101_000, value: "finished" },
]);
/** from から to まで、1 秒ごとに同じ集計が届いたことにする。 */
const every = (from: number, to: number, value: CheerTally) =>
  Array.from({ length: (to - from) / 1000 }, (_, index) => ({ time: from + index * 1000, value }));

describe("cheerGauge", () => {
  it("振っているあいだたまり、やめても減らない", () => {
    const cheers = toTimeline([
      ...every(1000, 6000, tally(2, 2)),
      { time: 6000, value: tally(0, 0) },
    ]);
    expect(cheerGauge({ now: 3500, phases, cheers })).toBeCloseTo(2500 / fullMs);
    expect(cheerGauge({ now: 6000, phases, cheers })).toBeCloseTo(5000 / fullMs);
    expect(cheerGauge({ now: 60_000, phases, cheers })).toBeCloseTo(5000 / fullMs);
  });

  it("テンポに合っていなくても、ゆっくりたまる", () => {
    const cheers = toTimeline(every(1000, 6000, tally(2, 0)));
    expect(cheerGauge({ now: 6000, phases, cheers })).toBeCloseTo((5000 * offbeatRate) / fullMs);
  });

  it("人数が違っても、同じ速さでたまる", () => {
    const few = toTimeline(every(1000, 6000, tally(3, 3)));
    const many = toTimeline(every(1000, 6000, tally(300, 300)));
    expect(cheerGauge({ now: 6000, phases, cheers: few })).toBeCloseTo(
      cheerGauge({ now: 6000, phases, cheers: many }),
    );
  });

  it("満タンより上にはならない", () => {
    const cheers = toTimeline(every(1000, 101_000, tally(1, 1)));
    expect(cheerGauge({ now: 101_000, phases, cheers })).toBe(1);
  });

  it("演奏が始まる前と、曲が終わったあとのぶんは数えない", () => {
    const before = toTimeline([...every(0, 1000, tally(1, 1)), { time: 1000, value: tally(0, 0) }]);
    expect(cheerGauge({ now: 900, phases, cheers: before })).toBe(0);
    expect(cheerGauge({ now: 5000, phases, cheers: before })).toBe(0);
    const after = toTimeline(every(101_000, 110_000, tally(1, 1)));
    expect(cheerGauge({ now: 110_000, phases, cheers: after })).toBe(0);
  });

  it("集計が届かなくなったら、たまり続けない", () => {
    const cheers = toTimeline([{ time: 1000, value: tally(1, 1) }]);
    expect(cheerGauge({ now: 50_000, phases, cheers })).toBeCloseTo(holdMs / fullMs);
  });
});
