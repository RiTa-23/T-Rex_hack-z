import { describe, expect, it } from "vite-plus/test";

import { HOP, type CharacterId } from "#/config";
import { hopHeight } from "#/renderer/pixi/hop";
import { Timeline } from "#/timeline/timeline";

const half = HOP.duration / 2;

// 叩かれた記録から、時刻を渡すと太鼓の高さを返す関数を作る。
const taikoHeight = (...entries: [number, CharacterId][]) => {
  const hits = new Timeline<CharacterId>();
  hits.add(entries.map(([time, value]) => ({ time, value })));
  return (now: number) => hopHeight({ now, hits }, "taiko");
};

describe("hopHeight", () => {
  it("叩かれていなければ地面にいる", () => {
    expect(taikoHeight()(1000)).toBe(0);
  });

  it("叩かれてから着地までの半分で、てっぺんに来る", () => {
    expect(taikoHeight([1000, "taiko"])(1000 + half)).toBe(1);
  });

  it("上りと下りで同じ高さを通る", () => {
    const height = taikoHeight([1000, "taiko"]);
    const up = height(1000 + half / 2);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(1);
    expect(height(1000 + half * 1.5)).toBeCloseTo(up);
  });

  it("着地したあとは地面にいる", () => {
    const height = taikoHeight([1000, "taiko"]);
    expect(height(1000 + HOP.duration)).toBe(0);
    expect(height(1000 + HOP.duration * 3)).toBe(0);
  });

  it("ほかのパートが叩かれても跳ねない", () => {
    expect(taikoHeight([1000, "handbell"])(1000 + half)).toBe(0);
  });

  it("跳ねている途中で叩かれたら、そこから跳ね直す", () => {
    expect(taikoHeight([1000, "taiko"], [1000 + half, "taiko"])(1000 + half + half)).toBe(1);
  });

  it("まだ叩かれていない先の記録では跳ねない", () => {
    expect(taikoHeight([2000, "taiko"])(1000)).toBe(0);
  });
});
