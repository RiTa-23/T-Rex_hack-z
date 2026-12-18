import type { CheerBoard, CheerRank } from "#/cheer/protocol";

/** ランキングに並べる 1 人。id は接続ごとに違う印、joinedAt は参加した時刻。 */
export type CheerEntrant = CheerRank & { id: string; joinedAt: number };

/**
 * おうえんポイントの多い順に並べる。同じポイントなら、先に参加した人を上にする。
 * まだポイントのない人は並べない。始まる前から、参加しただけの人が順位に並ばないようにするため。
 */
export function rankCheers(entrants: Iterable<CheerEntrant>): CheerEntrant[] {
  return Array.from(entrants)
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.joinedAt - b.joinedAt);
}

/** 並べたランキングの上位 count 人を、送る形にする。 */
export function topRanks(ranked: readonly CheerEntrant[], count: number): CheerRank[] {
  return ranked.slice(0, count).map(({ name, points }) => ({ name, points }));
}

/** id の人に送るランキング。audience は参加している人数。 */
export function boardFor(
  ranked: readonly CheerEntrant[],
  id: string,
  audience: number,
  count: number,
): CheerBoard {
  const index = ranked.findIndex((entrant) => entrant.id === id);
  return { top: topRanks(ranked, count), place: index < 0 ? null : index + 1, of: audience };
}
