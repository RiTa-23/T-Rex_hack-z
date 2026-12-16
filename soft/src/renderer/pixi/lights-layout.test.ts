import { describe, expect, it } from "vite-plus/test";

import { layoutLights } from "#/renderer/pixi/lights-layout";

const frame = { width: 280, height: 560, maxPitch: 56 };

describe("layoutLights", () => {
  it("少なければ、決めた大きさのまま並べる", () => {
    expect(layoutLights(3, frame)).toEqual({ pitch: 56, columns: 3 });
    expect(layoutLights(50, frame)).toEqual({ pitch: 56, columns: 5 });
  });

  it.each([51, 300, 1000, 10_000])("%i 人でも枠に収まる", (count) => {
    const { pitch, columns } = layoutLights(count, frame);
    expect(columns * pitch).toBeLessThanOrEqual(frame.width);
    expect(Math.ceil(count / columns) * pitch).toBeLessThanOrEqual(frame.height);
  });

  it("誰もいなくても計算できる", () => {
    expect(layoutLights(0, frame)).toEqual({ pitch: 56, columns: 1 });
  });
});
