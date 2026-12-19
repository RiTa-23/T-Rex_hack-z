import { latestPhaseOf, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

/** 演奏の進み具合。startAt は演奏が始まった時刻、sinceMs はそこからのミリ秒、lengthMs は「おしまい!」が出るまでの長さ。 */
export type PlayProgress = { startAt: number; sinceMs: number; lengthMs: number };

// now の時点の演奏の進み具合。演奏がまだ始まっていなければ undefined。
// 演奏が終わったあとも sinceMs は進みつづける。
export function playProgress(
  phases: IReadonlyTimeline<Phase>,
  now: number,
): PlayProgress | undefined {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return undefined;
  // 終わる時刻は、ゲームが始まったときにもう記録されている。
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  return {
    startAt: playing.time,
    sinceMs: now - playing.time,
    lengthMs: finished ? finished.time - playing.time : Infinity,
  };
}

// 演奏のうち from の割合のところから出す絵が、演奏が始まって何ミリ秒で出はじめるか。
// 終わる時刻が分からないときは、頭から出す絵のほかは出ない (Infinity)。
export function pictureStartMs(progress: PlayProgress, from: number): number {
  return from === 0 ? 0 : from * progress.lengthMs;
}

// 演奏のうち from の割合のところから出す絵の、いまの濃さ (0 から 1)。
// そこから fadeMs かけて、だんだん濃くなる。演奏がまだ始まっていなければ 0。
export function pictureAlpha(
  progress: PlayProgress | undefined,
  from: number,
  fadeMs: number,
): number {
  if (!progress) return 0;
  const since = progress.sinceMs - pictureStartMs(progress, from);
  return Math.min(1, Math.max(0, since / fadeMs));
}

// いま出ている絵の番号。froms は絵ごとの from で、小さい順に並んでいること。
// 出はじめた絵のうち、いちばん新しいものを返す。まだどれも出ていなければ -1。
export function pictureIndex(progress: PlayProgress, froms: readonly number[]): number {
  const started = froms.filter((from) => pictureStartMs(progress, from) <= progress.sinceMs);
  return started.length - 1;
}
