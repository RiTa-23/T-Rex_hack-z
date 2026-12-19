import { describe, expect, it } from "vite-plus/test";

import type { Phase } from "#/controller/phase";
import { pictureAlpha, pictureIndex, playProgress } from "#/renderer/pixi/play-progress";
import { Timeline } from "#/timeline/timeline";

// 1000 で準備がそろい、3000 から 13000 まで演奏する。
function startedPhases() {
  const phases = new Timeline<Phase>();
  phases.add([
    { time: 1000, value: "countdown" },
    { time: 3000, value: "playing" },
    { time: 13000, value: "finished" },
    { time: 15000, value: "result" },
  ]);
  return phases;
}

describe("playProgress", () => {
  it("演奏が始まるまでは undefined", () => {
    expect(playProgress(new Timeline<Phase>(), 500)).toBeUndefined();
    expect(playProgress(startedPhases(), 2999)).toBeUndefined();
  });

  it("演奏が始まってからのミリ秒と、演奏の長さを返す", () => {
    expect(playProgress(startedPhases(), 3000)).toEqual({
      startAt: 3000,
      sinceMs: 0,
      lengthMs: 10000,
    });
    expect(playProgress(startedPhases(), 8000)?.sinceMs).toBe(5000);
  });

  it("演奏が終わったあとも進みつづける", () => {
    expect(playProgress(startedPhases(), 14000)?.sinceMs).toBe(11000);
  });
});

describe("pictureAlpha", () => {
  const at = (now: number) => playProgress(startedPhases(), now);

  it("演奏が始まるまでは、どの絵も出ない", () => {
    expect(pictureAlpha(at(2000), 0, 1000)).toBe(0);
    expect(pictureAlpha(at(2000), 0.5, 1000)).toBe(0);
  });

  it("頭から出す絵は、演奏が始まると fadeMs かけて濃くなる", () => {
    expect(pictureAlpha(at(3000), 0, 1000)).toBe(0);
    expect(pictureAlpha(at(3500), 0, 1000)).toBe(0.5);
    expect(pictureAlpha(at(4000), 0, 1000)).toBe(1);
  });

  it("途中から出す絵は、その割合まで進んでから濃くなる", () => {
    // 演奏は 10000 ミリ秒なので、0.5 は演奏が始まって 5000 ミリ秒のところ。
    expect(pictureAlpha(at(7999), 0.5, 1000)).toBe(0);
    expect(pictureAlpha(at(8250), 0.5, 1000)).toBe(0.25);
    expect(pictureAlpha(at(9000), 0.5, 1000)).toBe(1);
  });

  it("演奏が終わったあとも、出た絵は出たまま", () => {
    expect(pictureAlpha(at(16000), 0.75, 1000)).toBe(1);
  });

  it("終わる時刻の記録がなければ、頭から出す絵だけを出す", () => {
    const phases = new Timeline<Phase>();
    phases.add({ time: 3000, value: "playing" });
    expect(pictureAlpha(playProgress(phases, 9000), 0, 1000)).toBe(1);
    expect(pictureAlpha(playProgress(phases, 9000), 0.25, 1000)).toBe(0);
  });
});

describe("pictureIndex", () => {
  const froms = [0, 0.25, 0.5, 0.75];
  const at = (now: number) => pictureIndex(playProgress(startedPhases(), now)!, froms);

  it("演奏が始まると、頭から出す絵になる", () => {
    expect(at(3000)).toBe(0);
    expect(at(5499)).toBe(0);
  });

  it("絵が出はじめる時刻ちょうどから、次の絵になる", () => {
    // 演奏は 3000 から 10000 ミリ秒なので、0.25 は 5500、0.75 は 10500。
    expect(at(5500)).toBe(1);
    expect(at(10499)).toBe(2);
    expect(at(10500)).toBe(3);
  });

  it("演奏が終わったあとは、最後の絵のまま", () => {
    expect(at(16000)).toBe(3);
  });

  it("頭から出す絵がなければ、はじめはどれも出ていない", () => {
    expect(pictureIndex(playProgress(startedPhases(), 3000)!, [0.25, 0.5])).toBe(-1);
  });
});
