import { describe, expect, it } from "vite-plus/test";

import { createInput } from "#/input/input";

// 手で進められる偽の時計。
const fakeClock = () => {
  let current = 0;
  return { elapsed: () => current, set: (time: number) => (current = time) };
};

const setup = () => {
  const clock = fakeClock();
  const target = new EventTarget();
  const input = createInput(clock, target);
  const press = (code: string, repeat = false) =>
    target.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat }));
  return { clock, input, press };
};

describe("createInput", () => {
  it("A S D F が左から順のパートになる", () => {
    const { input, press } = setup();
    for (const code of ["KeyA", "KeyS", "KeyD", "KeyF"]) press(code);
    expect(input.timeline.entries.map((entry) => entry.value)).toEqual([
      "taiko",
      "handbell",
      "castanets",
      "triangle",
    ]);
  });

  it("叩いた時刻つきで Timeline に記録し、同じ内容を知らせる", () => {
    const { clock, input, press } = setup();
    const hits: [string, number][] = [];
    input.subscribe((part, time) => hits.push([part, time]));
    clock.set(120);
    press("KeyA");
    clock.set(480.5);
    press("KeyF");
    expect(input.timeline.entries).toEqual([
      { time: 120, value: "taiko" },
      { time: 480.5, value: "triangle" },
    ]);
    expect(hits).toEqual([
      ["taiko", 120],
      ["triangle", 480.5],
    ]);
  });

  it("subscribe の戻り値を呼ぶと、知らされなくなる (記録は続く)", () => {
    const { input, press } = setup();
    const hits: string[] = [];
    input.subscribe((part) => hits.push(part))();
    press("KeyA");
    expect(hits).toEqual([]);
    expect(input.timeline.entries).toHaveLength(1);
  });

  it("関係ないキーと、押しっぱなしの連続入力は無視する", () => {
    const { input, press } = setup();
    press("KeyJ");
    press("KeyA", true);
    expect(input.timeline.entries).toEqual([]);
  });

  it("destroy したあとは反応しない", () => {
    const { input, press } = setup();
    input.destroy();
    press("KeyA");
    expect(input.timeline.entries).toEqual([]);
  });
});
