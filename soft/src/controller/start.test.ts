import { describe, expect, it } from "vite-plus/test";

import { COUNTDOWN_MS, FINISH, JUDGE_WINDOW_MS, type PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { startGame } from "#/controller/start";
import { createScore } from "#/score/chart";
import { DEFAULT_SONG } from "#/score/songs";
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
  it("カウントダウンが終わるときを曲の頭として、譜面を score と notes に入れる", () => {
    const { state, score, notes } = setup();
    startGame(state, 5000, DEFAULT_SONG);
    const head = 5000 + COUNTDOWN_MS;
    const expected = createScore(DEFAULT_SONG, head).entries.map((entry) => entry.time);
    expect(times(score)).toEqual(expected);
    expect(times(notes)).toEqual(expected);
  });

  it("score と notes には同じ要素が参照で入る", () => {
    const { state, score, notes } = setup();
    startGame(state, 0, DEFAULT_SONG);
    expect(notes.entries.every((note, index) => note === score.entries[index])).toBe(true);
  });

  it("叩いた時刻からカウントダウンし、COUNTDOWN_MS 後に演奏を始め、最後のノーツのあとで終わってリザルトへ進む記録を残す", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000, DEFAULT_SONG);
    const lastNote = score.entries.at(-1)!.time;
    const finishedAt = lastNote + JUDGE_WINDOW_MS.miss + FINISH.delayMs;
    expect(phases.entries).toEqual([
      { time: 5000, value: "countdown" },
      { time: 5000 + COUNTDOWN_MS, value: "playing" },
      { time: finishedAt, value: "finished" },
      { time: finishedAt + FINISH.holdMs, value: "result" },
    ]);
  });

  it("カウントダウン中に叩いても、やり直さない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000, DEFAULT_SONG);
    const length = score.entries.length;
    startGame(state, 5000 + COUNTDOWN_MS / 2, DEFAULT_SONG);
    expect(score.entries.length).toBe(length);
    expect(phases.entries.length).toBe(4);
  });

  it("演奏が始まったあとに叩いても、やり直さない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000, DEFAULT_SONG);
    const length = score.entries.length;
    startGame(state, 5000 + COUNTDOWN_MS + 1000, DEFAULT_SONG);
    expect(score.entries.length).toBe(length);
    expect(phases.entries.length).toBe(4);
  });

  it("曲が終わったあとに叩いても、やり直さない", () => {
    const { state, score, phases } = setup();
    startGame(state, 5000, DEFAULT_SONG);
    const length = score.entries.length;
    startGame(state, phases.entries.at(-1)!.time + 1000, DEFAULT_SONG);
    expect(score.entries.length).toBe(length);
    expect(phases.entries.length).toBe(4);
  });
});
