import { PARTS, type Part, type PartId } from "#/config";
import { cheerPowers, type CheerPower } from "#/cheer/gauge";
import type { CheerRank } from "#/cheer/protocol";
import { isMissed } from "#/controller/judge";
import { bestParts, tallyPart } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";

export function hitPercentage(hits: number, totalNotes: number): number {
  if (totalNotes === 0) {
    return 0;
  }
  return (hits / totalNotes) * 100;
}

/** 集計に使う、演奏の記録。 */
type Played = Pick<ReadonlyPlayState, "now" | "judges" | "score">;

export function teamHitPercentage(state: Played): number {
  let hits = 0;
  for (const { value } of state.judges.entries) {
    if (value.grade === "perfect" || value.grade === "good") {
      hits += 1;
    }
  }

  const totalNotes = state.score.entries.length;
  return hitPercentage(hits, totalNotes);
}

export function countPartJudges(state: Played, part: PartId) {
  const counts = { perfect: 0, good: 0, miss: 0 };
  for (const { value } of state.judges.entries) {
    if (value.part === part) {
      counts[isMissed(value.grade) ? "miss" : value.grade] += 1;
    }
  }
  return counts;
}

export function generateResult(state: ReadonlyPlayState) {
  return summarize(state, cheerPowers(state), state.cheers.entries.at(-1)?.value.ranking ?? []);
}

// 演奏の記録を集計する。powers は出たおうえんパワー、ranking は会場の応援のランキング。
// 印刷する楽譜 (sheet-print) は、応援の記録を持たないので、こちらを直接使う。
export function summarize(state: Played, powers: CheerPower[], ranking: CheerRank[]) {
  const parts = PARTS.map((part) => generatePartResult(state, part, powers));
  return {
    percentage: teamHitPercentage(state),
    points: parts.reduce((sum, { points }) => sum + points, 0),
    best: bestParts(state),
    ranking,
    parts,
  };
}

function generatePartResult(state: Played, part: Part, powers: CheerPower[]) {
  const counts = countPartJudges(state, part.id);
  const totalNotes = state.score.entries.filter(({ value }) => value === part.id).length;
  let combo = 0;
  let maxCombo = 0;
  for (const { time, value } of state.judges.entries) {
    if (time > state.now) break;
    if (value.part !== part.id) continue;
    combo = isMissed(value.grade) ? 0 : combo + 1;
    maxCombo = Math.max(maxCombo, combo);
  }
  const complete = totalNotes > 0 && counts.perfect + counts.good + counts.miss === totalNotes;
  return {
    part,
    points: tallyPart(state, part.id, powers).points,
    maxCombo,
    fc: complete && counts.miss === 0,
    ap: complete && counts.perfect === totalNotes,
    counts,
    percentage: hitPercentage(counts.perfect + counts.good, totalNotes),
  };
}

export type ResultSummary = ReturnType<typeof summarize>;
