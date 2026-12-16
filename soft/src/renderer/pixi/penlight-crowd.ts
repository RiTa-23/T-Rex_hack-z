import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, PENLIGHT } from "#/config";
import type { IReadonlyTimeline } from "#/timeline/timeline";

const { areas, fullSizeUntil, minScale, popMs } = PENLIGHT;
const totalWidth = areas.x.reduce((sum, [from, to]) => sum + to - from, 0);

/** 参加した順で index 番目の人のペンライトを立てる場所。持ち手の下端の座標。 */
// ほかの人が増えても場所が変わらないよう、番号だけで決める。
// 横は黄金比の小数ぶんずつ進める。次の人がいつも広く空いたところに入るので、何人で止めても左右に散らばる。
export function penlightSpot(index: number) {
  const [top, bottom] = areas.y;
  return {
    x: xInAreas(((0.5 + index * 0.6180339887498949) % 1) * totalWidth),
    y: top + ((0.5 + index * 0.41421356237309515) % 1) * (bottom - top),
  };
}

/** 参加している人が audience 人のときの大きさ。多いほど小さくして、重なりすぎないようにする。 */
export function penlightScale(audience: number): number {
  return Math.max(minScale, Math.min(1, Math.sqrt(fullSizeUntil / Math.max(1, audience))));
}

/** 参加した順で index 番目の人のペンライトの出具合。0 なら出ていない、1 なら出きっている。 */
export function penlightPresence(
  cheers: IReadonlyTimeline<CheerTally>,
  index: number,
  now: number,
): number {
  const latest = cheers.entries.at(-1);
  if (!latest) return 0;
  const elapsed = now - latest.time;
  const isLit = (tally?: CheerTally) => tally?.lights[index] === "1";
  const before = isLit(cheers.entries.at(-2)?.value) ? 1 : 0;
  const after = isLit(latest.value) ? 1 : 0;
  const progress = Math.min(1, Math.max(0, elapsed / popMs));
  const presence = before + (after - before) * progress;
  // 振っている人がいるあいだは集計が届き続ける。途絶えたら通信が切れているので、消す。
  const lost = Math.min(1, Math.max(0, (elapsed - CHEER_GAUGE.holdMs) / popMs));
  return presence * (1 - lost);
}

// 区間をつないだ 1 本の上の位置を、画面の x に直す。
function xInAreas(offset: number): number {
  let rest = offset;
  for (const [from, to] of areas.x) {
    if (rest < to - from) return from + rest;
    rest -= to - from;
  }
  return areas.x[areas.x.length - 1][1];
}
