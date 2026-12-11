import { Timeline } from "#/timeline/timeline";

export type LoopedHits = {
  /** start <= 時刻 < end に叩く時刻 (ミリ秒) を昇順で返す。 */
  between: (start: number, end: number) => number[];
};

// 1 周ぶんの叩く時刻を、時刻 0 から終わりなく繰り返したもの。0 より前には何もない。
// times は 1 周の中の時刻 (0 以上 loopMs 未満のミリ秒)。
export function createLoopedHits(times: readonly number[], loopMs: number): LoopedHits {
  const timeline = new Timeline<null>();
  timeline.add(times.map((time) => ({ time, value: null })));

  return {
    between: (start, end) => {
      if (!(start < end)) return [];
      const hits: number[] = [];
      const firstLoop = Math.max(0, Math.floor(start / loopMs));
      // 周の頭が end より前にある周だけを見る。
      for (let loop = firstLoop; loop * loopMs < end; loop++) {
        const offset = loop * loopMs;
        for (const entry of timeline.between(start - offset, end - offset)) {
          hits.push(entry.time + offset);
        }
      }
      return hits;
    },
  };
}
