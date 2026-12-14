import { describe, expect, it } from "vite-plus/test";

import { currentPhase, latestPhaseOf, phaseAt, type Phase } from "#/controller/phase";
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

  it("終わりの記録の時刻から、曲が終わったあとになる", () => {
    const phases = new Timeline<Phase>();
    phases.add([
      { time: 1000, value: "countdown" },
      { time: 3400, value: "playing" },
      { time: 20000, value: "finished" },
    ]);
    expect(phaseAt(phases, 19999)).toBe("playing");
    expect(phaseAt(phases, 20000)).toBe("finished");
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

describe("latestPhaseOf", () => {
  it("いまの段階が先に進んでいても、指定した段階に入った記録を返す", () => {
    const phases = new Timeline<Phase>();
    const countdown = { time: 1000, value: "countdown" as const };
    const playing = { time: 3400, value: "playing" as const };
    phases.add([countdown, playing]);
    expect(latestPhaseOf(phases, "countdown", 999)).toBeUndefined();
    expect(latestPhaseOf(phases, "countdown", 1000)).toBe(countdown);
    expect(latestPhaseOf(phases, "countdown", 5000)).toBe(countdown);
    expect(latestPhaseOf(phases, "playing", 3399)).toBeUndefined();
    expect(latestPhaseOf(phases, "playing", 5000)).toBe(playing);
  });
});
