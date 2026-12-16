import { CHEER } from "#/config";

// 振った時刻の並びが、曲のテンポに合っているか。times は古い順、beatMs は曲の 1 拍の長さ。
// 比べるのは振りと振りの間隔だけで、拍の表に合っているかは見ない。
// 会場の音も通信も遅れるので、拍の位置まで比べると、合わせて振っている人を外してしまう。
//
// times には、行きと戻しが別々の振りとして入っている。戻しは行きより遅かったり、戻したあとに
// 止まったりするので、隣どうしの間隔は拍に合うとは限らない。1 つ前の振りと、2 つ前の振り
// (前回の同じ向きの振り) のどちらかとの間隔が合っていればよい。戻しが遅くて検出されなければ、
// 1 つ前が同じ向きの振りになる。
export function isInRhythm(times: readonly number[], beatMs: number): boolean {
  const { beats, swings, matches } = CHEER.rhythm;
  // 拍数ごとに数える。混ぜて数えると、でたらめに振っても合いやすくなる。
  return beats.some((count) => {
    const fits = (from: number | undefined, to: number) =>
      from !== undefined && isNear(to - from, beatMs * count);
    const matched = times.filter(
      (time, index) =>
        index >= times.length - swings &&
        (fits(times[index - 1], time) || fits(times[index - 2], time)),
    );
    return matched.length >= matches;
  });
}

function isNear(interval: number, target: number): boolean {
  return Math.abs(interval - target) <= target * CHEER.rhythm.tolerance;
}
