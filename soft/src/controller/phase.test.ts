import { describe, expect, it } from "vite-plus/test";

import { currentPhase, phaseAt, type Phase } from "#/controller/phase";
import { Timeline } from "#/timeline/timeline";

describe("phaseAt", () => {
  it("何も記録されていなければ、始まるのを待っている", () => {
    expect(phaseAt(new Timeline<Phase>(), 1000)).toBe("waiting");
  });

  it("始まった時刻より前は待っていて、その時刻ちょうどから演奏中になる", () => {
    const phases = new Timeline<Phase>();
    phases.add({ time: 1000, value: "playing" });
    expect(phaseAt(phases, 999)).toBe("waiting");
    expect(phaseAt(phases, 1000)).toBe("playing");
    expect(phaseAt(phases, 5000)).toBe("playing");
  });

  it("カウントダウンの記録のあと、演奏の記録の時刻から演奏中になる", () => {
    const phases = new Timeline<Phase>();
    phases.add([
      { time: 1000, value: "countdown" },
      { time: 3400, value: "playing" },
    ]);
    expect(phaseAt(phases, 999)).toBe("waiting");
    expect(phaseAt(phases, 1000)).toBe("countdown");
    expect(phaseAt(phases, 3399)).toBe("countdown");
    expect(phaseAt(phases, 3400)).toBe("playing");
  });
});

describe("currentPhase", () => {
  it("now までのうち、いちばん新しい記録を返す", () => {
    const phases = new Timeline<Phase>();
    const first = { time: 1000, value: "countdown" as const };
    const second = { time: 3000, value: "playing" as const };
    phases.add([first, second]);
    expect(currentPhase(phases, 500)).toBeUndefined();
    expect(currentPhase(phases, 2000)).toBe(first);
    expect(currentPhase(phases, 3000)).toBe(second);
  });
});
