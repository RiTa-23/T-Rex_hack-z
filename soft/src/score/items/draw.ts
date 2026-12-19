import { brightnessOf, colorOf, pureColorOf } from "#/score/color";

// アイテムの絵を描く道具。絵は 100 × 100 の枠に SVG で描き、足もとを y = 96 のあたりに置く。
// 輪郭線は引かず、面だけで描く。角は、面と同じ色の太い線で丸める。

/**
 * アイテムを塗る色。場面の色相から作るので、どのアイテムも場面の波となじむ。
 * main は場面の色、warm と cool はその両どなりの色相、deep は濃い色、pale はうすい色、ink は目や口の色。
 * edge は、アイテムのまわりに付けるふちの色。
 * white から先は、場面によらない色。
 */
export type Palette = {
  main: string;
  warm: string;
  cool: string;
  deep: string;
  pale: string;
  ink: string;
  edge: string;
  white: string;
  yellow: string;
  green: string;
  red: string;
  orange: string;
  sky: string;
  wood: string;
};

export function paletteOf(hue: number): Palette {
  // 黄色や水色のように、もともと明るい色相は少し明るくする。暗くそろえると、黄色がくすむ。
  const lift = 0.5 * Math.max(0, brightnessOf(pureColorOf(hue)) - 0.5);
  return {
    main: colorOf(hue, 0.6, 0.68 + lift),
    warm: colorOf(hue - 35, 0.6, 0.72 + lift),
    cool: colorOf(hue + 35, 0.6, 0.72 + lift),
    deep: colorOf(hue, 0.45, 0.5 + lift),
    pale: colorOf(hue, 0.6, 0.87 + lift / 3),
    ink: colorOf(hue, 0.3, 0.34),
    edge: colorOf(hue, 0.5, 0.8),
    white: "#fffdf8",
    yellow: "#ffe08a",
    green: "#a9d39a",
    red: "#f4a79b",
    orange: "#f6c08f",
    sky: "#a9d6ea",
    wood: "#c9a986",
  };
}

/** 1 つのアイテム。hue は、このアイテムがいちばん出やすい場面の色相。 */
export type Item = { name: string; hue: number; draw: (c: Palette) => string };

/** from 度から to 度までの色相に、アイテムを順に等間隔で割り当てる。 */
export function biome(from: number, to: number, draws: Record<string, Item["draw"]>): Item[] {
  const entries = Object.entries(draws);
  return entries.map(([name, draw], index) => ({
    name,
    hue: (from + ((to - from) * (index + 0.5)) / entries.length + 360) % 360,
    draw,
  }));
}

export const dot = (cx: number, cy: number, r: number, fill: string) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;

export const oval = (cx: number, cy: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;

export const box = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

/** d の形を塗る。round を渡すと、その太さの線で角を丸める。 */
export const shape = (d: string, fill: string, round = 0) =>
  `<path d="${d}" fill="${fill}"${round ? ` stroke="${fill}" stroke-width="${round}" stroke-linejoin="round"` : ""}/>`;

/** d の線を、端の丸い線で引く。 */
export const line = (d: string, stroke: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** 点の目を 2 つ。 */
export const eyes = (c: Palette, left: number, right: number, y: number, r = 2) =>
  dot(left, y, r, c.ink) + dot(right, y, r, c.ink);

/** 輪。塗らずに、線だけで描く。 */
export const ring = (cx: number, cy: number, r: number, stroke: string, width: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;

/** 5 つの角の星。outer は角の先まで、inner はくぼみまでの半径。 */
export function star(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  fill: string,
  round = 0,
) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = (Math.PI * index) / 5 - Math.PI / 2;
    const radius = index % 2 === 0 ? outer : inner;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return shape(`M${points.join("L")}Z`, fill, round);
}

/** inner を、(cx, cy) を中心に degrees 度だけ回す。 */
export const turn = (degrees: number, cx: number, cy: number, inner: string) =>
  `<g transform="rotate(${degrees} ${cx} ${cy})">${inner}</g>`;

/** (cx, cy) のまわりの半径 radius の輪の上に、count 個を等間隔で描く。 */
export const around = (
  count: number,
  cx: number,
  cy: number,
  radius: number,
  draw: (x: number, y: number) => string,
) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (2 * Math.PI * index) / count;
    return draw(
      Number((cx + radius * Math.cos(angle)).toFixed(1)),
      Number((cy + radius * Math.sin(angle)).toFixed(1)),
    );
  }).join("");
