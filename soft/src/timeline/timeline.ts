export interface ITimelineEntry<T> {
  time: number;
  value: T;
}

/** Timeline のうち、読むための部分。 */
export interface IReadonlyTimeline<T> {
  readonly entries: readonly ITimelineEntry<T>[];
  between(start: number, end: number): ITimelineEntry<T>[];
}

/**
 * 時間を持つ状態の一覧。time の昇順に常に並ぶ。
 *
 * 並び順は add した時点の time で決まる。追加済みの要素の time を書き換えても並び替えないので、
 * 時刻を変えたいときは remove してから add し直す。
 */
export class Timeline<T> implements IReadonlyTimeline<T> {
  readonly #entries: ITimelineEntry<T>[] = [];

  /** 読み出し専用 (map / filter / length などはそのまま使える)。 */
  get entries(): readonly ITimelineEntry<T>[] {
    return this.#entries;
  }

  /** 時刻順の位置に差し込む。同じ time の要素どうしの順序は保証しない。 */
  add(entries: ITimelineEntry<T>[] | ITimelineEntry<T>): void {
    for (const entry of toArray(entries)) {
      // NaN はどの時刻とも比較できず、並び順を壊すので受け付けない。
      if (Number.isNaN(entry.time)) {
        throw new RangeError("Timeline: time に NaN は指定できない");
      }
      this.#entries.splice(
        this.#firstIndexWhere((time) => time > entry.time),
        0,
        entry,
      );
    }
  }

  /** 参照が同じ要素を取り除く。入っていない要素は無視する。 */
  remove(entries: ITimelineEntry<T>[] | ITimelineEntry<T>): void {
    for (const entry of toArray(entries)) {
      const index = this.#entries.indexOf(entry);
      if (index !== -1) this.#entries.splice(index, 1);
    }
  }

  /** start <= time < end の要素を返す。 */
  between(start: number, end: number): ITimelineEntry<T>[] {
    if (!(start < end)) return [];
    return this.#entries.slice(
      this.#firstIndexWhere((time) => time >= start),
      this.#firstIndexWhere((time) => time >= end),
    );
  }

  /**
   * 条件を満たす最初の位置を二分探索で返す (どれも満たさなければ length)。
   * 条件は「ある位置から後ろはずっと真」になるものに限る。
   */
  #firstIndexWhere(matches: (time: number) => boolean): number {
    let low = 0;
    let high = this.#entries.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (matches(this.#entries[middle].time)) high = middle;
      else low = middle + 1;
    }
    return low;
  }
}

/** entries を入れた新しい Timeline を作る (Array.from と同じ感覚)。要素は同じ参照のまま入る。 */
export function timelineFrom<T>(entries: Iterable<ITimelineEntry<T>>): Timeline<T> {
  const timeline = new Timeline<T>();
  timeline.add([...entries]);
  return timeline;
}

function toArray<T>(value: T[] | T): T[] {
  return Array.isArray(value) ? value : [value];
}
