import type { CharacterId } from "#/assets/characters";

// プレイ画面の見た目を決める設定。数値や色を変えたいときは、まずここを見る。

/** 絵本ふうの配色。紙の生成り色と、キャラ SVG の線と同じこげ茶。 */
export const COLORS = {
  paper: 0xfbf3df,
  ink: 0x3b2a2a,
} as const;

export type PartConfig = { character: CharacterId; color: number };

/** 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。 */
export const PARTS: readonly PartConfig[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

/**
 * SVG をテクスチャにするときの大きさ。
 * SVG は viewBox だけで寸法を持たないので、それぞれの viewBox と同じ値を書く。
 */
export const TEXTURES = {
  background: { width: 1600, height: 900 },
  character: { width: 240, height: 240 },
  /** 拡大してもぼやけないよう、何倍の解像度でラスタライズするか。 */
  resolution: 2,
} as const;

/** パートの並べ方。レーン幅を 1 としたときの比率で決める。 */
export const LAYOUT = {
  /** レーン同士のすき間。 */
  gap: 0.45,
  /** 左右の余白。 */
  side: 0.8,
  /** レーン幅の上限 (px)。 */
  maxUnit: 150,
} as const;
