import { afterEach, expect, it, vi } from "vite-plus/test";

import { keepAwake } from "#/cheer/wake-lock";

afterEach(() => vi.unstubAllGlobals());

it("許可を重ねて取っても、やめたときにすべて解除する", async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const locks: { release: () => Promise<void>; released: boolean }[] = [];
  const request = async () => {
    const lock = { released: false, release: async () => void (lock.released = true) };
    locks.push(lock);
    return lock;
  };
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { wakeLock: { request } });

  const stop = keepAwake();
  // 1 回目の許可が下りる前に、画面に戻ってきて 2 回目を取る。
  page.dispatchEvent(new Event("visibilitychange"));
  await new Promise((resolve) => setTimeout(resolve));
  expect(locks.map((lock) => lock.released)).toEqual([true, false]);

  stop();
  expect(locks.map((lock) => lock.released)).toEqual([true, true]);
});
