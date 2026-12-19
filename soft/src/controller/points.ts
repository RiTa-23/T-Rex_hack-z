import { cheerPowers, type CheerPower, type CheerState } from "#/cheer/gauge";
import { CHEER_POWER, PARTS, POINTS, type Part, type PartId } from "#/config";
import { isMissed, type Judge } from "#/controller/judge";
import type { IReadonlyTimeline } from "#/timeline/timeline";

// 点数とコンボ。どちらも判定の記録 (judges) から毎回数え直し、別には覚えない。
// 譜面のほうを score と呼んでいるので、点数は points と呼ぶ。

type JudgesState = { readonly now: number; readonly judges: IReadonlyTimeline<Judge> };

/** 1 パートぶんの集計。 */
export type PartTally = {
  points: number;
  /** いま続いているコンボの数。 */
  combo: number;
  /** コンボがいまの数になった時刻。コンボが続いていなければ undefined。 */
  comboAt: number | undefined;
};

// now の時点までの、パート 1 つの点数とコンボ。
// コンボはパートごとに数える。Perfect と Good で続き、Miss と Pass で途切れる。
// 空打ちは判定に残らないので、コンボには響かない。
// powers を渡すと、そのあいだに叩いたぶんの点数を CHEER_POWER.rate 倍にする。
export function tallyPart(
  { now, judges }: JudgesState,
  part: PartId,
  powers: CheerPower[] = [],
): PartTally {
  const tally: PartTally = { points: 0, combo: 0, comboAt: undefined };
  for (const { time, value } of judges.entries) {
    if (time > now) break;
    if (value.part !== part) continue;
    if (isMissed(value.grade)) {
      tally.combo = 0;
      tally.comboAt = undefined;
      continue;
    }
    tally.combo += 1;
    tally.comboAt = time;
    const powered = powers.some(({ from, until }) => from <= time && time < until);
    tally.points +=
      perfectPoints(tally.combo) * POINTS.rate[value.grade] * (powered ? CHEER_POWER.rate : 1);
  }
  return tally;
}

/** now の時点までの、チーム全体の点数。おうえんパワーが出ているあいだに叩いたぶんは倍になる。 */
export function teamPoints(state: JudgesState & CheerState): number {
  const powers = cheerPowers(state);
  return PARTS.reduce((sum, part) => sum + tallyPart(state, part.id, powers).points, 0);
}

// いちばん上手く叩けたパート。同点なら全部返し、誰も点を取っていなければ空。
// ノーツの数がパートごとに違うので、点数そのものではなく、満点に対する割合で比べる。
// おうえんパワーのぶんは入れない。出ているあいだに叩くノーツの数がパートごとに違い、上手さと関係なく差がつく。
export function bestParts(
  state: JudgesState & { readonly score: IReadonlyTimeline<PartId> },
): Part[] {
  const ratios = PARTS.map((part) => {
    const notes = state.score.entries.filter((note) => note.value === part.id).length;
    return notes === 0 ? 0 : tallyPart(state, part.id).points / maxPoints(notes);
  });
  const best = Math.max(...ratios);
  return best > 0 ? PARTS.filter((_, index) => ratios[index] === best) : [];
}

/** ノーツが notes 個のパートの満点。全部 Perfect で、コンボが一度も途切れなかったときの点数。 */
export function maxPoints(notes: number): number {
  let points = 0;
  for (let combo = 1; combo <= notes; combo++) points += perfectPoints(combo);
  return points;
}

// この 1 打でコンボが combo になったときの、Perfect の点数。
function perfectPoints(combo: number): number {
  const { every, add, max } = POINTS.comboBonus;
  return POINTS.base + Math.min(max, Math.floor(combo / every) * add);
}
