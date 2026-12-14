import { describe, expect, it } from "vite-plus/test";

import { MIN_RETRIGGER_SEC, nextStartTime } from "#/renderer/sound/start-time";

describe("nextStartTime", () => {
  it("初めて鳴らすときは今の時刻を使う", () => {
    expect(nextStartTime(1.5, undefined)).toBe(1.5);
  });

  it("前の音より十分あとなら今の時刻を使う", () => {
    expect(nextStartTime(2, 1)).toBe(2);
  });

  it("前の音と同じ時刻なら少し後ろにずらす", () => {
    expect(nextStartTime(1, 1)).toBe(1 + MIN_RETRIGGER_SEC);
  });

  it("前の音より前の時刻になったときも、前の音より後ろにする", () => {
    const last = 1 + MIN_RETRIGGER_SEC;
    expect(nextStartTime(1, last)).toBeGreaterThan(last);
  });
});
