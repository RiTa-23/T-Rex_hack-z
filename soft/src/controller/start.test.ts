import { describe, expect, it } from "vite-plus/test";

import { APPROACH_MS, type PartId } from "#/config";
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
  it("叩いた時刻から APPROACH_MS 後ろを曲の頭として、譜面を score と notes に入れる", () => {
    const { state, score, notes } = setup();
    startGame(state, 5000);
    const expected = createDemoScore(5000 + APPROACH_MS).entries.map((entry) => entry.time);
    expect(times(score)).toEqual(expected);
    expect(times(notes)).toEqual(expected);
  });

  it("score と notes には同じ要素が参照で入る", () => {
    const { state, score, notes } = setup();
    startGame(state, 0);
    expect(notes.entries.every((note, index) => note === score.entries[index])).toBe(true);
  });

  it("叩いた時刻で演奏中の記録を残す", () => {
    const { state, phases } = setup();
    startGame(state, 5000);
    expect(phases.entries).toEqual([{ time: 5000, value: "playing" }]);
  });

  it("もう始まっていれば、何もしない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000);
    const length = score.entries.length;
    startGame(state, 6000);
    expect(score.entries.length).toBe(length);
    expect(phases.entries).toEqual([{ time: 5000, value: "playing" }]);
  });
});
