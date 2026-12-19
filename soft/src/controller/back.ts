import { RESULT } from "#/config";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

/**
 * now の時点で、曲を選ぶ画面へ戻れるか。リザルトが出てから RESULT.back.waitMs が過ぎていれば戻れる。
 * リザルトが出た直後は、叩き続けている勢いで戻ってしまわないよう、まだ戻れない。
 */
export function canGoBack(phases: IReadonlyTimeline<Phase>, now: number): boolean {
  const result = latestPhaseOf(phases, "result", now);
  return result !== undefined && now - result.time >= RESULT.back.waitMs;
}
