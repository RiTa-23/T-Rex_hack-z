import { describe, expect, it } from "vite-plus/test";

import { cheerGauge, cheerPowers, currentPower } from "#/cheer/gauge";
import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, CHEER_POWER } from "#/config";
import type { Phase } from "#/controller/phase";
import { toTimeline } from "#/timeline/timeline";

const { fullMs, maxPeople, holdMs } = CHEER_GAUGE;
const { durationMs } = CHEER_POWER;
const tally = (swinging: number, inRhythm: number): CheerTally => ({
  audience: swinging,
  swinging,
  inRhythm,
  lights: "1".repeat(inRhythm).padEnd(swinging, "0"),
  parts: "0".repeat(swinging),
  ranking: [],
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
    expect(cheerGauge({ now: 3500, phases, cheers })).toBeCloseTo((2500 * 2) / fullMs);
    expect(cheerGauge({ now: 6000, phases, cheers })).toBeCloseTo((5000 * 2) / fullMs);
    expect(cheerGauge({ now: 60_000, phases, cheers })).toBeCloseTo((5000 * 2) / fullMs);
  });

  it.each([
    [1, 100_000],
    [5, 20_000],
    [10, 10_000],
    [300, 10_000],
  ])("テンポに合っている人が %i 人なら、%i ミリ秒で満タンになる", (people, ms) => {
    const cheers = toTimeline(every(1000, 1000 + ms, tally(people, people)));
    expect(cheerGauge({ now: 1000 + ms / 2, phases, cheers })).toBeCloseTo(0.5);
    const long = toTimeline<Phase>([{ time: 1000, value: "playing" }]);
    expect(cheerPowers({ now: 1000 + ms, phases: long, cheers })[0].from).toBeCloseTo(1000 + ms);
  });

  it("テンポに合っていない人は数えない。加わっても遅くならない", () => {
    const at = (value: CheerTally) =>
      cheerGauge({ now: 6000, phases, cheers: toTimeline(every(1000, 6000, value)) });
    expect(at(tally(5, 0))).toBe(0);
    expect(at(tally(50, 5))).toBeCloseTo(at(tally(5, 5)));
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
  // いちばん速くたまる人数で試す。
  const most = tally(maxPeople, maxPeople);
  const fillMs = fullMs / maxPeople;
  const fullAt = 1000 + fillMs;
  const always = toTimeline(every(1000, 101_000, most));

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
    expect(at(fullAt + durationMs + 5000)).toBeCloseTo(5000 / fillMs);
  });

  it("応援が続けば何度でも出て、一度出たものはあとから変わらない", () => {
    const early = cheerPowers({ now: fullAt + 1, phases, cheers: always });
    const late = cheerPowers({ now: 100_000, phases, cheers: always });
    expect(late).toHaveLength(Math.floor((99_000 + durationMs) / (fillMs + durationMs)));
    expect(late[0]).toEqual(early[0]);
    expect(late[1].from).toBeCloseTo(late[0].until + fillMs);
  });

  it("全員が振るのをやめても、出ているパワーは途中で終わらない", () => {
    const cheers = toTimeline([
      ...every(1000, fullAt + 1000, most),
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
