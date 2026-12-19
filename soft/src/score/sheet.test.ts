import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import { repeat, type Section, type Song } from "#/score/chart";
import { barAt, pageStartMs, rowMoods, sheetPlace } from "#/score/sheet";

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

describe("rowMoods", () => {
  const threshold = { calm: 0.75, lively: 1.25 };

  it("叩く数が平均より少ない段は calm、多い段は lively", () => {
    const moods = rowMoods(
      songOf([section("x.......", 4), section("x...x...", 4), section("x.x.x.x.", 4)]),
      4,
      threshold,
    );
    // 1 小節あたり 4・8・16 回で、平均は約 9.3 回。
    expect(moods).toEqual(["calm", "normal", "lively"]);
  });

  it("ずっと同じ叩き方なら、どの段も normal", () => {
    expect(rowMoods(song, 4, threshold)).toEqual(["normal", "normal"]);
  });

  it("最後の段が 4 小節に足りなくても、1 小節あたりの数で比べる", () => {
    expect(rowMoods(songOf([section("x...x...", 6)]), 4, threshold)).toEqual(["normal", "normal"]);
  });
});
