import { CHEER, CHEER_POWER, ULTRASONIC } from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";

/**
 * 1 回振ったときのようす。matched は曲のテンポに合っているか、powered はおうえんパワーが出ているか。
 * onBeat は、超音波で遅れを測れたスマホで、拍の頭にも合っているか。
 */
export type SwingMoment = {
  phase: PhaseOrWaiting | undefined;
  matched: boolean;
  powered: boolean;
  onBeat?: boolean;
};

/**
 * 1 回振ったときに増える、おうえんポイント。演奏中だけ増える。
 * テンポに合っていれば多く、拍の頭にも合っていればさらに足し、おうえんパワーが出ているあいだは倍になる。
 */
export function swingPoints({ phase, matched, powered, onBeat = false }: SwingMoment): number {
  if (phase !== "playing") return 0;
  const { swing, rhythm } = CHEER.points;
  const base = matched ? rhythm + (onBeat ? ULTRASONIC.onBeat.bonus : 0) : swing;
  return base * (powered ? CHEER_POWER.rate : 1);
}

/** この段階が届いたら、おうえんポイントを 0 に戻す。次の曲を待っているときと、始まったとき。 */
export function resetsPoints(phase: PhaseOrWaiting | undefined): boolean {
  return phase === "waiting" || phase === "countdown";
}
