import { describe, expect, it } from "vite-plus/test";

import { HOP } from "#/config";
import { hopHeight } from "#/renderer/pixi/hop";

const half = HOP.duration / 2;

describe("hopHeight", () => {
  it("叩かれた瞬間は地面にいる", () => {
    expect(hopHeight(0)).toBe(0);
  });

  it("着地までの半分で、てっぺんに来る", () => {
    expect(hopHeight(half)).toBe(1);
  });

  it("上りと下りで同じ高さを通る", () => {
    const up = hopHeight(half / 2);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(1);
    expect(hopHeight(half * 1.5)).toBeCloseTo(up);
  });

  it("着地したあとは地面にいる", () => {
    expect(hopHeight(HOP.duration)).toBe(0);
    expect(hopHeight(HOP.duration * 3)).toBe(0);
  });

  it("まだ叩かれていなければ地面にいる", () => {
    expect(hopHeight(Infinity)).toBe(0);
  });
});
