import type { CharacterId } from "#/assets/characters";

// プレイ画面の見た目を決める設定。数値や色を変えたいときは、まずここを見る。
// 座標と大きさはすべて、下の SCREEN (FullHD) の上での px。

/** 設計上の画面。実際の画面には、縦がぴったり収まるように拡大縮小し、横は中央に置く。 */
export const SCREEN = { width: 1920, height: 1080 } as const;

/** 絵本ふうの配色。紙の生成り色と、キャラ SVG の線と同じこげ茶。 */
export const COLORS = {
  paper: 0xfbf3df,
  ink: 0x3b2a2a,
} as const;

/** こげ茶の輪郭線の太さ。 */
export const OUTLINE_WIDTH = 4;

export type PartConfig = { character: CharacterId; color: number };

/** 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。 */
export const PARTS: readonly PartConfig[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

/** パート 1 つの幅 (= レーンの幅) と、隣のパートとのすき間。全体は画面の中央に寄せる。 */
export const PART = { width: 200, gap: 90 } as const;

/** 上から落ちてくる式の縦レーン。top から bottom まで伸び、下端近くにレセプターがある。 */
export const LANE = {
  top: 76,
  bottom: 760,
  /** 帯の塗りの濃さ。 */
  alpha: 0.45,
  receptor: {
    y: 660,
    radius: 72,
    /** 内側の色の輪。 */
    ringRadius: 45,
    ringWidth: 6,
  },
} as const;

/** ノーツがレーンの上端に現れてから、叩く時刻にレセプターへ届くまでの時間。遊び心地はこの値で決まる。 */
export const APPROACH_MS = 1500;

/**
 * ノーツが落ちる速さ (px/ms)。上端からレセプターまでを APPROACH_MS で進む速さ。
 * 数値を直接書かない。レーンの長さを変えても、現れてから叩くまでの時間が変わらないようにするため。
 */
export const NOTE_SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

/** レーンを落ちてくるノーツ。 */
export const NOTE = {
  radius: 45,
  /** 現れた瞬間にぱっと出ないよう、透明からこの時間をかけて濃くする。 */
  fadeInMs: 120,
} as const;

/** レーンの真下に立つキャラ。bottom は足元の高さ。 */
export const CHARACTER = {
  size: 200,
  bottom: 1004,
  /** 足元の影。y は楕円の中心の高さ。 */
  shadow: { y: 1002, radiusX: 72, radiusY: 12, alpha: 0.12 },
} as const;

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
