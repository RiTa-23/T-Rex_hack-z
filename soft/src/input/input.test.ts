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
    const { time, input, press } = setup();
    // 同じ時刻の記録どうしは Timeline が順序を保証しないので、1 つずつ時刻をずらして叩く。
    for (const [index, code] of ["KeyA", "KeyS", "KeyD", "KeyF"].entries()) {
      time.set(index * 100);
      press(code);
    }
    expect(input.timeline.entries).toEqual([
      { time: 0, value: "taiko" },
      { time: 100, value: "handbell" },
      { time: 200, value: "castanets" },
      { time: 300, value: "triangle" },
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

  it("onHit で決めた関数が、記録と同じ内容で呼ばれる", () => {
    const { time, input, press } = setup();
    const hits: [string, number][] = [];
    input.onHit((part, at) => hits.push([part, at]));
    time.set(120);
    press("KeyS");
    expect(hits).toEqual([["handbell", 120]]);
    expect(input.timeline.entries).toEqual([{ time: 120, value: "handbell" }]);
  });

  it("関係ないキーや押しっぱなしでは onHit を呼ばない", () => {
    const { input, press } = setup();
    const hits: string[] = [];
    input.onHit((part) => hits.push(part));
    press("KeyJ");
    press("KeyA", true);
    expect(hits).toEqual([]);
  });
});
