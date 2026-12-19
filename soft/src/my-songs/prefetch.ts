// 曲のファイルを、解析の前に読んでおく (先読み)。
// CD から読むのは遅いので、いまの曲を解析しているあいだに、次の曲を CD から読んでおく。
// 読むのは 1 曲ずつ順に行う。CD で同時に 2 曲を読むと、ドライブが行き来してかえって遅くなる。
// 読んだ曲はメモリに載るので、どれを残すかは keep で決める (いまの曲と次の曲だけにする)。

/** 曲のファイルを、解析できる形 (Blob) にする。AIFF なら WAV にする。 */
export type Prepare<T> = (
  task: T,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
) => Promise<Blob>;

export type Prepared = {
  blob: Promise<Blob>;
  /** 読んだ割合 (0 から 1)。 */
  progress: () => number;
  /** 読んだ割合が変わるたびに呼ぶ。やめるときは返り値を呼ぶ。 */
  subscribe: (listener: (ratio: number) => void) => () => void;
};

type Entry = Prepared & { controller: AbortController };

export function createPrefetcher<K, T>(prepare: Prepare<T>) {
  const entries = new Map<K, Entry>();
  /** 読む順番待ち。前の曲を読み終えてから、次の曲を読み始める。 */
  let queue: Promise<void> = Promise.resolve();

  const release = (key: K) => {
    entries.get(key)?.controller.abort();
    entries.delete(key);
  };

  return {
    /** key の曲を読む。読み始めていれば、同じものを返す。 */
    prepare(key: K, task: T): Prepared {
      const existing = entries.get(key);
      if (existing) return existing;

      const controller = new AbortController();
      const listeners = new Set<(ratio: number) => void>();
      let progress = 0;
      const onProgress = (ratio: number) => {
        progress = ratio;
        for (const listener of listeners) listener(ratio);
      };
      const blob = queue.then(() => {
        if (controller.signal.aborted) throw new Error("とりやめました");
        return prepare(task, onProgress, controller.signal);
      });
      blob.catch(() => {}); // 使われずに捨てられたときに、未処理のエラーにしない。
      queue = blob.then(
        () => {},
        () => {},
      );
      const entry: Entry = {
        blob,
        controller,
        progress: () => progress,
        subscribe: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
      entries.set(key, entry);
      return entry;
    },
    /** keys のほかは捨てる。読んでいる途中なら、読むのをやめる。 */
    keep(keys: readonly K[]) {
      for (const key of entries.keys()) if (!keys.includes(key)) release(key);
    },
    /** 全部を捨てる。画面を離れるときに呼ぶ。 */
    dispose() {
      for (const key of entries.keys()) release(key);
    },
  };
}
