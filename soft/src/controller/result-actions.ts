import { RESULT } from "#/config";
import { currentPhase, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

/**
 * リザルトが出た直後は、演奏の勢いで操作してしまわないように入力を待つ。
 */
export function canChooseResultAction(phases: IReadonlyTimeline<Phase>, now: number): boolean {
  const phase = currentPhase(phases, now);
  return phase?.value === "result" && now - phase.time >= RESULT.actions.waitMs;
}
