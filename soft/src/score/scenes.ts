import { BACKGROUND, PARTS, type PartId } from "#/config";
import { STEPS_PER_BAR, type Song } from "#/score/chart";

// 背景の波を、曲のどこで替えて、どんな波を出すかを決める。
//
// 曲をいくつかの「場面」に分けて、場面ごとに波を 1 つ決める。
// 場面の境目は譜面から決める。波は、曲の音を測った Song.tone.wave のうち、その場面のところから作る。

/**
 * 絵を替えずに出しておく、ひと続きの小節。fromBar は始まりの小節 (0 から数える)。
 * wave は 8 分音符ごとの音の大きさで、曲のいちばん大きいところを 1 とした 0 から 1。音を測っていない曲は空。
 * loud は wave の平均。fine は wave がどれだけ細かく上下するかで、8 分音符ごとに上下が入れ替わると 1、ずっと平らなら 0。
 * rise は loud を、曲の中でいちばん loud が大きい場面を 1 として直したもの。
 * seed は wave から作った 0 以上の整数。同じ wave ならいつも同じ値で、少しでも違えばばらばらの値になる。
 */
export type Scene = {
  fromBar: number;
  wave: number[];
  loud: number;
  rise: number;
  fine: number;
  seed: number;
};

export type Backdrop = { scenes: Scene[] };

/** 1 小節ぶんの叩き方。パートごとに、8 分音符の位置で叩くかどうか。 */
type Bar = Record<PartId, boolean[]>;

export function backdropOf(song: Song): Backdrop {
  const { bars, heads } = readBars(song);
  const cuts = [0, ...findCuts(bars, heads), bars.length];
  const marks = song.tone?.wave ?? "";
  const parts = cuts.slice(0, -1).map((fromBar, index) => {
    const part = marks.slice(fromBar * STEPS_PER_BAR, cuts[index + 1] * STEPS_PER_BAR);
    const wave = part.split("").map((mark) => parseInt(mark, 36) / 35);
    return { fromBar, wave, loud: mean(wave), fine: fineness(wave), seed: hash(part) };
  });
  const loudest = Math.max(...parts.map(({ loud }) => loud), Number.EPSILON);
  return { scenes: parts.map((part) => ({ ...part, rise: part.loud / loudest })) };
}

/** bar 小節目 (小数でよい) が、何番目の場面か。最初の小節より前は、最初の場面。 */
export function sceneAt({ scenes }: Backdrop, bar: number): number {
  return Math.max(0, scenes.filter(({ fromBar }) => fromBar <= bar).length - 1);
}

// 曲の小節を 1 本に並べる。heads は、Section の頭の小節。
function readBars(song: Song): { bars: Bar[]; heads: number[] } {
  const bars: Bar[] = [];
  const heads: number[] = [];
  for (const section of song.sections) {
    heads.push(bars.length);
    for (let index = 0; index < section.bars.taiko.length; index++) {
      bars.push(
        Object.fromEntries(
          PARTS.map(({ id }) => {
            const line = (section.bars[id][index] ?? "").replaceAll(" ", "");
            return [id, Array.from({ length: STEPS_PER_BAR }, (_, step) => line[step] === "x")];
          }),
        ) as Bar,
      );
    }
  }
  return { bars, heads };
}

// 場面の境目の小節。場面の数は曲の長さで決め、場所は叩き方の変わり目で決める。
// 境目は、等分したときの場所から場面の長さの半分までしか動かさず、どの場面も等分の半分より短くしない。
function findCuts(bars: Bar[], heads: number[]): number[] {
  const { barsPerScene, sectionBonus, phraseBars, phraseBonus, driftPenalty } = BACKGROUND.scene;
  const count = Math.max(1, Math.round(bars.length / barsPerScene));
  const length = bars.length / count;
  const reach = length / 2;
  const shortest = Math.max(1, Math.ceil(length / 2));
  const changes = bars.map((_, bar) => (bar === 0 ? 0 : changeAt(bars, bar)));
  const strongest = Math.max(...changes, Number.EPSILON);

  const score = (bar: number, ideal: number) => {
    const head = Math.max(0, ...heads.filter((start) => start <= bar));
    // Section の頭と、そこから phraseBars 小節ごとの頭は、切りがよいので選びやすくする。
    const tidy = bar === head ? sectionBonus : (bar - head) % phraseBars === 0 ? phraseBonus : 0;
    return changes[bar] / strongest + tidy - (driftPenalty * Math.abs(bar - ideal)) / reach;
  };

  // 境目を前から 1 つずつ決める。paths は、いま決めた境目が bar のときの、いちばん点の高い並べ方。
  type Path = { total: number; cuts: number[] };
  let paths = new Map<number, Path>([[0, { total: 0, cuts: [] }]]);
  for (let index = 1; index < count; index++) {
    const ideal = index * length;
    const next = new Map<number, Path>();
    for (let bar = Math.ceil(ideal - reach); bar <= Math.floor(ideal + reach); bar++) {
      if (bar < 1 || bars.length - bar < shortest) continue;
      let best: Path | undefined;
      for (const [previous, path] of paths) {
        if (bar - previous >= shortest && (!best || path.total > best.total)) best = path;
      }
      if (best) next.set(bar, { total: best.total + score(bar, ideal), cuts: [...best.cuts, bar] });
    }
    paths = next;
  }
  const best = [...paths.values()].reduce<Path | undefined>(
    (top, path) => (!top || path.total > top.total ? path : top),
    undefined,
  );
  // 短すぎて決まりを満たす並べ方がない曲は、等分する。
  return (
    best?.cuts ?? Array.from({ length: count - 1 }, (_, index) => Math.round((index + 1) * length))
  );
}

// bar 小節目の頭で、叩き方がどれだけ変わるか。前の数小節と後の数小節の、叩く位置のかたよりをくらべる。0 から 1。
function changeAt(bars: Bar[], bar: number): number {
  const { compareBars } = BACKGROUND.scene;
  const before = profile(bars.slice(Math.max(0, bar - compareBars), bar));
  const after = profile(bars.slice(bar, bar + compareBars));
  const total = before.reduce((sum, value, index) => sum + Math.abs(value - after[index]), 0);
  return total / before.length;
}

// 小節の並びの中で、パートと 8 分音符の位置ごとに、叩く割合。
function profile(bars: Bar[]): number[] {
  return PARTS.flatMap(({ id }) =>
    Array.from(
      { length: STEPS_PER_BAR },
      (_, step) => bars.filter((bar) => bar[id][step]).length / Math.max(1, bars.length),
    ),
  );
}

// 上がり下がりが入れ替わる回数を、入れ替われる回数で割る。同じ大きさが続くところは、上下に数えない。
function fineness(wave: number[]): number {
  const moves = wave.slice(1).map((level, index) => level - wave[index]);
  const slopes = moves.filter((move) => move !== 0);
  const turns = slopes.slice(1).filter((slope, index) => slope * slopes[index] < 0).length;
  return turns / Math.max(1, wave.length - 2);
}

// FNV-1a の 32 ビット。
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
  }
  return value >>> 0;
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}
