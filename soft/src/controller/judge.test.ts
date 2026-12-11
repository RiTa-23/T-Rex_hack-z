import { describe, expect, it } from "vite-plus/test";

import { EARLY_MISS_WINDOW_MS, GOOD_WINDOW_MS, PERFECT_WINDOW_MS, type PartId } from "#/config";
import { judge, judgeMisses, type Judge } from "#/controller/judge";
import { Timeline, toTimeline, type ITimelineEntry } from "#/timeline/timeline";

const setup = (...entries: ITimelineEntry<PartId>[]) => {
  const notes = toTimeline(entries);
  const judges = new Timeline<Judge>();
  return {
    state: { notes, judges },
    noteTimes: () => notes.entries.map((note) => note.time),
    judges,
  };
};

describe("judge", () => {
  it("ぴったり叩いたノーツは消え、叩いた時刻で Perfect が記録される", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judge(state, "taiko", 1000);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toEqual([{ time: 1000, value: { part: "taiko", grade: "perfect" } }]);
  });

  it("Perfect の幅の中なら Perfect、それより外で Good の幅の中なら Good になる", () => {
    const { state, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 2000, value: "taiko" },
      { time: 3000, value: "taiko" },
      { time: 4000, value: "taiko" },
    );
    judge(state, "taiko", 1000 - PERFECT_WINDOW_MS);
    judge(state, "taiko", 2000 + PERFECT_WINDOW_MS);
    judge(state, "taiko", 3000 - PERFECT_WINDOW_MS - 1);
    judge(state, "taiko", 4000 + PERFECT_WINDOW_MS + 1);
    expect(judges.entries.map((entry) => entry.value.grade)).toEqual([
      "perfect",
      "perfect",
      "good",
      "good",
    ]);
  });

  it("早くても遅くても、幅の中なら取れる", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 2000, value: "taiko" },
    );
    judge(state, "taiko", 1000 - GOOD_WINDOW_MS + 1);
    judge(state, "taiko", 2000 + GOOD_WINDOW_MS - 1);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries.map((entry) => entry.time)).toEqual([
      1000 - GOOD_WINDOW_MS + 1,
      2000 + GOOD_WINDOW_MS - 1,
    ]);
  });

  it("Good より早すぎる打鍵は、そのノーツを Miss で取ってしまう", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 2000, value: "taiko" },
    );
    judge(state, "taiko", 1000 - GOOD_WINDOW_MS - 1);
    judge(state, "taiko", 2000 - EARLY_MISS_WINDOW_MS + 1);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toEqual([
      { time: 1000 - GOOD_WINDOW_MS - 1, value: { part: "taiko", grade: "miss" } },
      { time: 2000 - EARLY_MISS_WINDOW_MS + 1, value: { part: "taiko", grade: "miss" } },
    ]);
  });

  it("早すぎる Miss の幅よりも前や、Good の幅より後に叩いても取れず、何も記録されない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judge(state, "taiko", 1000 - EARLY_MISS_WINDOW_MS);
    judge(state, "taiko", 1000 + GOOD_WINDOW_MS + 1);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
  });

  it("早すぎる Miss の幅にあるノーツより、Good で取れる前のノーツが先に取れる", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1250, value: "taiko" },
    );
    judge(state, "taiko", 1000 + GOOD_WINDOW_MS - 10);
    expect(noteTimes()).toEqual([1250]);
    expect(judges.entries.map((entry) => entry.value.grade)).toEqual(["good"]);
  });

  it("別のパートのノーツは取れない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judge(state, "handbell", 1000);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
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
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1050, value: "taiko" },
    );
    judge(state, "taiko", 1000);
    expect(noteTimes()).toEqual([1050]);
    judge(state, "taiko", 1010);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toHaveLength(2);
  });
});

describe("judgeMisses", () => {
  it("Good の幅を過ぎたノーツは消え、取れなくなった時刻で Miss が記録される", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgeMisses(state, 1000 + GOOD_WINDOW_MS + 30);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toEqual([
      { time: 1000 + GOOD_WINDOW_MS, value: { part: "taiko", grade: "miss" } },
    ]);
  });

  it("まだ取れるノーツは Miss にならない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgeMisses(state, 1000 + GOOD_WINDOW_MS);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
    judge(state, "taiko", 1000 + GOOD_WINDOW_MS);
    expect(judges.entries.map((entry) => entry.value.grade)).toEqual(["good"]);
  });

  it("取れたノーツは Miss にならず、何度呼んでも Miss は 1 回だけ", () => {
    const { state, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1000, value: "handbell" },
    );
    judge(state, "taiko", 1000);
    judgeMisses(state, 2000);
    judgeMisses(state, 3000);
    expect(judges.entries.map((entry) => entry.value)).toEqual([
      { part: "taiko", grade: "perfect" },
      { part: "handbell", grade: "miss" },
    ]);
  });
});
