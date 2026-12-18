import { describe, expect, it } from "vite-plus/test";

import { shouldSend } from "#/cheer/connect";

describe("shouldSend", () => {
  it("ようすが変わったら送り、変わらなければ送らない", () => {
    expect(
      shouldSend({ level: "rhythm", points: 0 }, { level: "swing", points: 0, at: 0 }, 1000),
    ).toBe(true);
    expect(
      shouldSend({ level: "swing", points: 0 }, { level: "swing", points: 0, at: 0 }, 1000),
    ).toBe(false);
  });

  it("おうえんポイントが変わったら送る。0 に戻ったときも送る", () => {
    expect(
      shouldSend({ level: "swing", points: 4 }, { level: "swing", points: 3, at: 0 }, 1000),
    ).toBe(true);
    expect(
      shouldSend({ level: "rest", points: 0 }, { level: "rest", points: 30, at: 0 }, 1000),
    ).toBe(true);
  });

  it("まだ振っていないあいだは何も送らない", () => {
    expect(shouldSend({ level: "rest", points: 0 }, undefined, 1000)).toBe(false);
    expect(shouldSend({ level: "swing", points: 0 }, undefined, 1000)).toBe(true);
  });

  it("振っているあいだはたまに送り直し、やめたあとは送り直さない", () => {
    expect(
      shouldSend({ level: "rhythm", points: 9 }, { level: "rhythm", points: 9, at: 0 }, 5000),
    ).toBe(true);
    expect(
      shouldSend({ level: "rest", points: 9 }, { level: "rest", points: 9, at: 0 }, 60_000),
    ).toBe(false);
  });
});
