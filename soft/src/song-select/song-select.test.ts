import { describe, expect, it } from "vite-plus/test";

import { SONG_SELECT } from "#/config";
import { DEFAULT_SONG } from "#/score/songs";
import { actionOf, lengthLabel, playLengthMs, speedLabel } from "#/song-select/song-select";

describe("actionOf", () => {
  it("左はしの楽器で左の曲へ、右はしの楽器で右の曲へ動く", () => {
    expect(actionOf(SONG_SELECT.prev, 1, 3)).toEqual({ type: "move", index: 0 });
    expect(actionOf(SONG_SELECT.next, 1, 3)).toEqual({ type: "move", index: 2 });
  });

  it("端まで来たら、反対の端に回る", () => {
    expect(actionOf(SONG_SELECT.prev, 0, 3)).toEqual({ type: "move", index: 2 });
    expect(actionOf(SONG_SELECT.next, 2, 3)).toEqual({ type: "move", index: 0 });
  });

  it.each(SONG_SELECT.decide)("%s で、いま選んでいる曲に決める", (part) => {
    expect(actionOf(part, 1, 3)).toEqual({ type: "decide", index: 1 });
  });
});

describe("speedLabel", () => {
  it.each([
    [97.5, "ゆっくり"],
    [142, "ふつう"],
    [158, "はやい"],
  ])("BPM %s は %s", (bpm, label) => {
    expect(speedLabel({ ...DEFAULT_SONG, bpm })).toBe(label);
  });
});

describe("lengthLabel", () => {
  it.each([
    [79_800, "1ぷん 20びょう"],
    [115_800, "2ぷん"],
    [83_200, "1ぷん 20びょう"],
    [45_000, "50びょう"],
  ])("%s ミリ秒は %s", (ms, label) => {
    expect(lengthLabel(ms)).toBe(label);
  });
});

describe("playLengthMs", () => {
  it("最後のノーツの時刻になる", () => {
    expect(playLengthMs(DEFAULT_SONG)).toBeGreaterThan(60_000);
  });
});
