import { describe, expect, it } from "vite-plus/test";

import { PARTS, SONG_SELECT } from "#/config";
import { DEFAULT_SONG } from "#/score/songs";
import {
  bpmLabel,
  inputOf,
  lengthLabel,
  nextSelect,
  playLengthMs,
  speedLabel,
} from "#/song-select/song-select";

describe("inputOf", () => {
  it("決めた楽器が、それぞれの入力になる", () => {
    expect(inputOf(SONG_SELECT.prev)).toBe("prev");
    expect(inputOf(SONG_SELECT.next)).toBe("next");
    expect(inputOf(SONG_SELECT.decide)).toBe("decide");
    expect(inputOf(SONG_SELECT.cancel)).toBe("cancel");
  });

  it("4 つの楽器に 1 つずつ割り振られている", () => {
    const parts = [SONG_SELECT.prev, SONG_SELECT.next, SONG_SELECT.decide, SONG_SELECT.cancel];
    expect(new Set(parts)).toEqual(new Set(PARTS.map(({ id }) => id)));
  });
});

describe("nextSelect", () => {
  const choosing = (index: number) => ({ index, confirming: false });
  const confirming = (index: number) => ({ index, confirming: true });

  it("選んでいるあいだは左右に動き、端まで来たら反対の端に回る", () => {
    expect(nextSelect(choosing(1), "prev", 3)).toEqual({ state: choosing(0) });
    expect(nextSelect(choosing(1), "next", 3)).toEqual({ state: choosing(2) });
    expect(nextSelect(choosing(0), "prev", 3)).toEqual({ state: choosing(2) });
    expect(nextSelect(choosing(2), "next", 3)).toEqual({ state: choosing(0) });
  });

  it("決めると、すぐには始めずに聞く", () => {
    expect(nextSelect(choosing(1), "decide", 3)).toEqual({ state: confirming(1) });
  });

  it("選んでいるあいだの cancel では何も起きない", () => {
    expect(nextSelect(choosing(1), "cancel", 3)).toEqual({ state: choosing(1) });
  });

  it("聞いているあいだに decide で、その曲を始める", () => {
    expect(nextSelect(confirming(2), "decide", 3)).toEqual({ state: confirming(2), start: 2 });
  });

  it("聞いているあいだに cancel で、選び直しに戻る", () => {
    expect(nextSelect(confirming(2), "cancel", 3)).toEqual({ state: choosing(2) });
  });

  it("聞いているあいだは左右に動かない", () => {
    expect(nextSelect(confirming(2), "prev", 3)).toEqual({ state: confirming(2) });
    expect(nextSelect(confirming(2), "next", 3)).toEqual({ state: confirming(2) });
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

describe("bpmLabel", () => {
  it("BPM を整数に丸めて書く", () => {
    expect(bpmLabel({ ...DEFAULT_SONG, bpm: 158 })).toBe("BPM 158");
    expect(bpmLabel({ ...DEFAULT_SONG, bpm: 157.6 })).toBe("BPM 158");
    expect(bpmLabel({ ...DEFAULT_SONG, bpm: 120.4 })).toBe("BPM 120");
  });
});
