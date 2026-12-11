import { describe, expect, it } from "vite-plus/test";

import { GOOD_WINDOW_MS, type PartId } from "#/config";
import { judge } from "#/controller/judge";
import type { Judgment } from "#/play-store";
import { Timeline, type ITimelineEntry } from "#/timeline/timeline";

const setup = (...entries: ITimelineEntry<PartId>[]) => {
  const notes = new Timeline<PartId>();
  notes.add(entries);
  const judgments = new Timeline<Judgment>();
  return {
    state: { notes, judgments },
    noteTimes: () => notes.entries.map((note) => note.time),
    judgments,
  };
};

describe("judge", () => {
  it("ぴったり叩いたノーツは消え、叩いた時刻で Good が記録される", () => {
    const { state, noteTimes, judgments } = setup({ time: 1000, value: "taiko" });
    judge(state, "taiko", 1000);
    expect(noteTimes()).toEqual([]);
    expect(judgments.entries).toEqual([{ time: 1000, value: { part: "taiko", grade: "good" } }]);
  });

  it("早くても遅くても、幅の中なら取れる", () => {
    const { state, noteTimes, judgments } = setup(
      { time: 1000, value: "taiko" },
      { time: 2000, value: "taiko" },
    );
    judge(state, "taiko", 1000 - GOOD_WINDOW_MS + 1);
    judge(state, "taiko", 2000 + GOOD_WINDOW_MS - 1);
    expect(noteTimes()).toEqual([]);
    expect(judgments.entries.map((judgment) => judgment.time)).toEqual([
      1000 - GOOD_WINDOW_MS + 1,
      2000 + GOOD_WINDOW_MS - 1,
    ]);
  });

  it("幅の外で叩いても取れず、何も記録されない", () => {
    const { state, noteTimes, judgments } = setup({ time: 1000, value: "taiko" });
    judge(state, "taiko", 1000 - GOOD_WINDOW_MS - 1);
    judge(state, "taiko", 1000 + GOOD_WINDOW_MS + 1);
    expect(noteTimes()).toEqual([1000]);
    expect(judgments.entries).toEqual([]);
  });

  it("別のパートのノーツは取れない", () => {
    const { state, noteTimes, judgments } = setup({ time: 1000, value: "taiko" });
    judge(state, "handbell", 1000);
    expect(noteTimes()).toEqual([1000]);
    expect(judgments.entries).toEqual([]);
  });

  it("幅の中に 2 つあれば、近いほうだけ取れる", () => {
    const { state, noteTimes } = setup(
      { time: 1000, value: "taiko" },
      { time: 1100, value: "taiko" },
    );
    judge(state, "taiko", 1080);
    expect(noteTimes()).toEqual([1000]);
  });

  it("同じ近さなら、先に来たほうが取れる", () => {
    const { state, noteTimes } = setup(
      { time: 1000, value: "taiko" },
      { time: 1100, value: "taiko" },
    );
    judge(state, "taiko", 1050);
    expect(noteTimes()).toEqual([1100]);
  });

  it("1 回叩いて取れるのは 1 つだけで、もう 1 回叩くと次が取れる", () => {
    const { state, noteTimes, judgments } = setup(
      { time: 1000, value: "taiko" },
      { time: 1050, value: "taiko" },
    );
    judge(state, "taiko", 1000);
    expect(noteTimes()).toEqual([1050]);
    judge(state, "taiko", 1010);
    expect(noteTimes()).toEqual([]);
    expect(judgments.entries).toHaveLength(2);
  });
});
