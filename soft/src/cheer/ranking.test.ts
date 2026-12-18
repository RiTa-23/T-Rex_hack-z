import { describe, expect, it } from "vite-plus/test";

import { boardFor, rankCheers, topRanks, type CheerEntrant } from "#/cheer/ranking";

const entrants: CheerEntrant[] = [
  { id: "a", name: "たろう", points: 10, joinedAt: 1 },
  { id: "b", name: "はなこ", points: 30, joinedAt: 2 },
  { id: "c", name: "じろう", points: 0, joinedAt: 3 },
  { id: "d", name: "ゆう", points: 10, joinedAt: 0 },
];

describe("rankCheers", () => {
  it("ポイントの多い順に並べ、同じなら先に参加した人を上にする", () => {
    expect(rankCheers(entrants).map(({ id }) => id)).toEqual(["b", "d", "a"]);
  });

  it("ポイントのない人は並べない", () => {
    expect(rankCheers([{ id: "c", name: "じろう", points: 0, joinedAt: 0 }])).toEqual([]);
  });
});

describe("topRanks", () => {
  it("上位だけを、名前とポイントにして返す", () => {
    expect(topRanks(rankCheers(entrants), 2)).toEqual([
      { name: "はなこ", points: 30 },
      { name: "ゆう", points: 10 },
    ]);
  });
});

describe("boardFor", () => {
  const ranked = rankCheers(entrants);

  it("その人の順位と、参加している人数を入れる", () => {
    expect(boardFor(ranked, "a", 4, 2)).toEqual({
      top: [
        { name: "はなこ", points: 30 },
        { name: "ゆう", points: 10 },
      ],
      place: 3,
      of: 4,
    });
  });

  it("まだポイントのない人は、順位を null にする", () => {
    expect(boardFor(ranked, "c", 4, 2).place).toBeNull();
  });
});
