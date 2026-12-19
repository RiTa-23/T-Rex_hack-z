import { paletteOf, type Item } from "#/score/items/draw";
import { FOREST } from "#/score/items/forest";
import { HARVEST } from "#/score/items/harvest";
import { NIGHT } from "#/score/items/night";
import { SEA } from "#/score/items/sea";
import { SNOW } from "#/score/items/snow";
import { SWEETS } from "#/score/items/sweets";

/** 背景に置くアイテムのすべて。色相の輪に沿って並んでいる。 */
export const ITEMS: Item[] = [...HARVEST, ...FOREST, ...SEA, ...SNOW, ...NIGHT, ...SWEETS];

/** アイテムの絵の、ふちを含めた 1 辺の長さ。絵そのものは 100。 */
export const PICTURE_SIZE = 112;

/** 絵の中の足もとの高さ。上の端が 0、下の端が 1。 */
export const PICTURE_FOOT = (96 + (PICTURE_SIZE - 100) / 2) / PICTURE_SIZE;

// アイテムを、色相 hue の場面の色で塗った SVG にする。pixels は、ラスタライズするときの 1 辺のピクセル数。
// 白いアイテムが紙に埋もれないよう、まわりにうすい色のふちを付ける。
export function pictureOf(item: Item, hue: number, pixels: number): string {
  const palette = paletteOf(hue);
  const margin = (PICTURE_SIZE - 100) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="${-margin} ${-margin} ${PICTURE_SIZE} ${PICTURE_SIZE}">` +
    `<filter id="edge" filterUnits="userSpaceOnUse" x="${-margin}" y="${-margin}" width="${PICTURE_SIZE}" height="${PICTURE_SIZE}">` +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="1.6"/>` +
    `<feComponentTransfer result="grown"><feFuncA type="linear" slope="8" intercept="-0.4"/></feComponentTransfer>` +
    `<feFlood flood-color="${palette.edge}"/><feComposite in2="grown" operator="in"/>` +
    `<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `<g filter="url(#edge)">${item.draw(palette)}</g></svg>`
  );
}
