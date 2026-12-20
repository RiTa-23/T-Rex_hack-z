import { SHEET_PRINT } from "#/config";
import { sceneAt, type Backdrop } from "#/score/scenes";

/** 印刷する楽譜の、ページごとの背景の場面 (何番目か)。そのページを演奏しおえたときの場面。bars は曲の小節の数。 */
export function pageScenes(backdrop: Backdrop, bars: number): number[] {
  const barsPerPage = SHEET_PRINT.staff.barsPerRow * SHEET_PRINT.staff.rows;
  return Array.from({ length: Math.max(1, Math.ceil(bars / barsPerPage)) }, (_, page) =>
    sceneAt(backdrop, Math.min((page + 1) * barsPerPage, bars) - 1),
  );
}
