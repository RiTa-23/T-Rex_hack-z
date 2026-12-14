import { describe, expect, it } from "vite-plus/test";

import { APPROACH_MS, COUNTDOWN_MS, type PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { startGame } from "#/controller/start";
import { createDemoScore } from "#/score/demo";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const state = {
    score: new Timeline<PartId>(),
    notes: new Timeline<PartId>(),
    phases: new Timeline<Phase>(),
  };
  return { state, ...state };
};

const times = (timeline: Timeline<PartId>) => timeline.entries.map((entry) => entry.time);

describe("startGame", () => {
  it("カウントダウンのあと、さらに APPROACH_MS 後ろを曲の頭として、譜面を score と notes に入れる", () => {
    const { state, score, notes } = setup();
    startGame(state, 5000);
    const head = 5000 + COUNTDOWN_MS + APPROACH_MS;
    const expected = createDemoScore(head).entries.map((entry) => entry.time);
    expect(times(score)).toEqual(expected);
    expect(times(notes)).toEqual(expected);
  });

  it("score と notes には同じ要素が参照で入る", () => {
    const { state, score, notes } = setup();
    startGame(state, 0);
    expect(notes.entries.every((note, index) => note === score.entries[index])).toBe(true);
  });

  it("叩いた時刻からカウントダウンし、COUNTDOWN_MS 後に演奏を始める記録を残す", () => {
    const { state, phases } = setup();
    startGame(state, 5000);
    expect(phases.entries).toEqual([
      { time: 5000, value: "countdown" },
      { time: 5000 + COUNTDOWN_MS, value: "playing" },
    ]);
  });

  it("カウントダウン中に叩いても、やり直さない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000);
    const length = score.entries.length;
    startGame(state, 5000 + COUNTDOWN_MS / 2);
    expect(score.entries.length).toBe(length);
    expect(phases.entries.length).toBe(2);
  });

  it("演奏が始まったあとに叩いても、やり直さない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000);
    const length = score.entries.length;
    startGame(state, 5000 + COUNTDOWN_MS + 1000);
    expect(score.entries.length).toBe(length);
    expect(phases.entries.length).toBe(2);
  });
});
