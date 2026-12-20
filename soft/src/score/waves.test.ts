import { describe, expect, it } from "vite-plus/test";

import { BACKGROUND } from "#/config";
import type { Scene } from "#/score/scenes";
import { heightAt, waveColor, waveLayers } from "#/score/waves";

const { maxCount, reach, density } = BACKGROUND.wave;

const scene = (rest: Partial<Scene>): Scene => ({
  fromBar: 0,
  wave: [0.25, 0.75, 0.5, 0.75],
  loud: 0.5,
  rise: 0.5,
  fine: 0,
  seed: 0,
  ...rest,
});

describe("場面の波", () => {
  it("細かく上下する場面ほど、枚数が増える", () => {
    expect(waveLayers(scene({ fine: 0 }))).toHaveLength(1);
    expect(waveLayers(scene({ fine: 0.5 }))).toHaveLength(Math.round(maxCount / 2));
    expect(waveLayers(scene({ fine: 1 }))).toHaveLength(maxCount);
  });

  it("形は場面の音の大きさの並びで、いちばん大きいところが rise に比例した高さに届く", () => {
    const [{ heights }] = waveLayers(scene({ rise: 0.5 }));
    expect(heights).toEqual([0, 0.5 * reach, 0.25 * reach, 0.5 * reach]);
    expect(Math.max(...waveLayers(scene({ rise: 1 }))[0].heights)).toBe(reach);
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

describe("場面の波の色", () => {
  const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));

  it("seed が違うと、色相が変わる", () => {
    // 色相 0 は赤、240 は青。
    const [red, , blue] = channels(waveColor(scene({ seed: 0 })));
    expect(red).toBeGreaterThan(blue);
    const [otherRed, , otherBlue] = channels(waveColor(scene({ seed: 240 })));
    expect(otherBlue).toBeGreaterThan(otherRed);
  });

  it("どの色相でも、見た目の明るさが同じ", () => {
    for (let seed = 0; seed < 360; seed += 30) {
      const [red, green, blue] = channels(waveColor(scene({ seed })));
      const seen = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      expect(seen).toBeCloseTo(BACKGROUND.wave.brightness, 2);
    }
  });
});

describe("波の高さ", () => {
  it("点と点のあいだは、まっすぐつなぐ", () => {
    const layer = { heights: [0, 0.4, 0.2], alpha: 1 };
    expect(heightAt(layer, 0)).toBe(0);
    expect(heightAt(layer, 0.25)).toBeCloseTo(0.2);
    expect(heightAt(layer, 0.75)).toBeCloseTo(0.3);
    expect(heightAt(layer, 1)).toBe(0.2);
  });
});
