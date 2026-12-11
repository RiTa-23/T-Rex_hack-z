import { describe, expect, it } from "vite-plus/test";

import { createLoopedHits } from "#/score/loop";

describe("createLoopedHits", () => {
  const hits = createLoopedHits([0, 250, 900], 1000);

  it("1 周目は元の時刻のまま返す", () => {
    expect(hits.between(0, 1000)).toEqual([0, 250, 900]);
  });

  it("start は含み、end は含まない", () => {
    expect(hits.between(250, 900)).toEqual([250]);
  });

  it("2 周目以降は、周の長さぶんずらして返す", () => {
    expect(hits.between(2000, 3000)).toEqual([2000, 2250, 2900]);
  });

  it("周をまたぐ範囲でも昇順で返す", () => {
    expect(hits.between(800, 2300)).toEqual([900, 1000, 1250, 1900, 2000, 2250]);
  });

  it("0 より前には何もない", () => {
    expect(hits.between(-5000, 0)).toEqual([]);
    expect(hits.between(-500, 300)).toEqual([0, 250]);
  });

  it("範囲が空なら何も返さない", () => {
    expect(hits.between(500, 500)).toEqual([]);
    expect(hits.between(900, 100)).toEqual([]);
  });
});
