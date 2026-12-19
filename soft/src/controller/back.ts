import { RESULT } from "#/config";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

export type ResultActions = { replay: () => void; back: () => void };

/**
 * now の時点で、リザルトから次の操作を選べるか。スコア表示から RESULT.actions.waitMs だけ待つ。
 * リザルトが出た直後の打鍵で、再プレイや曲選択に進んでしまうのを防ぐ。
 */
export function canChooseResultAction(phases: IReadonlyTimeline<Phase>, now: number): boolean {
  const result = latestPhaseOf(phases, "result", now);
  return result !== undefined && now - result.time >= RESULT.actions.waitMs;
}
