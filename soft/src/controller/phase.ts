import type { IReadonlyTimeline, ITimelineEntry } from "#/timeline/timeline";

/** ゲームの段階。いつから始まったかを Timeline に記録する。 */
// countdown は全パートの準備がそろってから始まるまでの合図、playing は演奏中。
export type Phase = "countdown" | "playing";

/** 何も記録されていないとき (全パートの準備がそろって始まるのを待っているとき) の段階。 */
export type PhaseOrWaiting = Phase | "waiting";

// now の時点でいちばん新しい段階の記録。まだ何も始まっていなければ undefined。
// 記録の time ちょうどの時刻は、その段階に入ったものとして扱う。
export function currentPhase(
  phases: IReadonlyTimeline<Phase>,
  now: number,
): ITimelineEntry<Phase> | undefined {
  const { entries } = phases;
  for (let index = entries.length - 1; index >= 0; index--) {
    if (entries[index].time <= now) return entries[index];
  }
  return undefined;
}

/** now の時点の段階。 */
export function phaseAt(phases: IReadonlyTimeline<Phase>, now: number): PhaseOrWaiting {
  return currentPhase(phases, now)?.value ?? "waiting";
}
