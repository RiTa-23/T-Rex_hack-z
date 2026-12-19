import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import { barTimes, createScore, repeat, type Section, type Song } from "#/score/chart";
import { barAt, pageStartMs, sheetPlace } from "#/score/sheet";

const layout = { barsPerRow: 4, rows: 4 };

// 全パートが同じ叩き方をする、bars 小節の Section。
function section(pattern: string, bars: number): Section {
  const lines = repeat(bars, [pattern]);
  return {
    name: "",
    bars: { taiko: lines, handbell: lines, castanets: lines, triangle: lines } as Record<
      PartId,
      string[]
    >,
  };
}

// bpm 120 は 1 小節 2000 ミリ秒。最初の小節は 500 ミリ秒から。
function songOf(sections: Section[]): Song {
  return {
    id: "test",
    title: "",
    artist: "",
    music: "",
    gain: 1,
    bpm: 120,
    firstBarMs: 500,
    sections,
  };
}

const song = songOf([section("x...x...", 8)]);

describe("barAt", () => {
  it("最初の小節の頭が 0 で、1 小節ごとに 1 進む", () => {
    expect(barAt(song, 500)).toBe(0);
    expect(barAt(song, 2500)).toBe(1);
    expect(barAt(song, 3500)).toBe(1.5);
  });

  it("最初の小節より前は負になる", () => {
    expect(barAt(song, 0)).toBe(-0.25);
  });
});

describe("sheetPlace", () => {
  it("左上から始まり、4 小節で次の段に移る", () => {
    expect(sheetPlace(0, layout)).toEqual({ page: 0, row: 0, along: 0 });
    expect(sheetPlace(1.5, layout)).toEqual({ page: 0, row: 0, along: 0.375 });
    expect(sheetPlace(4, layout)).toEqual({ page: 0, row: 1, along: 0 });
    expect(sheetPlace(15, layout)).toEqual({ page: 0, row: 3, along: 0.75 });
  });

  it("16 小節で次のページに移り、また左上から始まる", () => {
    expect(sheetPlace(16, layout)).toEqual({ page: 1, row: 0, along: 0 });
    expect(sheetPlace(38, layout)).toEqual({ page: 2, row: 1, along: 0.5 });
  });

  it("最初の小節より前は、1 ページ目の左上に寄せる", () => {
    expect(sheetPlace(-0.25, layout)).toEqual({ page: 0, row: 0, along: 0 });
  });
});

describe("pageStartMs", () => {
  it("1 ページ目は演奏の頭から、あとのページは 16 小節ごとの頭から始まる", () => {
    expect(pageStartMs(song, 0, layout)).toBe(0);
    expect(pageStartMs(song, 1, layout)).toBe(500 + 16 * 2000);
    expect(pageStartMs(song, 2, layout)).toBe(500 + 32 * 2000);
  });
});

describe("barTimes", () => {
  it("セクションをまたいで、休符の小節も含めた小節頭を演奏開始時刻から求める", () => {
    const chart = songOf([section("x.......", 1), section("........", 1), section("x.......", 1)]);
    expect(barTimes(chart, 1000)).toEqual([1500, 3500, 5500]);
    expect(createScore(chart, 1000).entries.map((entry) => entry.time)).toContain(5500);
    expect(barTimes(songOf([]), 1000)).toEqual([]);
  });

  it("小数の BPM でも先頭から計算し、ノーツの時刻と一致する", () => {
    const chart = { ...songOf([section("x.......", 32)]), bpm: 97.5 };
    const lines = barTimes(chart, 1234);
    const notes = createScore(chart, 1234).entries.filter((entry) => entry.value === "taiko");
    lines.forEach((time, index) => expect(time).toBeCloseTo(notes[index].time, 8));
  });
});
