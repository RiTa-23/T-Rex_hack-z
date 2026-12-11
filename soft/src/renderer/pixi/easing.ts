// 動きを作るための小さな計算。ratio はどれも 0 から 1。

export function lerp(from: number, to: number, ratio: number) {
  return from + (to - from) * ratio;
}

/** はじめ速く、だんだんゆっくり。 */
export function easeOut(ratio: number) {
  return 1 - (1 - ratio) ** 3;
}

/** 1 を少し行きすぎてから、1 に落ち着く。 */
export function easeOutBack(ratio: number) {
  const overshoot = 1.7;
  return 1 + (overshoot + 1) * (ratio - 1) ** 3 + overshoot * (ratio - 1) ** 2;
}

/** from から少し行きすぎるまでふくらんで、1 に落ち着く。ratio が until に届いたところでふくらみきる。 */
export function pop(ratio: number, from: number, until: number) {
  return lerp(from, 1, easeOutBack(Math.min(1, ratio / until)));
}
