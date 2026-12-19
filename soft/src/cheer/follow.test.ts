import { describe, expect, it } from "vite-plus/test";

import {
  beatRatio,
  countdownIndex,
  followCuesBetween,
  followStage,
  gaugeNow,
  isPowered,
  phaseNow,
  type FollowedStage,
} from "#/cheer/follow";
import type { CheerStage } from "#/cheer/protocol";
import { CHEER_POWER, COUNTDOWN, COUNTDOWN_MS } from "#/config";

const BEAT = 400;
// スマホの時計で 10_000 に届き、そこから 3000 後に演奏が始まるカウントダウン。
const countdown: CheerStage = {
  phase: "countdown",
  beatMs: BEAT,
  firstBarMs: 700,
  playInMs: 3000,
  gauge: 0,
  powerLeftMs: null,
  points: 0,
};
const followed = followStage(countdown, 10_000);
const playAt = 13_000;

describe("followStage", () => {
  it("あと何ミリ秒かを、スマホの時計の時刻に置き直す", () => {
    expect(followed.playAt).toBe(playAt);
    const powered = followStage({ ...countdown, phase: "playing", powerLeftMs: 5000 }, 20_000);
    expect(powered.powerUntil).toBe(25_000);
  });

  it("超音波の区切りも、スマホの時計の時刻に置き直す", () => {
    expect(followed.beacon).toBeNull();
    const beacon = { nextInMs: 300, periodMs: 1040 };
    expect(followStage({ ...countdown, beacon }, 10_000).beacon).toEqual({
      at: 10_300,
      periodMs: 1040,
    });
  });
});

describe("phaseNow", () => {
  it("演奏が始まる時刻を過ぎたら、届くのを待たずに演奏中にする", () => {
    expect(phaseNow(followed, playAt - 1)).toBe("countdown");
    expect(phaseNow(followed, playAt)).toBe("playing");
  });

  it("ほかの段階は、届いたまま", () => {
    expect(phaseNow({ ...followed, phase: "finished" }, playAt + 1e6)).toBe("finished");
  });
});

describe("おうえんパワー", () => {
  const powered: FollowedStage = { ...followed, phase: "playing", gauge: 1, powerUntil: 30_000 };

  it("終わる時刻まで出ている", () => {
    expect(isPowered(powered, 29_999)).toBe(true);
    expect(isPowered(powered, 30_000)).toBe(false);
  });

  it("出ているあいだ、ゲージは残り時間として減っていく", () => {
    expect(gaugeNow(powered, 30_000 - CHEER_POWER.durationMs / 2)).toBeCloseTo(0.5);
    expect(gaugeNow({ ...powered, powerUntil: null, gauge: 0.3 }, 0)).toBe(0.3);
  });
});

describe("beatRatio", () => {
  const firstBeat = playAt + countdown.firstBarMs;

  it("最初の小節から、拍の頭で 0 に戻る", () => {
    expect(beatRatio(followed, firstBeat - 1)).toBeUndefined();
    expect(beatRatio(followed, firstBeat)).toBe(0);
    expect(beatRatio(followed, firstBeat + BEAT / 4)).toBeCloseTo(0.25);
    expect(beatRatio(followed, firstBeat + BEAT * 3)).toBeCloseTo(0);
  });

  it("演奏していないあいだは出さない", () => {
    expect(beatRatio({ ...followed, phase: "finished" }, firstBeat + BEAT)).toBeUndefined();
  });
});

describe("カウントダウン", () => {
  const countdownAt = playAt - COUNTDOWN_MS;

  it("ゲーム画面と同じ時刻に、同じことばを出す", () => {
    expect(countdownIndex(followed, countdownAt - 1)).toBeUndefined();
    expect(countdownIndex(followed, countdownAt)).toBe(0);
    expect(countdownIndex(followed, playAt)).toBe(COUNTDOWN.words.length - 1);
    expect(countdownIndex(followed, playAt + COUNTDOWN.stepMs)).toBeUndefined();
  });

  it("きっかけは、区間ごとにちょうど 1 回ずつ返る", () => {
    const cues = [];
    for (let time = countdownAt - 100; time < playAt + 100; time += 16) {
      cues.push(...followCuesBetween(followed, time, time + 16));
    }
    const counts = COUNTDOWN.words.slice(0, -1).map((_, step) => ({ cue: "count", step }));
    expect(cues).toEqual([...counts, { cue: "start", step: counts.length }]);
  });

  it("途中から参加したら、それより前のきっかけは返らない", () => {
    expect(followCuesBetween(followed, playAt - 10, playAt)).toEqual([
      { cue: "start", step: COUNTDOWN.words.length - 1 },
    ]);
  });

  it("時刻がずれて届き直しても、きっかけの番号は変わらない", () => {
    const later = followStage(countdown, 10_000 + 20);
    expect(followCuesBetween(later, playAt + 10, playAt + 30)).toEqual([
      { cue: "start", step: COUNTDOWN.words.length - 1 },
    ]);
  });
});
