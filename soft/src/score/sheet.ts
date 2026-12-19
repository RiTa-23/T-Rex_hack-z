import { PARTS } from "#/config";
import { beatMs, toSteps, STEPS_PER_BAR, type Song } from "#/score/chart";

// 演奏を 1 冊の楽譜として並べるための計算。時刻を、何ページ目の何段目のどこか、に直す。
// 1 段に入る小節の数と、1 ページの段の数は決まっているので、横の幅はどの曲でもいつも同じ拍の長さになる。

/** 楽譜の割り方。1 段に barsPerRow 小節、1 ページに rows 段。 */
export type SheetLayout = { barsPerRow: number; rows: number };

/** 楽譜の上の場所。page と row は 0 から数える。along は段の左端から右端までの 0 から 1。 */
export type SheetPlace = { page: number; row: number; along: number };

/** 曲の雰囲気。その段の叩く数が、曲の中で少ないか多いか。 */
export type Mood = "calm" | "normal" | "lively";

/** 1 小節のミリ秒。 */
function barMs(song: Song): number {
  return beatMs(song) * 4;
}

// 演奏を始めてから sinceMs ミリ秒のところが、何小節目か。小数で、1.5 なら 2 小節目の真ん中。
// 最初の小節より前は負になる。
export function barAt(song: Song, sinceMs: number): number {
  return (sinceMs - song.firstBarMs) / barMs(song);
}

// 小節の位置 (小数) を、楽譜の上の場所に直す。最初の小節より前は、1 ページ目の左上に寄せる。
export function sheetPlace(bar: number, { barsPerRow, rows }: SheetLayout): SheetPlace {
  const position = Math.max(0, bar);
  const barsPerPage = barsPerRow * rows;
  const page = Math.floor(position / barsPerPage);
  const inPage = position - page * barsPerPage;
  const row = Math.floor(inPage / barsPerRow);
  return { page, row, along: (inPage - row * barsPerRow) / barsPerRow };
}

// page ページ目が始まる時刻。演奏を始めてからのミリ秒で、1 ページ目 (0) は演奏の頭から。
export function pageStartMs(song: Song, page: number, { barsPerRow, rows }: SheetLayout): number {
  return page === 0 ? 0 : song.firstBarMs + page * barsPerRow * rows * barMs(song);
}

// 段ごとの雰囲気。譜面を頭から barsPerRow 小節ずつに区切り、叩く数を曲全体の平均と比べる。
// 平均の calm 倍より少なければ calm、lively 倍より多ければ lively、そのあいだは normal。
export function rowMoods(
  song: Song,
  barsPerRow: number,
  threshold: { calm: number; lively: number },
): Mood[] {
  const hits = hitsPerBar(song);
  const mean = hits.reduce((sum, count) => sum + count, 0) / hits.length;
  const moods: Mood[] = [];
  for (let from = 0; from < hits.length; from += barsPerRow) {
    const row = hits.slice(from, from + barsPerRow);
    const ratio = row.reduce((sum, count) => sum + count, 0) / row.length / mean;
    moods.push(ratio < threshold.calm ? "calm" : ratio > threshold.lively ? "lively" : "normal");
  }
  return moods;
}

// 小節ごとの、全パートを合わせた叩く数。
function hitsPerBar(song: Song): number[] {
  const steps = PARTS.map(({ id }) => toSteps(song.sections.flatMap(({ bars }) => bars[id])));
  const count = Math.floor(steps[0].length / STEPS_PER_BAR);
  return Array.from({ length: count }, (_, bar) =>
    steps.reduce(
      (sum, line) =>
        sum +
        line
          .slice(bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR)
          .split("")
          .filter((mark) => mark === "x").length,
      0,
    ),
  );
}
