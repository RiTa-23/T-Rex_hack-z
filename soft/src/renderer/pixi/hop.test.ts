import { describe, expect, it } from "vite-plus/test";

import { HOP, type CharacterId } from "#/config";
import { hopHeight } from "#/renderer/pixi/hop";
import { Timeline } from "#/timeline/timeline";

const half = HOP.duration / 2;

const hitsAt = (...entries: [number, CharacterId][]) => {
  const hits = new Timeline<CharacterId>();
  hits.add(entries.map(([time, value]) => ({ time, value })));
  return hits;
};

describe("hopHeight", () => {
  it("叩かれていなければ地面にいる", () => {
    expect(hopHeight(hitsAt(), "taiko", 1000)).toBe(0);
  });

  it("叩かれてから着地までの半分で、てっぺんに来る", () => {
    expect(hopHeight(hitsAt([1000, "taiko"]), "taiko", 1000 + half)).toBe(1);
  });

  it("上りと下りで同じ高さを通る", () => {
    const hits = hitsAt([1000, "taiko"]);
    const up = hopHeight(hits, "taiko", 1000 + half / 2);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(1);
    expect(hopHeight(hits, "taiko", 1000 + half * 1.5)).toBeCloseTo(up);
  });

  it("着地したあとは地面にいる", () => {
    const hits = hitsAt([1000, "taiko"]);
    expect(hopHeight(hits, "taiko", 1000 + HOP.duration)).toBe(0);
    expect(hopHeight(hits, "taiko", 1000 + HOP.duration * 3)).toBe(0);
  });

  it("ほかのパートが叩かれても跳ねない", () => {
    expect(hopHeight(hitsAt([1000, "handbell"]), "taiko", 1000 + half)).toBe(0);
  });

  it("跳ねている途中で叩かれたら、そこから跳ね直す", () => {
    const hits = hitsAt([1000, "taiko"], [1000 + half, "taiko"]);
    expect(hopHeight(hits, "taiko", 1000 + half + half)).toBe(1);
  });

  it("まだ叩かれていない先の記録では跳ねない", () => {
    expect(hopHeight(hitsAt([2000, "taiko"]), "taiko", 1000)).toBe(0);
  });
});
