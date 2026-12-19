import { describe, expect, test } from "vite-plus/test";
import { DANCE } from "#/config";
import { dancePose } from "#/renderer/pixi/dance";

const { jumpBeat, jump, fc, ap, step } = DANCE;

describe("dancePose", () => {
  test("足踏みは、拍の頭で地面にいて、1 拍ごとに傾く向きが変わる", () => {
    expect(dancePose(1, 1, "none").y).toBe(0);
    expect(dancePose(0.5, 1, "none").y).toBeCloseTo(step.height);
    expect(dancePose(0.5, 1, "none").tilt).toBeCloseTo(step.tilt);
    expect(dancePose(1.5, 1, "none").tilt).toBeCloseTo(-step.tilt);
  });

  test("跳ねの高さは、たたけた率で決まる", () => {
    expect(dancePose(jumpBeat + 0.5, 0, "none").y).toBeCloseTo(jump.height[0]);
    expect(dancePose(jumpBeat + 0.5, 1, "none").y).toBeCloseTo(jump.height[1]);
    expect(dancePose(jumpBeat + 0.5, 1, "none").jumping).toBe(true);
  });

  test("跳ねる直前は、地面でしゃがんでいる", () => {
    const pose = dancePose(jumpBeat - 0.01, 1, "none");
    expect(pose.y).toBe(0);
    expect(pose.scaleY).toBeLessThan(0.75);
  });

  test("フルコンボは高く跳ねて 1 回まわり、ほかのパートと同じ拍で着地する", () => {
    expect(dancePose(jumpBeat + 0.5, 1, "fc").y).toBeCloseTo(jump.height[1] * fc.heightScale);
    expect(dancePose(jumpBeat + 0.9, 1, "fc").spin).toBeCloseTo(360);
    expect(dancePose(jumpBeat + 1, 1, "fc").jumping).toBe(false);
    expect(dancePose(jumpBeat + 1, 1, "fc").y).toBe(0);
  });

  test("オールパーフェクトは 4 回まわり、大きくなって傾いたまま空中にとどまってから着地する", () => {
    const stopped = dancePose(jumpBeat + ap.beats * 0.7, 1, "ap");
    expect(stopped.spin).toBeCloseTo(360 * ap.turns + ap.stopTilt);
    expect(stopped.scaleX).toBeGreaterThan(1);
    expect(stopped.y).toBeCloseTo(ap.height);
    expect(dancePose(jumpBeat + 1.5, 1, "ap").jumping).toBe(true);
    expect(dancePose(jumpBeat + ap.beats, 1, "ap").y).toBe(0);
  });

  test("跳ねおえたら、足踏みに戻る", () => {
    const pose = dancePose(jumpBeat + 6.5, 1, "ap");
    expect(pose.jumping).toBe(false);
    expect(pose.y).toBeCloseTo(step.height);
  });
});
