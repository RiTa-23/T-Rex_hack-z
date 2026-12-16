import { describe, expect, it } from "vite-plus/test";

import { createSwingDetector } from "#/cheer/swing";

// 往復 periodMs・片側の振れ幅 degrees で、60 回/秒のセンサーを durationMs のあいだ揺らす。
const swingTimes = (periodMs: number, degrees: number, durationMs = 3800) => {
  const times: number[] = [];
  const detect = createSwingDetector((time) => times.push(time));
  const omega = (2 * Math.PI) / periodMs;
  for (let time = 0; time < durationMs; time += 1000 / 60) {
    detect(Math.abs(degrees * omega * 1000 * Math.sin(omega * time)), time);
  }
  return times;
};

describe("createSwingDetector", () => {
  it.each([
    ["小さく", 25],
    ["ふつうに", 45],
    ["大きく", 90],
  ])("%s振っても、往復を 2 振りと数える", (_, degrees) => {
    const times = swingTimes(760, degrees);
    expect(times).toHaveLength(10);
    for (const [index, time] of times.slice(1).entries()) {
      expect(Math.abs(time - times[index] - 380)).toBeLessThan(20);
    }
  });

  it("ゆっくり振っても数える", () => {
    expect(swingTimes(1520, 45)).toHaveLength(5);
  });

  it("手に持っているだけの小さな揺れは数えない", () => {
    expect(swingTimes(760, 5)).toEqual([]);
  });

  it("折り返しで回転が止まりきらなくても数える", () => {
    const times: number[] = [];
    const detect = createSwingDetector((time) => times.push(time));
    // 8 の字に振ると、折り返しでも別の向きに回っている。
    for (let time = 0; time < 3800; time += 1000 / 60) {
      detect(150 + 250 * Math.abs(Math.sin((Math.PI * time) / 380)), time);
    }
    expect(times).toHaveLength(10);
  });

  it("小刻みに振っても、間引かずに数える", () => {
    // 間引くと、実際より遅く振ったように見えて、テンポに合っているとみなされてしまう。
    for (const [index, time] of swingTimes(200, 30, 2000).entries()) {
      expect(Math.abs(time - index * 100)).toBeLessThan(30);
    }
  });

  it("人が振るには速すぎる震えは間引く", () => {
    const times = swingTimes(120, 20, 2000);
    for (const [index, time] of times.slice(1).entries()) {
      expect(time - times[index]).toBeGreaterThanOrEqual(80);
    }
  });
});
