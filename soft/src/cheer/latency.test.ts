import { describe, expect, it } from "vite-plus/test";

import { createLatency } from "#/cheer/latency";
import { CHEER } from "#/config";

describe("createLatency", () => {
  it("まだ測っていなければ 0", () => {
    expect(createLatency().oneWayMs()).toBe(0);
  });

  it("いちばん短い往復の半分を片道とみなす", () => {
    const latency = createLatency();
    for (const ms of [120, 80, 300]) latency.add(ms);
    expect(latency.oneWayMs()).toBe(40);
  });

  it("古い往復は忘れる", () => {
    const latency = createLatency();
    latency.add(10);
    for (let index = 0; index < CHEER.sync.pingSamples; index++) latency.add(100);
    expect(latency.oneWayMs()).toBe(50);
  });

  it("壊れた値は数えない", () => {
    const latency = createLatency();
    latency.add(Number.NaN);
    latency.add(-5);
    latency.add(60);
    expect(latency.oneWayMs()).toBe(30);
  });
});
