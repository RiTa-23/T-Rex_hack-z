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
  const input = createInput(clock, target);
  return { clock, target, input };
};

describe("createInput", () => {
  it("A S D F が左から順のパートになる", () => {
    const { target, input } = setup();
    for (const code of ["KeyA", "KeyS", "KeyD", "KeyF"]) target.dispatchEvent(keyDown(code));
    expect(input.timeline.entries.map((entry) => entry.value)).toEqual([
      "taiko",
      "handbell",
      "castanets",
      "triangle",
    ]);
  });

  it("叩いた時刻つきで Timeline に記録する", () => {
    const { clock, target, input } = setup();
    clock.set(120);
    target.dispatchEvent(keyDown("KeyA"));
    clock.set(480.5);
    input.hit("triangle");
    expect(input.timeline.entries).toEqual([
      { time: 120, value: "taiko" },
      { time: 480.5, value: "triangle" },
    ]);
  });

  it("subscribe すると、叩かれた瞬間に記録と同じ内容を知らされる", () => {
    const { clock, target, input } = setup();
    const hits: [string, number][] = [];
    input.subscribe((part, time) => hits.push([part, time]));
    clock.set(120);
    target.dispatchEvent(keyDown("KeyS"));
    clock.set(300);
    input.hit("taiko");
    expect(hits).toEqual([
      ["handbell", 120],
      ["taiko", 300],
    ]);
  });

  it("subscribe の戻り値を呼ぶと、知らされなくなる (記録は続く)", () => {
    const { input } = setup();
    const hits: string[] = [];
    const unsubscribe = input.subscribe((part) => hits.push(part));
    unsubscribe();
    input.hit("taiko");
    expect(hits).toEqual([]);
    expect(input.timeline.entries).toHaveLength(1);
  });

  it("関係ないキーと、押しっぱなしの連続入力は無視する", () => {
    const { target, input } = setup();
    target.dispatchEvent(keyDown("KeyJ"));
    target.dispatchEvent(keyDown("KeyA", true));
    expect(input.timeline.entries).toEqual([]);
  });

  it("destroy したあとはキーに反応しない", () => {
    const { target, input } = setup();
    input.destroy();
    target.dispatchEvent(keyDown("KeyA"));
    expect(input.timeline.entries).toEqual([]);
  });
});
