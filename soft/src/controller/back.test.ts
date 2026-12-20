import { describe, expect, it } from "vite-plus/test";

import { PARTS, RESULT, type PartId } from "#/config";
import { backTimes, canGoBack, isAllBack } from "#/controller/back";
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

describe("backTimes", () => {
  const hitsAt = (times: [PartId, number][]) => {
    const hits = new Timeline<PartId>();
    hits.add(times.map(([value, time]) => ({ time, value })));
    return hits;
  };
  const openAt = 60_000 + RESULT.back.waitMs;

  it("戻れるようになる前に叩いたぶんは数えない", () => {
    const state = { hits: hitsAt([["taiko", openAt - 1]]), phases: phasesUntil(60_000) };
    expect(backTimes(state, openAt + 1000).size).toBe(0);
  });

  it("戻れるようになってから叩いたパートを、最初の時刻で数える", () => {
    const hits = hitsAt([
      ["taiko", openAt],
      ["taiko", openAt + 500],
    ]);
    const state = { hits, phases: phasesUntil(60_000) };
    expect(backTimes(state, openAt + 1000).get("taiko")).toBe(openAt);
  });

  it("全パートが叩いたら、そろったとみなす", () => {
    const hits = hitsAt(PARTS.map((part, index) => [part.id, openAt + index * 100]));
    const state = { hits, phases: phasesUntil(60_000) };
    expect(isAllBack(state, openAt + 200)).toBe(false);
    expect(isAllBack(state, openAt + 1000)).toBe(true);
  });
});
