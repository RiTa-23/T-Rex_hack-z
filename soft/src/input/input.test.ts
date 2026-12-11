import { describe, expect, it } from "vite-plus/test";

import { createInput } from "#/input/input";

// 手で進められる偽の時計。
const fakeClock = () => {
  let current = 0;
  return { elapsed: () => current, set: (time: number) => (current = time) };
};

const keyDown = (code: string, repeat = false) =>
  Object.assign(new Event("keydown"), { code, repeat });

const setup = () => {
  const clock = fakeClock();
  const target = new EventTarget();
  const hits: [string, number][] = [];
  const input = createInput(clock, (part, time) => hits.push([part, time]), target);
  return { clock, target, hits, input };
};

describe("createInput", () => {
  it("A S D F が左から順のパートになる", () => {
    const { target, hits } = setup();
    for (const code of ["KeyA", "KeyS", "KeyD", "KeyF"]) target.dispatchEvent(keyDown(code));
    expect(hits.map(([part]) => part)).toEqual(["taiko", "handbell", "castanets", "triangle"]);
  });

  it("叩いた時刻つきで Timeline に記録し、同じ内容を知らせる", () => {
    const { clock, target, hits, input } = setup();
    clock.set(120);
    target.dispatchEvent(keyDown("KeyA"));
    clock.set(480.5);
    input.hit("triangle");
    expect(input.timeline.entries).toEqual([
      { time: 120, value: "taiko" },
      { time: 480.5, value: "triangle" },
    ]);
    expect(hits).toEqual([
      ["taiko", 120],
      ["triangle", 480.5],
    ]);
  });

  it("関係ないキーと、押しっぱなしの連続入力は無視する", () => {
    const { target, hits } = setup();
    target.dispatchEvent(keyDown("KeyJ"));
    target.dispatchEvent(keyDown("KeyA", true));
    expect(hits).toEqual([]);
  });

  it("destroy したあとは反応しない", () => {
    const { target, hits, input } = setup();
    input.destroy();
    target.dispatchEvent(keyDown("KeyA"));
    expect(hits).toEqual([]);
  });
});
