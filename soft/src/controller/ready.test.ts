import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { isAllReady, readyTimes } from "#/controller/ready";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const state = { hits: new Timeline<PartId>(), phases: new Timeline<Phase>() };
  const hit = (time: number, value: PartId) => state.hits.add({ time, value });
  return { state, hit, ...state };
};

describe("readyTimes", () => {
  it("まだ誰も叩いていなければ、どのパートも準備ができていない", () => {
    const { state } = setup();
    expect(readyTimes(state, 1000).size).toBe(0);
  });

  it("叩かれたパートを、最初に叩かれた時刻で準備ができたとみなす", () => {
    const { state, hit } = setup();
    hit(100, "taiko");
    hit(200, "taiko");
    hit(300, "triangle");
    expect(readyTimes(state, 1000)).toEqual(
      new Map([
        ["taiko", 100],
        ["triangle", 300],
      ]),
    );
  });

  it("now より後の打鍵は数えず、now ちょうどの打鍵は数える", () => {
    const { state, hit } = setup();
    hit(100, "taiko");
    hit(200, "handbell");
    expect([...readyTimes(state, 100).keys()]).toEqual(["taiko"]);
  });

  it("始まったあとは、始まった時刻からの打鍵だけを数える", () => {
    const { state, hit, phases } = setup();
    hit(100, "taiko");
    phases.add({ time: 500, value: "playing" });
    hit(600, "castanets");
    expect([...readyTimes(state, 1000).keys()]).toEqual(["castanets"]);
  });
});

describe("isAllReady", () => {
  it("4 パートのうち 3 つしか叩かれていなければ、まだそろっていない", () => {
    const { state, hit } = setup();
    hit(100, "taiko");
    hit(200, "handbell");
    hit(300, "castanets");
    expect(isAllReady(state, 1000)).toBe(false);
  });

  it("同じパートを何度叩いても、ほかのパートの代わりにはならない", () => {
    const { state, hit } = setup();
    for (const time of [100, 200, 300, 400]) hit(time, "taiko");
    expect(isAllReady(state, 1000)).toBe(false);
  });

  it("4 パートすべてが叩かれたら、最後の 1 つが叩かれた時刻からそろう", () => {
    const { state, hit } = setup();
    hit(100, "taiko");
    hit(200, "handbell");
    hit(300, "castanets");
    hit(400, "triangle");
    expect(isAllReady(state, 399)).toBe(false);
    expect(isAllReady(state, 400)).toBe(true);
  });
});
