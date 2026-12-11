import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

// Timeline を続きから読む。返す関数に now を渡すと、前に読んだ時刻から now の手前までの要素を返す。
// 読み位置は作るたびに別なので、読む側ごとに 1 つ作る。
export function createReader<T>(timeline: Timeline<T>) {
  let readUntil = Number.NEGATIVE_INFINITY;

  return (now: number): ITimelineEntry<T>[] => {
    const entries = timeline.between(readUntil, now);
    readUntil = now;
    return entries;
  };
}
