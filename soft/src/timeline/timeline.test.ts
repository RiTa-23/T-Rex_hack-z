import { describe, expect, it } from "vite-plus/test";

import { Timeline, timelineFrom, type ITimelineEntry } from "#/timeline/timeline";

const entry = <T>(time: number, value: T): ITimelineEntry<T> => ({ time, value });
const values = <T>(entries: readonly ITimelineEntry<T>[]) => entries.map((e) => e.value);

describe("Timeline", () => {
  it("最初は空", () => {
    expect(new Timeline<string>().entries).toEqual([]);
  });

  describe("add", () => {
    it("1 件ずつ追加しても time の昇順に並ぶ", () => {
      const timeline = new Timeline<string>();
      timeline.add(entry(2, "b"));
      timeline.add(entry(3, "c"));
      timeline.add(entry(1, "a"));
      expect(values(timeline.entries)).toEqual(["a", "b", "c"]);
    });

    it("未ソートの配列を渡しても昇順に並ぶ", () => {
      const timeline = new Timeline<string>();
      timeline.add(entry(2, "b"));
      timeline.add([entry(4, "d"), entry(1, "a"), entry(3, "c")]);
      expect(values(timeline.entries)).toEqual(["a", "b", "c", "d"]);
    });

    it("負の時刻や小数も扱える", () => {
      const timeline = new Timeline<string>();
      timeline.add([entry(0.5, "c"), entry(-1, "a"), entry(0, "b")]);
      expect(values(timeline.entries)).toEqual(["a", "b", "c"]);
    });

    it("time が NaN なら例外を投げる", () => {
      const timeline = new Timeline<string>();
      expect(() => timeline.add(entry(Number.NaN, "x"))).toThrow(RangeError);
      expect(timeline.entries).toEqual([]);
    });
  });

  describe("remove", () => {
    it("参照が同じ要素だけを取り除く", () => {
      const timeline = new Timeline<string>();
      const target = entry(1, "same");
      const twin = entry(1, "same");
      timeline.add([target, twin]);
      timeline.remove(target);
      expect(timeline.entries).toEqual([twin]);
      expect(timeline.entries[0]).toBe(twin);
    });

    it("配列でまとめて取り除ける", () => {
      const timeline = new Timeline<string>();
      const a = entry(1, "a");
      const b = entry(2, "b");
      const c = entry(3, "c");
      timeline.add([a, b, c]);
      timeline.remove([c, a]);
      expect(timeline.entries).toEqual([b]);
    });

    it("入っていない要素は無視する", () => {
      const timeline = new Timeline<string>();
      const a = entry(1, "a");
      timeline.add(a);
      timeline.remove(entry(1, "a"));
      expect(timeline.entries).toEqual([a]);
    });
  });

  describe("between", () => {
    const build = () => {
      const timeline = new Timeline<string>();
      timeline.add([entry(0, "a"), entry(1, "b"), entry(1.5, "c"), entry(2, "d"), entry(3, "e")]);
      return timeline;
    };

    it("start は含み、end は含まない", () => {
      expect(values(build().between(1, 3))).toEqual(["b", "c", "d"]);
    });

    it("範囲に何もなければ空配列", () => {
      expect(build().between(1.6, 2)).toEqual([]);
      expect(build().between(10, 20)).toEqual([]);
      expect(new Timeline<string>().between(0, 1)).toEqual([]);
    });

    it("全体を覆う範囲なら全部返す", () => {
      expect(values(build().between(-Infinity, Infinity))).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("start >= end なら空配列", () => {
      expect(build().between(2, 2)).toEqual([]);
      expect(build().between(3, 1)).toEqual([]);
    });

    it("返した配列を書き換えても Timeline は変わらない", () => {
      const timeline = build();
      timeline.between(0, 10).length = 0;
      expect(timeline.entries).toHaveLength(5);
    });
  });
});

describe("timelineFrom", () => {
  it("渡した要素が、同じ参照のまま time の昇順で入る", () => {
    const a = entry(20, "a");
    const b = entry(10, "b");
    const timeline = timelineFrom([a, b]);
    expect(timeline.entries).toEqual([b, a]);
    expect(timeline.entries[1]).toBe(a);
  });

  it("元の Timeline から作っても、元は変わらない", () => {
    const source = timelineFrom([entry(10, "a"), entry(20, "b")]);
    const copy = timelineFrom(source.entries);
    copy.remove(copy.entries[0]);
    expect(values(source.entries)).toEqual(["a", "b"]);
    expect(values(copy.entries)).toEqual(["b"]);
  });
});
