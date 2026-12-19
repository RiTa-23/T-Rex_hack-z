import { describe, expect, it } from "vite-plus/test";

import type { CheerStage, CheerTally } from "#/cheer/protocol";
import { shouldSendStage, stageOf } from "#/cheer/stage";
import { CHEER, CHEER_GAUGE, CHEER_POWER, ULTRASONIC } from "#/config";
import { beatMs } from "#/score/chart";
import { shiningStar } from "#/score/shining-star";
import type { Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { toTimeline } from "#/timeline/timeline";

const phases = toTimeline<Phase>([
  { time: 0, value: "countdown" },
  { time: 2400, value: "playing" },
  { time: 200_000, value: "finished" },
  { time: 202_500, value: "result" },
]);
const judges = toTimeline<Judge>([]);
const nobody = toTimeline<CheerTally>([]);

describe("stageOf", () => {
  it("始まるのを待っているあいだは、時刻を持たない", () => {
    const stage = stageOf(
      { now: 1000, phases: toTimeline<Phase>([]), cheers: nobody, judges },
      shiningStar,
    );
    expect(stage).toEqual({
      phase: "waiting",
      beatMs: beatMs(shiningStar),
      firstBarMs: shiningStar.firstBarMs,
      playInMs: null,
      gauge: 0,
      powerLeftMs: null,
      points: 0,
    });
  });

  it("演奏が始まるまでを、カウントダウン中から知らせる", () => {
    const stage = stageOf({ now: 1000, phases, cheers: nobody, judges }, shiningStar);
    expect(stage.phase).toBe("countdown");
    expect(stage.playInMs).toBe(1400);
  });

  it("おうえんパワーが終わるまでを知らせる", () => {
    // 10 人がテンポに合わせて振り続けると、演奏が始まってから CHEER_GAUGE.fullMs / 10 でパワーが出る。
    const everyone: CheerTally = {
      audience: 10,
      swinging: 10,
      inRhythm: 10,
      lights: "1".repeat(10),
      parts: "0".repeat(10),
      ranking: [],
    };
    const cheers = toTimeline(
      Array.from({ length: 30 }, (_, index) => ({ time: 2400 + index * 1000, value: everyone })),
    );
    const poweredAt = 2400 + CHEER_GAUGE.fullMs / 10;
    const stage = stageOf({ now: poweredAt + 1000, phases, cheers, judges }, shiningStar);
    expect(stage.phase).toBe("playing");
    expect(stage.playInMs).toBe(2400 - (poweredAt + 1000));
    expect(stage.powerLeftMs).toBeCloseTo(CHEER_POWER.durationMs - 1000);
    expect(stage.gauge).toBeCloseTo(1 - 1000 / CHEER_POWER.durationMs);
  });
});

describe("shouldSendStage", () => {
  const sent: CheerStage = {
    phase: "playing",
    beatMs: 380,
    firstBarMs: 776,
    playInMs: -1000,
    gauge: 0.2,
    powerLeftMs: null,
    points: 100,
  };
  const { stageEveryMs } = CHEER.sync;

  it("まだ送っていなければ送る", () => {
    expect(shouldSendStage(undefined, sent, 0)).toBe(true);
  });

  it("段階が変わったときと、おうえんパワーが出たときは、すぐ送る", () => {
    expect(shouldSendStage({ stage: sent, at: 0 }, { ...sent, phase: "finished" }, 1)).toBe(true);
    expect(shouldSendStage({ stage: sent, at: 0 }, { ...sent, powerLeftMs: 9000 }, 1)).toBe(true);
  });

  it("ゲージと点数は、間をあけてから送る", () => {
    const next = { ...sent, gauge: 0.3, points: 120 };
    expect(shouldSendStage({ stage: sent, at: 0 }, next, stageEveryMs - 1)).toBe(false);
    expect(shouldSendStage({ stage: sent, at: 0 }, next, stageEveryMs)).toBe(true);
  });

  it("時刻が進んだだけなら送り直さない", () => {
    const next = { ...sent, playInMs: -60_000 };
    expect(shouldSendStage({ stage: sent, at: 0 }, next, 60_000)).toBe(false);
  });

  it("超音波を流し始めた・やめたときは、すぐ送る", () => {
    const beacon = { nextInMs: 100, periodMs: 1040 };
    expect(shouldSendStage({ stage: sent, at: 0 }, { ...sent, beacon }, 1)).toBe(true);
    expect(shouldSendStage({ stage: { ...sent, beacon }, at: 0 }, sent, 1)).toBe(true);
  });

  it("超音波の区切りは、時計のずれを直すために、たまに送り直す", () => {
    const beacon = { nextInMs: 100, periodMs: 1040 };
    const current = { stage: { ...sent, beacon }, at: 0 };
    const next = { ...sent, beacon: { ...beacon, nextInMs: 300 } };
    const { resendMs } = ULTRASONIC.delay;
    expect(shouldSendStage(current, next, resendMs - 1)).toBe(false);
    expect(shouldSendStage(current, next, resendMs)).toBe(true);
  });
});
