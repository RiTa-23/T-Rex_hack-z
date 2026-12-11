import { describe, expect, it } from "vite-plus/test";

import { GOOD_WINDOW_MS, type PartId } from "#/config";
import { judge } from "#/controller/judge";
import { Timeline, type ITimelineEntry } from "#/timeline/timeline";

const setup = (...entries: ITimelineEntry<PartId>[]) => {
  const notes = new Timeline<PartId>();
  notes.add(entries);
  return notes;
};

const times = (notes: Timeline<PartId>) => notes.entries.map((note) => note.time);

describe("judge", () => {
  it("ぴったり叩いたノーツは消える", () => {
    const notes = setup({ time: 1000, value: "taiko" });
    judge(notes, "taiko", 1000);
    expect(notes.entries).toEqual([]);
  });

  it("早くても遅くても、幅の中なら消える", () => {
    const notes = setup({ time: 1000, value: "taiko" }, { time: 2000, value: "taiko" });
    judge(notes, "taiko", 1000 - GOOD_WINDOW_MS + 1);
    judge(notes, "taiko", 2000 + GOOD_WINDOW_MS - 1);
    expect(notes.entries).toEqual([]);
  });

  it("幅の外で叩いても消えない", () => {
    const notes = setup({ time: 1000, value: "taiko" });
    judge(notes, "taiko", 1000 - GOOD_WINDOW_MS - 1);
    judge(notes, "taiko", 1000 + GOOD_WINDOW_MS + 1);
    expect(times(notes)).toEqual([1000]);
  });

  it("別のパートのノーツは消えない", () => {
    const notes = setup({ time: 1000, value: "taiko" });
    judge(notes, "handbell", 1000);
    expect(times(notes)).toEqual([1000]);
  });

  it("幅の中に 2 つあれば、近いほうだけ消える", () => {
    const notes = setup({ time: 1000, value: "taiko" }, { time: 1100, value: "taiko" });
    judge(notes, "taiko", 1080);
    expect(times(notes)).toEqual([1000]);
  });

  it("同じ近さなら、先に来たほうが消える", () => {
    const notes = setup({ time: 1000, value: "taiko" }, { time: 1100, value: "taiko" });
    judge(notes, "taiko", 1050);
    expect(times(notes)).toEqual([1100]);
  });

  it("1 回叩いて消えるのは 1 つだけで、もう 1 回叩くと次が消える", () => {
    const notes = setup({ time: 1000, value: "taiko" }, { time: 1050, value: "taiko" });
    judge(notes, "taiko", 1000);
    expect(times(notes)).toEqual([1050]);
    judge(notes, "taiko", 1010);
    expect(notes.entries).toEqual([]);
  });
});
