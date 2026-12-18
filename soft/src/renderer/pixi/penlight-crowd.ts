import { readPart, type CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, PENLIGHT } from "#/config";
import { spreadX } from "#/renderer/pixi/spread";
import type { IReadonlyTimeline } from "#/timeline/timeline";

const { areas, fullSizeUntil, minScale, popMs } = PENLIGHT;

/** 席番号 seat の人のペンライトを立てる場所。持ち手の下端の座標。 */
// ほかの人が増えたり抜けたりしても場所が変わらないよう、席番号だけで決める。
export function penlightSpot(seat: number) {
  const [top, bottom] = areas.y;
  return {
    x: spreadX(areas.x, seat),
    y: top + ((0.5 + seat * 0.41421356237309515) % 1) * (bottom - top),
  };
}

/**
 * 参加している人が audience 人のときの大きさ。多いほど小さくして、重なりすぎないようにする。
 * 席番号ではなく人数で決めるので、後ろの席だけ埋まっていても大きさは変わらない。
 */
export function penlightScale(audience: number): number {
  return Math.max(minScale, Math.min(1, Math.sqrt(fullSizeUntil / Math.max(1, audience))));
}

/**
 * 席番号 seat の人のペンライトの出具合。0 なら出ていない、1 なら出きっている。
 * 空いている席は光っていないものとして扱うので、抜けた人のペンライトは少しずつ消える。
 */
export function penlightPresence(
  cheers: IReadonlyTimeline<CheerTally>,
  seat: number,
  now: number,
): number {
  const latest = cheers.entries.at(-1);
  if (!latest) return 0;
  const elapsed = now - latest.time;
  const isLit = (tally?: CheerTally) => tally?.lights[seat] === "1";
  const before = isLit(cheers.entries.at(-2)?.value) ? 1 : 0;
  const after = isLit(latest.value) ? 1 : 0;
  const progress = Math.min(1, Math.max(0, elapsed / popMs));
  const presence = before + (after - before) * progress;
  // 振っている人がいるあいだは集計が届き続ける。途絶えたら通信が切れているので、消す。
  const lost = Math.min(1, Math.max(0, (elapsed - CHEER_GAUGE.holdMs) / popMs));
  return presence * (1 - lost);
}

/**
 * 席番号 seat の人のペンライトの色。PARTS の番号で返す。スマホに出ている色と同じになる。
 * 抜けて消えている途中の人の席は、最新の集計では空いているので、直前の集計に残る本人の色を使う。
 */
export function penlightPart(cheers: IReadonlyTimeline<CheerTally>, seat: number): number {
  const partIn = (back: number) => readPart(cheers.entries.at(back)?.value.parts[seat]);
  return partIn(-1) ?? partIn(-2) ?? 0;
}
