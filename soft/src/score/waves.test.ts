import { describe, expect, it } from "vite-plus/test";

import { BACKGROUND } from "#/config";
import type { Scene } from "#/score/scenes";
import { waveLayers } from "#/score/waves";

const { maxCount, reach, density } = BACKGROUND.wave;

const scene = (rest: Partial<Scene>): Scene => ({
  fromBar: 0,
  wave: [0.25, 0.75, 0.5, 0.75],
  loud: 0.5,
  fine: 0,
  ...rest,
});

describe("場面の波", () => {
  it("細かく上下する場面ほど、枚数が増える", () => {
    expect(waveLayers(scene({ fine: 0 }))).toHaveLength(1);
    expect(waveLayers(scene({ fine: 0.5 }))).toHaveLength(Math.round(maxCount / 2));
    expect(waveLayers(scene({ fine: 1 }))).toHaveLength(maxCount);
  });

  it("形は場面の音の大きさの並びで、いちばん大きいところが loud に比例した高さに届く", () => {
    const [{ heights }] = waveLayers(scene({ loud: 0.5 }));
    expect(heights).toEqual([0, 0.5 * reach, 0.25 * reach, 0.5 * reach]);
    expect(Math.max(...waveLayers(scene({ loud: 1 }))[0].heights)).toBe(reach);
  });

  it("奥から手前へ並び、手前ほど低い", () => {
    const tops = waveLayers(scene({ fine: 1 })).map(({ heights }) => Math.max(...heights));
    expect(tops).toEqual([...tops].sort((a, b) => b - a));
    expect(tops[0]).toBeCloseTo(0.5 * reach);
  });

  it("全部が重なるところの濃さは、枚数によらず loud に比例する", () => {
    for (const fine of [0, 0.5, 1]) {
      const layers = waveLayers(scene({ loud: 0.8, fine }));
      const clear = layers.reduce((rest, { alpha }) => rest * (1 - alpha), 1);
      expect(1 - clear).toBeCloseTo(0.8 * density);
    }
  });

  it("音を測っていない場面は、波を出さない", () => {
    expect(waveLayers(scene({ wave: [], loud: 0 }))).toEqual([]);
  });
});
