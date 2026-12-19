import { describe, expect, it } from "vite-plus/test";

import { BACKGROUND } from "#/config";
import { ITEMS, pictureOf } from "#/score/items";
import { placeItems } from "#/score/items/place";
import type { Scene } from "#/score/scenes";

const scene = (rest: Partial<Scene>): Scene => ({
  fromBar: 0,
  wave: [0.25, 0.75, 0.5, 0.75, 0.25, 0.5],
  loud: 0.5,
  rise: 0.5,
  fine: 0.5,
  seed: 0,
  ...rest,
});

const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

describe("アイテム", () => {
  it("100 個あって、名前が重ならない", () => {
    expect(ITEMS).toHaveLength(100);
    expect(new Set(ITEMS.map(({ name }) => name)).size).toBe(100);
  });

  it("どの色相の場面にも、置く数より多くのアイテムがある", () => {
    const { count, hueReach } = BACKGROUND.item;
    for (let hue = 0; hue < 360; hue++) {
      const near = ITEMS.filter((item) => apart(item.hue, hue) < hueReach);
      expect(near.length).toBeGreaterThan(count);
    }
  });

  it("どのアイテムも、SVG として描ける", () => {
    for (const item of ITEMS) {
      const picture = pictureOf(item, item.hue, 100);
      expect(picture).not.toContain("undefined");
      expect(picture).not.toContain("NaN");
    }
  });
});

describe("アイテムの置き方", () => {
  it("同じ場面は、いつも同じ並びになる", () => {
    expect(placeItems(scene({ seed: 1234 }))).toEqual(placeItems(scene({ seed: 1234 })));
  });

  it("seed が違うと、並びが変わる", () => {
    const names = (seed: number) => placeItems(scene({ seed })).map(({ item }) => item.name);
    expect(names(360)).not.toEqual(names(720));
  });

  it("場面の色相に近いアイテムだけを、重ならないように選ぶ", () => {
    for (const seed of [10, 100, 200, 300, 12345]) {
      const placed = placeItems(scene({ seed }));
      expect(placed).toHaveLength(BACKGROUND.item.count);
      expect(new Set(placed.map(({ item }) => item.name)).size).toBe(placed.length);
      for (const { item } of placed) {
        expect(apart(item.hue, seed % 360)).toBeLessThan(BACKGROUND.item.hueReach);
      }
    }
  });

  it("左から右へ順に並び、画面の上にはみ出さない", () => {
    const placed = placeItems(scene({ seed: 77, rise: 1, fine: 1 }));
    const alongs = placed.map(({ along }) => along);
    expect(alongs).toEqual([...alongs].sort((a, b) => a - b));
    for (const { foot, size } of placed) expect(foot + size).toBeLessThanOrEqual(1);
  });

  it("音を測っていない場面には、置かない", () => {
    expect(placeItems(scene({ wave: [], loud: 0, rise: 0 }))).toEqual([]);
  });
});
