import { MUSIC } from "#/config";
import type { Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

/** 曲の流し方。delayMs は今から鳴らすまで、offsetMs は曲のどこから、lengthMs は小さくし始めるまでの長さ。 */
export type MusicPlan = { delayMs: number; offsetMs: number; lengthMs: number };

/**
 * 曲をどう流すかを、段階の記録から決める。まだ予約するには早いときと、もう流し終えているときは undefined。
 *
 * 曲の頭が、演奏が始まる時刻に聞こえるようにする。鳴らしてから聞こえるまでの latencyMs だけ早く流す。
 * 「おしまい!」が出るときにちょうど消えるよう、その手前から小さくしていく。
 * タブが裏に回っていたなどで始まりに間に合わなかったときは、過ぎたぶんを飛ばして途中から流す。
 */
export function planMusic(
  phases: IReadonlyTimeline<Phase>,
  now: number,
  latencyMs: number,
): MusicPlan | undefined {
  const timeOf = (value: Phase) => phases.entries.find((entry) => entry.value === value)?.time;
  const playing = timeOf("playing");
  const finished = timeOf("finished");
  if (playing === undefined || finished === undefined) return undefined;

  const startAt = playing - latencyMs - MUSIC.advanceMs;
  const fadeAt = finished - latencyMs - MUSIC.fadeOutMs;
  if (now < startAt - MUSIC.scheduleAheadMs || now >= fadeAt) return undefined;

  const from = Math.max(startAt, now);
  return { delayMs: from - now, offsetMs: from - startAt, lengthMs: fadeAt - from };
}
