import { describe, expect, it } from "vite-plus/test";

import { watchRotation } from "#/cheer/motion";

const setup = () => {
  const target = new EventTarget();
  const speeds: number[] = [];
  const stop = watchRotation((speed) => speeds.push(speed), target);
  const move = (rotationRate: object | null) =>
    target.dispatchEvent(Object.assign(new Event("devicemotion"), { rotationRate }));
  return { speeds, stop, move };
};

describe("watchRotation", () => {
  it("3 つの軸をまとめた速さを知らせる", () => {
    const { speeds, move } = setup();
    move({ alpha: 20, beta: -30, gamma: 60 });
    expect(speeds).toEqual([70]);
  });

  it("一部の軸の値がなくても、残りの軸で知らせる", () => {
    const { speeds, move } = setup();
    move({ alpha: null, beta: 200, gamma: 0 });
    expect(speeds).toEqual([200]);
  });

  it("ジャイロの値が入っていなければ知らせない", () => {
    const { speeds, move } = setup();
    move(null);
    move({ alpha: null, beta: null, gamma: null });
    expect(speeds).toEqual([]);
  });

  it("止めたあとは知らせない", () => {
    const { speeds, stop, move } = setup();
    stop();
    move({ alpha: 100, beta: 0, gamma: 0 });
    expect(speeds).toEqual([]);
  });
});
