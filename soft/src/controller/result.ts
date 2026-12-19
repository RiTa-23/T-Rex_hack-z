import { PARTS, type Part, type PartId } from "#/config";
import { cheerPowers } from "#/cheer/gauge";
import { isMissed } from "#/controller/judge";
import { bestParts, tallyPart, teamPoints } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";

export function hitPercentage(hits: number, totalNotes: number): number {
  if (totalNotes === 0) {
    return 0;
  }
  return (hits / totalNotes) * 100;
}

export function teamHitPercentage(state: ReadonlyPlayState): number {
  let hits = 0;
  for (const { value } of state.judges.entries) {
    if (value.grade === "perfect" || value.grade === "good") {
      hits += 1;
    }
  }

  const totalNotes = state.score.entries.length;
  return hitPercentage(hits, totalNotes);
}

// パート 1 つの、判定ごとの数。通り過ぎたノーツ (Pass) は Miss に数える。
export function countPartJudges(state: ReadonlyPlayState, part: PartId) {
  const counts = { perfect: 0, good: 0, miss: 0 };
  for (const { value } of state.judges.entries) {
    if (value.part === part) {
      counts[isMissed(value.grade) ? "miss" : value.grade] += 1;
    }
  }
  return counts;
}

export function generateResult(state: ReadonlyPlayState) {
  return {
    percentage: teamHitPercentage(state),
    points: teamPoints(state),
    best: bestParts(state),
    ranking: state.cheers.entries.at(-1)?.value.ranking ?? [],
    parts: PARTS.map((part) => generatePartResult(state, part)),
  };
}

function generatePartResult(state: ReadonlyPlayState, part: Part) {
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
    points: tallyPart(state, part.id, cheerPowers(state)).points,
    maxCombo,
    fc: complete && counts.miss === 0,
    ap: complete && counts.perfect === totalNotes,
    counts,
    percentage: hitPercentage(counts.perfect + counts.good, totalNotes),
  };
}

export type ResultSummary = ReturnType<typeof generateResult>;
