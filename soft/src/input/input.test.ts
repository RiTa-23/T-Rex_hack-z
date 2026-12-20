import { describe, expect, it } from "vite-plus/test";

import { createClock } from "#/clock/clock";
import { fakeNow } from "#/clock/fake-now";
import { createInput } from "#/input/input";

const setup = () => {
  const time = fakeNow();
  const target = new EventTarget();
  const input = createInput(createClock(time.now), target, () => ({ width: 1920, height: 1080 }));
  const press = (code: string, repeat = false) =>
    target.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat }));
  const tap = (clientX: number) =>
    target.dispatchEvent(Object.assign(new Event("pointerdown"), { clientX }));
  return { time, input, press, tap };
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

  it("タップは、触れたところのレーンのパートになる", () => {
    const { time, input, tap } = setup();
    // 画面の左端、レーンの間の境目 (670・960) の両側、画面の右端。
    for (const [index, x] of [0, 669, 671, 959, 961, 1919].entries()) {
      time.set(index * 100);
      tap(x);
    }
    expect(input.timeline.entries.map(({ value }) => value)).toEqual([
      "taiko",
      "taiko",
      "handbell",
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
    const { input, press, tap } = setup();
    input.stop();
    press("KeyA");
    tap(0);
    expect(input.timeline.entries).toEqual([]);
  });

  it("onHit で決めた関数が、叩かれたパートと時刻で呼ばれる", () => {
    const { time, input, press } = setup();
    const hits: [string, number][] = [];
    input.onHit((part, hitTime) => hits.push([part, hitTime]));
    time.set(120);
    press("KeyS");
    expect(hits).toEqual([["handbell", 120]]);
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
