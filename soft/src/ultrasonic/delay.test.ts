import { describe, expect, it } from "vite-plus/test";

import type { FollowedStage } from "#/cheer/follow";
import { ULTRASONIC } from "#/config";
import { beatError, createAcousticDelay, isOnBeat } from "#/ultrasonic/delay";

const PERIOD = 1040;

describe("createAcousticDelay", () => {
  it("足りるまでは undefined", () => {
    const delay = createAcousticDelay();
    for (let index = 1; index < ULTRASONIC.delay.minSamples; index++) {
      delay.add(10_000 + index * PERIOD + 80, { at: 10_000, periodMs: PERIOD });
    }
    expect(delay.delayMs()).toBeUndefined();
  });

  it("どのフレームのチャープでも、出た時刻からの遅れとして数える", () => {
    const delay = createAcousticDelay();
    for (const frames of [0, 3, 17]) {
      delay.add(5_000 + frames * PERIOD + 80, { at: 5_000, periodMs: PERIOD });
    }
    expect(delay.delayMs()).toBeCloseTo(80);
  });

  it("基準の時刻がチャープより後ろでも数える", () => {
    const delay = createAcousticDelay();
    for (let index = 0; index < 3; index++) {
      delay.add(1_000 + 60, { at: 1_000 + PERIOD * 5, periodMs: PERIOD });
    }
    expect(delay.delayMs()).toBeCloseTo(60);
  });

  it("外れた値に引きずられない (中央値)", () => {
    const delay = createAcousticDelay();
    for (const ms of [70, 75, 300, 72, 71]) delay.add(ms, { at: 0, periodMs: PERIOD });
    expect(delay.delayMs()).toBe(72);
  });

  it("ありえない遅れは聞き違いとして捨てる", () => {
    const delay = createAcousticDelay();
    for (const ms of [500, 501, 502, -200]) delay.add(ms, { at: 0, periodMs: PERIOD });
    expect(delay.delayMs()).toBeUndefined();
  });
});

describe("beatError / isOnBeat", () => {
  const stage: FollowedStage = {
    phase: "playing",
    beatMs: 400,
    firstBarMs: 1_000,
    playAt: 10_000,
    gauge: 0,
    powerUntil: null,
    points: 0,
    beacon: null,
  };
  // 拍の頭は 10_000 + 1_000 + 遅れ 100 + 400 の倍数に聞こえる。
  const beat = (n: number) => 11_100 + ULTRASONIC.onBeat.offsetMs + n * 400;

  it("聞こえた拍の頭からのずれを返す", () => {
    expect(beatError(stage, beat(3) + 30, 100)).toBeCloseTo(30);
    expect(beatError(stage, beat(3) - 30, 100)).toBeCloseTo(-30);
  });

  it("曲の最初の拍より前は数えない", () => {
    expect(beatError(stage, beat(0) - 300, 100)).toBeUndefined();
    expect(beatError({ ...stage, playAt: null }, beat(3), 100)).toBeUndefined();
  });

  it("ずれが拍の tolerance 以内なら合っている", () => {
    const limit = 400 * ULTRASONIC.onBeat.tolerance;
    expect(isOnBeat(beatError(stage, beat(5) + limit - 1, 100), 400)).toBe(true);
    expect(isOnBeat(beatError(stage, beat(5) + limit + 1, 100), 400)).toBe(false);
    expect(isOnBeat(undefined, 400)).toBe(false);
  });
});
