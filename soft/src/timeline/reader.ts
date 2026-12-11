import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

// Timeline を続きから読む。返す関数に now を渡すと、前に読んだ時刻から now の手前までの要素を返す。
// 読み位置は作るたびに別なので、読む側ごとに 1 つ作る。
// 読み終えた時刻より前にあとから足された要素は返さない。
export function createReader<T>(timeline: Timeline<T>) {
  let readUntil = Number.NEGATIVE_INFINITY;

  return (now: number): ITimelineEntry<T>[] => {
    // now が前より進んでいなければ読み位置を動かさない。戻すと、返したものをもう一度返してしまう。
    if (!(now > readUntil)) return [];
    const entries = timeline.between(readUntil, now);
    readUntil = now;
    return entries;
  };
}
