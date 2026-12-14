import { PARTS, type PartId } from "#/config";
import { currentPhase, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

type ReadyState = { hits: IReadonlyTimeline<PartId>; phases: IReadonlyTimeline<Phase> };

// now の時点で準備ができているパートと、それぞれが準備できた時刻 (その段階で最初に叩かれた時刻)。
// 叩かれたことがあるパートを準備ができたとみなす。数えるのは、いまの段階に入ってからの打鍵だけ。
// 何も始まっていなければ、ページを開いてからの打鍵をすべて数える。now ちょうどの打鍵も数える。
export function readyTimes({ hits, phases }: ReadyState, now: number): Map<PartId, number> {
  const since = currentPhase(phases, now)?.time ?? -Infinity;
  const times = new Map<PartId, number>();
  for (const hit of hits.between(since, Infinity)) {
    if (hit.time > now) break;
    if (!times.has(hit.value)) times.set(hit.value, hit.time);
  }
  return times;
}

/** now の時点で、全パートの準備ができているか。 */
export function isAllReady(state: ReadyState, now: number): boolean {
  return readyTimes(state, now).size === PARTS.length;
}
