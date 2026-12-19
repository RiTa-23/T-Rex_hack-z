import { describe, expect, it } from "vite-plus/test";

import { JUDGE_WINDOW_MS, type PartId } from "#/config";
import { judgeHit, judgePassed, type Judge } from "#/controller/judge";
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

describe("judgeHit", () => {
  it("打鍵で出た判定を返し、空打ちでは返さない", () => {
    const { state } = setup({ time: 1000, value: "triangle" });
    expect(judgeHit(state, "triangle", 1000)).toBe("perfect");
    expect(judgeHit(state, "triangle", 1000)).toBeUndefined();
  });
  it("ぴったり叩いたノーツは消え、叩いた時刻で Perfect が記録される", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgeHit(state, "taiko", 1000);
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
    judgeHit(state, "taiko", 1000 - JUDGE_WINDOW_MS.perfect);
    judgeHit(state, "taiko", 2000 + JUDGE_WINDOW_MS.perfect);
    judgeHit(state, "taiko", 3000 - JUDGE_WINDOW_MS.perfect - 1);
    judgeHit(state, "taiko", 4000 + JUDGE_WINDOW_MS.perfect + 1);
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
    judgeHit(state, "taiko", 1000 - JUDGE_WINDOW_MS.good + 1);
    judgeHit(state, "taiko", 2000 + JUDGE_WINDOW_MS.good - 1);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries.map((entry) => entry.time)).toEqual([
      1000 - JUDGE_WINDOW_MS.good + 1,
      2000 + JUDGE_WINDOW_MS.good - 1,
    ]);
  });

  it("Good の幅の外でも、早くても遅くても Miss の幅の中なら、そのノーツを Miss で取ってしまう", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 2000, value: "taiko" },
      { time: 3000, value: "taiko" },
      { time: 4000, value: "taiko" },
    );
    const times = [
      1000 - JUDGE_WINDOW_MS.miss + 1,
      2000 - JUDGE_WINDOW_MS.good - 1,
      3000 + JUDGE_WINDOW_MS.good + 1,
      4000 + JUDGE_WINDOW_MS.miss - 1,
    ];
    for (const time of times) judgeHit(state, "taiko", time);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toEqual(
      times.map((time) => ({ time, value: { part: "taiko", grade: "miss" } })),
    );
  });

  it("Miss の幅の外で叩いても取れず、何も記録されない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgeHit(state, "taiko", 1000 - JUDGE_WINDOW_MS.miss - 1);
    judgeHit(state, "taiko", 1000 + JUDGE_WINDOW_MS.miss + 1);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
  });

  it("遅れた打鍵は、過ぎたノーツの Miss になり、次のノーツを取らない", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1300, value: "taiko" },
    );
    judgeHit(state, "taiko", 1000 + JUDGE_WINDOW_MS.good + 10);
    expect(noteTimes()).toEqual([1300]);
    expect(judges.entries.map((entry) => entry.value.grade)).toEqual(["miss"]);
  });

  it("Miss の幅にある先のノーツより、Good で取れる前のノーツが先に取れる", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1250, value: "taiko" },
    );
    judgeHit(state, "taiko", 1000 + JUDGE_WINDOW_MS.good - 10);
    expect(noteTimes()).toEqual([1250]);
    expect(judges.entries.map((entry) => entry.value.grade)).toEqual(["good"]);
  });

  it("別のパートのノーツは取れない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgeHit(state, "handbell", 1000);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
  });

  it("幅の中に 2 つあれば、近いほうだけ取れる", () => {
    const { state, noteTimes } = setup(
      { time: 1000, value: "taiko" },
      { time: 1100, value: "taiko" },
    );
    judgeHit(state, "taiko", 1080);
    expect(noteTimes()).toEqual([1000]);
  });

  it("同じ近さなら、先に来たほうが取れる", () => {
    const { state, noteTimes } = setup(
      { time: 1000, value: "taiko" },
      { time: 1100, value: "taiko" },
    );
    judgeHit(state, "taiko", 1050);
    expect(noteTimes()).toEqual([1100]);
  });

  it("1 回叩いて取れるのは 1 つだけで、もう 1 回叩くと次が取れる", () => {
    const { state, noteTimes, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1050, value: "taiko" },
    );
    judgeHit(state, "taiko", 1000);
    expect(noteTimes()).toEqual([1050]);
    judgeHit(state, "taiko", 1010);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toHaveLength(2);
  });
});

describe("judgePassed", () => {
  it("Miss の幅を過ぎたノーツは消え、叩けなくなった時刻で Miss が記録される", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgePassed(state, 1000 + JUDGE_WINDOW_MS.miss + 30);
    expect(noteTimes()).toEqual([]);
    expect(judges.entries).toEqual([
      {
        time: 1000 + JUDGE_WINDOW_MS.miss,
        value: { part: "taiko", grade: "miss", passed: true },
      },
    ]);
  });

  it("まだ叩けるノーツは Miss にならない", () => {
    const { state, noteTimes, judges } = setup({ time: 1000, value: "taiko" });
    judgePassed(state, 1000 + JUDGE_WINDOW_MS.miss);
    expect(noteTimes()).toEqual([1000]);
    expect(judges.entries).toEqual([]);
  });

  it("取れたノーツは Miss にならず、何度呼んでも Miss は 1 回だけ", () => {
    const { state, judges } = setup(
      { time: 1000, value: "taiko" },
      { time: 1000, value: "handbell" },
    );
    judgeHit(state, "taiko", 1000);
    judgePassed(state, 2000);
    judgePassed(state, 3000);
    expect(judges.entries.map((entry) => entry.value)).toEqual([
      { part: "taiko", grade: "perfect" },
      { part: "handbell", grade: "miss", passed: true },
    ]);
  });
});
