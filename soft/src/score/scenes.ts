import { BACKGROUND, PARTS, type PartId } from "#/config";
import { STEPS_PER_BAR, type Song, type Tone } from "#/score/chart";

// 背景の絵を、曲のどこで替えて、どの絵を出すかを決める。
//
// 曲ごとに「舞台」を 1 つ決め、曲をいくつかの「場面」に分けて、場面ごとに絵の「調子」を決める。
// 絵は舞台 8 通り × 調子 4 通りの 32 枚 (src/assets/backgrounds/scenes/)。1 曲で使うのは、同じ舞台の 4 枚まで。
//
// 場面の境目と、叩く数の多さは譜面から決める。音の大きさと、低い音・高い音の強さは、曲の音を測った Song.tone から取る。

/** 曲全体で決まる、絵の舞台。fast は山と風 (でなければ丘)、bright は昼 (でなければ夜)、sea は海 (でなければ陸)。 */
export type Stage = { fast: boolean; bright: boolean; sea: boolean };

/** 場面ごとに決まる、絵の調子。loud は色が濃く、虹や花火が出る。dense は家や船が増える。 */
export type Mood = { loud: boolean; dense: boolean };

/** 絵を替えずに出しておく、ひと続きの小節。fromBar は始まりの小節 (0 から数える)。 */
export type Scene = { fromBar: number; mood: Mood };

export type Backdrop = { stage: Stage; scenes: Scene[] };

/** 1 小節ぶんの叩き方。パートごとに、8 分音符の位置で叩くかどうか。 */
type Bar = Record<PartId, boolean[]>;

export function backdropOf(song: Song): Backdrop {
  const { bars, heads } = readBars(song);
  const cuts = [0, ...findCuts(bars, heads), bars.length];
  const notes = notesPerBar(bars);
  const levels = song.tone ? song.tone.loudness.split("").map(Number) : [];
  const scenes = cuts.slice(0, -1).map((fromBar, index) => {
    const toBar = cuts[index + 1];
    // 曲全体の平均とくらべて、叩く数が多い場面を dense、音が大きい場面を loud にする。
    return {
      fromBar,
      mood: {
        dense: mean(notes.slice(fromBar, toBar)) >= mean(notes),
        loud: levels.length > 0 && mean(levels.slice(fromBar, toBar)) >= mean(levels),
      },
    };
  });
  return { stage: stageOf(song.bpm, song.tone), scenes };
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

// 小節ごとの、全パートを合わせたノーツの数。
function notesPerBar(bars: Bar[]): number[] {
  return bars.map((bar) => PARTS.reduce((sum, { id }) => sum + bar[id].filter(Boolean).length, 0));
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

// 音を測っていない曲は、昼の陸にする。
function stageOf(bpm: number, tone: Tone | undefined): Stage {
  const { fastBpm, seaLow, brightHigh } = BACKGROUND.stage;
  return {
    fast: bpm >= fastBpm,
    sea: tone !== undefined && tone.low >= seaLow,
    bright: tone === undefined || tone.high >= brightHigh,
  };
}
