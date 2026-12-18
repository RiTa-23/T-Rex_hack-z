import { CHEER, CHEER_POWER } from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";

/** 1 回振ったときのようす。matched は曲のテンポに合っているか、powered はおうえんパワーが出ているか。 */
export type SwingMoment = { phase: PhaseOrWaiting | undefined; matched: boolean; powered: boolean };

/**
 * 1 回振ったときに増える、おうえんポイント。演奏中だけ増える。
 * テンポに合っていれば多く、おうえんパワーが出ているあいだはさらに倍になる。
 */
export function swingPoints({ phase, matched, powered }: SwingMoment): number {
  if (phase !== "playing") return 0;
  const { swing, rhythm } = CHEER.points;
  return (matched ? rhythm : swing) * (powered ? CHEER_POWER.rate : 1);
}

/** この段階が届いたら、おうえんポイントを 0 に戻す。次の曲を待っているときと、始まったとき。 */
export function resetsPoints(phase: PhaseOrWaiting | undefined): boolean {
  return phase === "waiting" || phase === "countdown";
}
