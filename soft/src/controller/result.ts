import type { PartId } from "#/config";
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

export function countPartJudges(state: ReadonlyPlayState, part: PartId) {
  const counts = { perfect: 0, good: 0, miss: 0 };
  for (const { value } of state.judges.entries) {
    if (value.part === part) {
      counts[value.grade] += 1;
    }
  }
  return counts;
}
