import { describe, expect, it } from "vite-plus/test";

import { createReader } from "#/timeline/reader";
import { Timeline } from "#/timeline/timeline";

const values = (entries: { value: string }[]) => entries.map((entry) => entry.value);

describe("createReader", () => {
  it("最初は、now より前の要素をすべて返す", () => {
    const timeline = new Timeline<string>();
    timeline.add([
      { time: -5, value: "a" },
      { time: 10, value: "b" },
      { time: 30, value: "c" },
    ]);
    expect(values(createReader(timeline)(20))).toEqual(["a", "b"]);
  });

  it("2 回目からは、前に読んだ続きだけを返す", () => {
    const timeline = new Timeline<string>();
    const read = createReader(timeline);
    timeline.add({ time: 10, value: "a" });
    expect(values(read(20))).toEqual(["a"]);
    timeline.add({ time: 25, value: "b" });
    expect(values(read(40))).toEqual(["b"]);
    expect(read(60)).toEqual([]);
  });

  it("now ちょうどの要素は次に回し、取りこぼさない", () => {
    const timeline = new Timeline<string>();
    const read = createReader(timeline);
    timeline.add({ time: 20, value: "a" });
    expect(read(20)).toEqual([]);
    expect(values(read(21))).toEqual(["a"]);
  });

  it("読み位置は reader ごとに別", () => {
    const timeline = new Timeline<string>();
    timeline.add({ time: 10, value: "a" });
    const first = createReader(timeline);
    const second = createReader(timeline);
    expect(values(first(20))).toEqual(["a"]);
    expect(values(second(20))).toEqual(["a"]);
  });
});
