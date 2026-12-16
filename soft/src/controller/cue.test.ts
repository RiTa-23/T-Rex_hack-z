import { describe, expect, it } from "vite-plus/test";

import { COUNTDOWN, COUNTDOWN_MS } from "#/config";
import { cuesBetween } from "#/controller/cue";
import type { Phase } from "#/controller/phase";
import { toTimeline } from "#/timeline/timeline";

const phases = toTimeline<Phase>([
  { time: 1000, value: "countdown" },
  { time: 1000 + COUNTDOWN_MS, value: "playing" },
  { time: 20000, value: "finished" },
  { time: 22500, value: "result" },
]);

describe("cuesBetween", () => {
  it("数字ごとに count、そのあと start、finish、result の順に返す", () => {
    expect(cuesBetween(phases, 0, Infinity)).toEqual([
      { time: 1000, value: "count" },
      { time: 1000 + COUNTDOWN.stepMs, value: "count" },
      { time: 1000 + COUNTDOWN.stepMs * 2, value: "count" },
      { time: 1000 + COUNTDOWN_MS, value: "start" },
      { time: 20000, value: "finish" },
      { time: 22500, value: "result" },
    ]);
  });

  it("フレームの切れ目とちょうど重なっても、1 回だけ返す", () => {
    expect(cuesBetween(phases, 19990, 20000)).toEqual([{ time: 20000, value: "finish" }]);
    expect(cuesBetween(phases, 20000, 20010)).toEqual([]);
  });

  it("まだ始まっていなければ何も返さない", () => {
    expect(cuesBetween(toTimeline<Phase>([]), 0, Infinity)).toEqual([]);
  });
});
