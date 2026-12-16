import { describe, expect, it } from "vite-plus/test";

import { shouldSend } from "#/cheer/connect";

describe("shouldSend", () => {
  it("ようすが変わったら送り、変わらなければ送らない", () => {
    expect(shouldSend("rhythm", { level: "swing", at: 0 }, 1000)).toBe(true);
    expect(shouldSend("swing", { level: "swing", at: 0 }, 1000)).toBe(false);
  });

  it("まだ振っていないあいだは何も送らない", () => {
    expect(shouldSend("rest", undefined, 1000)).toBe(false);
    expect(shouldSend("swing", undefined, 1000)).toBe(true);
  });

  it("振っているあいだはたまに送り直し、やめたあとは送り直さない", () => {
    expect(shouldSend("rhythm", { level: "rhythm", at: 0 }, 5000)).toBe(true);
    expect(shouldSend("rest", { level: "rest", at: 0 }, 60_000)).toBe(false);
  });
});
