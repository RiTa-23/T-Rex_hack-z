import { CHEER } from "#/config";

// 振った時刻の並びが、曲のテンポに合っているか。times は古い順、beatMs は曲の 1 拍の長さ。
// 比べるのは振りと振りの間隔だけで、拍の表に合っているかは見ない。
// 会場の音も通信も遅れるので、拍の位置まで比べると、合わせて振っている人を外してしまう。
export function isInRhythm(times: readonly number[], beatMs: number): boolean {
  const { intervals, matches } = CHEER.rhythm;
  const recent = times.slice(-(intervals + 1));
  const matched = recent.slice(1).filter((time, index) => fitsBeat(time - recent[index], beatMs));
  return matched.length >= matches;
}

/** 間隔が、決めた拍数 (1 拍か 2 拍) のどれかの長さに合っているか。 */
function fitsBeat(interval: number, beatMs: number): boolean {
  const { beats, tolerance } = CHEER.rhythm;
  return beats.some((count) => {
    const target = beatMs * count;
    return Math.abs(interval - target) <= target * tolerance;
  });
}
