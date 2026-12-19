import { beatMs, type Song } from "#/score/chart";

// 演奏を 1 冊の楽譜として並べるための計算。時刻を、何ページ目の何段目のどこか、に直す。
// 1 段に入る小節の数と、1 ページの段の数は決まっているので、横の幅はどの曲でもいつも同じ拍の長さになる。

/** 楽譜の割り方。1 段に barsPerRow 小節、1 ページに rows 段。 */
export type SheetLayout = { barsPerRow: number; rows: number };

/** 楽譜の上の場所。page と row は 0 から数える。along は段の左端から右端までの 0 から 1。 */
export type SheetPlace = { page: number; row: number; along: number };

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
