import { describe, expect, it } from "vite-plus/test";

import { cheerGauge, cheerPowers, currentPower } from "#/cheer/gauge";
import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, CHEER_POWER } from "#/config";
import type { Phase } from "#/controller/phase";
import { toTimeline } from "#/timeline/timeline";

const { fullMs, offbeatRate, holdMs } = CHEER_GAUGE;
const { durationMs } = CHEER_POWER;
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

describe("cheerPowers", () => {
  const fullAt = 1000 + fullMs;
  const always = toTimeline(every(1000, 101_000, tally(1, 1)));

  it("満タンになったときに出て、決まった時間で終わる", () => {
    const at = (now: number) => currentPower({ now, phases, cheers: always });
    expect(at(fullAt - 1)).toBeUndefined();
    expect(at(fullAt)).toEqual({ from: fullAt, until: fullAt + durationMs });
    expect(at(fullAt + durationMs)).toBeUndefined();
  });

  it("出ているあいだは、ゲージが残り時間として減り、終わると空からたまり直す", () => {
    const at = (now: number) => cheerGauge({ now, phases, cheers: always });
    expect(at(fullAt)).toBe(1);
    expect(at(fullAt + durationMs / 4)).toBeCloseTo(0.75);
    expect(at(fullAt + durationMs)).toBeCloseTo(0);
    expect(at(fullAt + durationMs + 5000)).toBeCloseTo(5000 / fullMs);
  });

  it("応援が続けば何度でも出て、一度出たものはあとから変わらない", () => {
    const early = cheerPowers({ now: fullAt + 1, phases, cheers: always });
    const late = cheerPowers({ now: 100_000, phases, cheers: always });
    expect(late).toHaveLength(Math.floor((99_000 + durationMs) / (fullMs + durationMs)));
    expect(late[0]).toEqual(early[0]);
    expect(late[1].from).toBeCloseTo(late[0].until + fullMs);
  });

  it("全員が振るのをやめても、出ているパワーは途中で終わらない", () => {
    const cheers = toTimeline([
      ...every(1000, fullAt + 1000, tally(1, 1)),
      { time: fullAt + 1000, value: tally(0, 0) },
    ]);
    expect(currentPower({ now: fullAt + durationMs - 1, phases, cheers })).toBeDefined();
  });

  it("曲が終わったら、残っていても終わる", () => {
    const short = toTimeline<Phase>([
      { time: 1000, value: "playing" },
      { time: fullAt + 3000, value: "finished" },
    ]);
    const now = fullAt + 3000;
    expect(cheerPowers({ now, phases: short, cheers: always })).toEqual([
      { from: fullAt, until: now },
    ]);
    expect(currentPower({ now, phases: short, cheers: always })).toBeUndefined();
  });
});
