import { describe, expect, it } from "vite-plus/test";

import { resetsPoints, swingPoints } from "#/cheer/cheer-points";
import { CHEER, CHEER_POWER } from "#/config";

describe("swingPoints", () => {
  it("演奏中は、テンポに合っているほど多く増える", () => {
    const swing = swingPoints({ phase: "playing", matched: false, powered: false });
    const rhythm = swingPoints({ phase: "playing", matched: true, powered: false });
    expect(swing).toBe(CHEER.points.swing);
    expect(rhythm).toBe(CHEER.points.rhythm);
    expect(rhythm).toBeGreaterThan(swing);
  });

  it("おうえんパワーが出ているあいだは倍になる", () => {
    expect(swingPoints({ phase: "playing", matched: true, powered: true })).toBe(
      CHEER.points.rhythm * CHEER_POWER.rate,
    );
  });

  it.each(["waiting", "countdown", "finished", "result", undefined] as const)(
    "演奏中でなければ増えない (%s)",
    (phase) => {
      expect(swingPoints({ phase, matched: true, powered: true })).toBe(0);
    },
  );
});

describe("resetsPoints", () => {
  it("次の曲を待っているときと、始まったときに 0 に戻す", () => {
    expect(resetsPoints("waiting")).toBe(true);
    expect(resetsPoints("countdown")).toBe(true);
    expect(resetsPoints("playing")).toBe(false);
    expect(resetsPoints("result")).toBe(false);
  });
});
