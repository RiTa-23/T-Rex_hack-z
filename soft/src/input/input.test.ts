import { describe, expect, it } from "vite-plus/test";

import { createClock } from "#/clock/clock";
import { fakeNow } from "#/clock/fake-now";
import { createInput } from "#/input/input";

const setup = () => {
  const time = fakeNow();
  const target = new EventTarget();
  const input = createInput(createClock(time.now), target);
  const press = (code: string, repeat = false) =>
    target.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat }));
  return { time, input, press };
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

  it("叩いた時刻つきで Timeline に記録する", () => {
    const { time, input, press } = setup();
    time.set(120);
    press("KeyA");
    time.set(480.5);
    press("KeyF");
    expect(input.timeline.entries).toEqual([
      { time: 120, value: "taiko" },
      { time: 480.5, value: "triangle" },
    ]);
  });

  it("関係ないキーと、押しっぱなしの連続入力は無視する", () => {
    const { input, press } = setup();
    press("KeyJ");
    press("KeyA", true);
    expect(input.timeline.entries).toEqual([]);
  });

  it("stop したあとは反応しない", () => {
    const { input, press } = setup();
    input.stop();
    press("KeyA");
    expect(input.timeline.entries).toEqual([]);
  });
});
