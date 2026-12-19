import { describe, expect, it } from "vite-plus/test";

import { CHEER_METER, JOIN_CODE, SCREEN } from "#/config";
import { placeOnScreen, visibleArea } from "#/renderer/pixi/screen-place";

describe("placeOnScreen", () => {
  it.each([
    ["16:9", 1920, 1080],
    ["16:10", 1280, 800],
    ["横長", 2560, 1080],
  ])("%s では、縦がぴったり収まる", (_, width, height) => {
    const { scale, x, y } = placeOnScreen({ width, height });
    expect(scale).toBeCloseTo(height / SCREEN.height);
    expect(x).toBeCloseTo((width - SCREEN.width * scale) / 2);
    expect(y).toBeCloseTo(0);
  });

  it.each([
    ["4:3", 1024, 768],
    ["5:4", 1280, 1024],
    ["縦長", 768, 1024],
  ])("%s でも、両脇の QR と応援の表示が切れず、下にそろう", (_, width, height) => {
    const { scale, x, y } = placeOnScreen({ width, height });
    const left = x + (JOIN_CODE.x - JOIN_CODE.panel.width / 2) * scale;
    const right = x + (CHEER_METER.x + CHEER_METER.lights.width / 2) * scale;
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(width);
    expect(y).toBeGreaterThan(0);
    expect(y + SCREEN.height * scale).toBeCloseTo(height);
  });
});

describe("visibleArea", () => {
  it.each([
    ["16:9", 1920, 1080],
    ["16:10", 1280, 800],
    ["横長", 2560, 1080],
    ["4:3", 1024, 768],
    ["縦長", 768, 1024],
  ])("%s で、置いた設計上の画面に重ねると、実際の画面とぴったり重なる", (_, width, height) => {
    const { scale, x, y } = placeOnScreen({ width, height });
    const area = visibleArea({ width, height });
    expect(x + area.x * scale).toBeCloseTo(0);
    expect(y + area.y * scale).toBeCloseTo(0);
    expect(area.width * scale).toBeCloseTo(width);
    expect(area.height * scale).toBeCloseTo(height);
  });

  it("16:9 では、設計上の画面そのもの", () => {
    const area = visibleArea({ width: 1280, height: 720 });
    expect(area.x).toBeCloseTo(0);
    expect(area.y).toBeCloseTo(0);
    expect(area.width).toBeCloseTo(SCREEN.width);
    expect(area.height).toBeCloseTo(SCREEN.height);
  });
});
