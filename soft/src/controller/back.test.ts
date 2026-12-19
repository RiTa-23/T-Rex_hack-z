import { describe, expect, it } from "vite-plus/test";

import { RESULT } from "#/config";
import { canGoBack } from "#/controller/back";
import type { Phase } from "#/controller/phase";
import { Timeline } from "#/timeline/timeline";

const phasesUntil = (resultAt: number) => {
  const phases = new Timeline<Phase>();
  phases.add([
    { time: 0, value: "countdown" },
    { time: 2400, value: "playing" },
    { time: resultAt - 2500, value: "finished" },
    { time: resultAt, value: "result" },
  ]);
  return phases;
};

describe("canGoBack", () => {
  it("始まるのを待っているあいだは戻れない", () => {
    expect(canGoBack(new Timeline<Phase>(), 1000)).toBe(false);
  });

  it("演奏中と、曲が終わってリザルトが出るまでは戻れない", () => {
    const phases = phasesUntil(60_000);
    expect(canGoBack(phases, 30_000)).toBe(false);
    expect(canGoBack(phases, 59_000)).toBe(false);
  });

  it("リザルトが出た直後は戻れず、waitMs が過ぎたら戻れる", () => {
    const phases = phasesUntil(60_000);
    expect(canGoBack(phases, 60_000)).toBe(false);
    expect(canGoBack(phases, 60_000 + RESULT.back.waitMs - 1)).toBe(false);
    expect(canGoBack(phases, 60_000 + RESULT.back.waitMs)).toBe(true);
  });
});
