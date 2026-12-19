import { describe, expect, it } from "vite-plus/test";
import { createPrefetcher } from "#/my-songs/prefetch";

// 読み終わりを、テストの側で決められる「読む」処理。
function controllable() {
  const started: string[] = [];
  const finish = new Map<string, () => void>();
  const progress = new Map<string, (ratio: number) => void>();
  const signals = new Map<string, AbortSignal>();
  const prepare = (task: string, onProgress: (ratio: number) => void, signal: AbortSignal) => {
    started.push(task);
    progress.set(task, onProgress);
    signals.set(task, signal);
    return new Promise<Blob>((resolve) => finish.set(task, () => resolve(new Blob([task]))));
  };
  return { prepare, started, finish, progress, signals };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("先読み", () => {
  it("1 曲ずつ順に読む。前の曲を読み終えてから次の曲を読み始める", async () => {
    const fake = controllable();
    const prefetcher = createPrefetcher<number, string>(fake.prepare);
    const first = prefetcher.prepare(1, "a");
    prefetcher.prepare(2, "b");
    await tick();
    expect(fake.started).toEqual(["a"]);

    fake.finish.get("a")!();
    expect(await (await first.blob).text()).toBe("a");
    await tick();
    expect(fake.started).toEqual(["a", "b"]);
  });

  it("同じ曲をもう一度頼んでも、読み直さない", async () => {
    const fake = controllable();
    const prefetcher = createPrefetcher<number, string>(fake.prepare);
    expect(prefetcher.prepare(1, "a")).toBe(prefetcher.prepare(1, "a"));
    await tick();
    expect(fake.started).toEqual(["a"]);
  });

  it("読んだ割合を知らせる", async () => {
    const fake = controllable();
    const prefetcher = createPrefetcher<number, string>(fake.prepare);
    const entry = prefetcher.prepare(1, "a");
    const seen: number[] = [];
    entry.subscribe((ratio) => seen.push(ratio));
    await tick();
    fake.progress.get("a")!(0.5);
    expect(seen).toEqual([0.5]);
    expect(entry.progress()).toBe(0.5);
  });

  it("keep に入れなかった曲は、読むのをやめる。まだ読み始めていなければ読まない", async () => {
    const fake = controllable();
    const prefetcher = createPrefetcher<number, string>(fake.prepare);
    prefetcher.prepare(1, "a");
    const second = prefetcher.prepare(2, "b");
    await tick();
    prefetcher.keep([1]);
    fake.finish.get("a")!();
    await expect(second.blob).rejects.toThrow("とりやめました");
    expect(fake.started).toEqual(["a"]);

    prefetcher.dispose();
    expect(fake.signals.get("a")!.aborted).toBe(true);
  });

  it("読むのに失敗しても、次の曲は読む", async () => {
    const prefetcher = createPrefetcher<number, string>(async (task) => {
      if (task === "bad") throw new Error("よめない");
      return new Blob([task]);
    });
    const bad = prefetcher.prepare(1, "bad");
    const good = prefetcher.prepare(2, "good");
    await expect(bad.blob).rejects.toThrow("よめない");
    expect(await (await good.blob).text()).toBe("good");
  });
});
