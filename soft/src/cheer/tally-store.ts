import type { CheerTally } from "#/cheer/protocol";

// 画面を切り替える間も、最後の集計と購読者を同じ接続で引き継ぐ。
export function createTallyStore() {
  let latest: CheerTally | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => latest,
    update: (tally: CheerTally) => {
      latest = tally;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
