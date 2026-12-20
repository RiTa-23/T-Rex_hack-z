import { PARTS, RESULT, type PartId } from "#/config";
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

type BackState = { hits: IReadonlyTimeline<PartId>; phases: IReadonlyTimeline<Phase> };

/**
 * now の時点で、曲を選ぶ画面へ戻るために叩いたパートと、それぞれの最初の時刻。
 * 数えるのは、戻れるようになってからの打鍵だけ。それより前に叩いたぶんは数えない。
 */
export function backTimes({ hits, phases }: BackState, now: number): Map<PartId, number> {
  const times = new Map<PartId, number>();
  const result = latestPhaseOf(phases, "result", now);
  if (!result) return times;
  for (const hit of hits.between(result.time + RESULT.back.waitMs, Infinity)) {
    if (hit.time > now) break;
    if (!times.has(hit.value)) times.set(hit.value, hit.time);
  }
  return times;
}

/** now の時点で、全パートが戻るために叩いたか。 */
export function isAllBack(state: BackState, now: number): boolean {
  return backTimes(state, now).size === PARTS.length;
}
