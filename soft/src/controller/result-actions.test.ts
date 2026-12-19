import { describe, expect, it } from "vite-plus/test";

import { RESULT } from "#/config";
import type { Phase } from "#/controller/phase";
import { canChooseResultAction } from "#/controller/result-actions";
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

describe("canChooseResultAction", () => {
  it("始まるのを待っているあいだは操作できない", () => {
    expect(canChooseResultAction(new Timeline<Phase>(), 1000)).toBe(false);
  });

  it("演奏中と、曲が終わってリザルトが出るまでは操作できない", () => {
    const phases = phasesUntil(60_000);
    expect(canChooseResultAction(phases, 30_000)).toBe(false);
    expect(canChooseResultAction(phases, 59_000)).toBe(false);
  });

  it("リザルトが出た直後は操作できず、waitMs が過ぎたら操作できる", () => {
    const phases = phasesUntil(60_000);
    expect(canChooseResultAction(phases, 60_000)).toBe(false);
    expect(canChooseResultAction(phases, 60_000 + RESULT.actions.waitMs - 1)).toBe(false);
    expect(canChooseResultAction(phases, 60_000 + RESULT.actions.waitMs)).toBe(true);
  });
});
