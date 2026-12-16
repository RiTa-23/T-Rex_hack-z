import { describe, expect, it } from "vite-plus/test";

import { MUSIC } from "#/config";
import type { Phase } from "#/controller/phase";
import { planMusic } from "#/renderer/sound/music-plan";
import { toTimeline } from "#/timeline/timeline";

const phases = toTimeline<Phase>([
  { time: 10_000, value: "countdown" },
  { time: 12_000, value: "playing" },
  { time: 100_000, value: "finished" },
]);
const startAt = 12_000 - MUSIC.advanceMs;
const fadeAt = 100_000 - MUSIC.fadeOutMs;

describe("planMusic", () => {
  it("始まっていないときと、流すにはまだ早いときは何も決めない", () => {
    expect(planMusic(toTimeline<Phase>([]), 0, 0)).toBeUndefined();
    expect(planMusic(phases, startAt - MUSIC.scheduleAheadMs - 1, 0)).toBeUndefined();
  });

  it("演奏が始まる時刻に、曲の頭から流す", () => {
    expect(planMusic(phases, startAt - 100, 0)).toEqual({
      delayMs: 100,
      offsetMs: 0,
      lengthMs: fadeAt - startAt,
    });
  });

  it("間に合わなかったら、過ぎたぶんを飛ばして途中から流す", () => {
    expect(planMusic(phases, startAt + 3000, 0)).toEqual({
      delayMs: 0,
      offsetMs: 3000,
      lengthMs: fadeAt - startAt - 3000,
    });
  });

  it("聞こえるまでの遅れのぶんだけ、早く流して早く消し始める", () => {
    expect(planMusic(phases, startAt - 500, 170)).toEqual({
      delayMs: 330,
      offsetMs: 0,
      lengthMs: fadeAt - startAt,
    });
  });

  it("曲が終わったあとは流さない", () => {
    expect(planMusic(phases, fadeAt, 0)).toBeUndefined();
  });
});
