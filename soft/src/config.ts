import castanets from "#/assets/characters/castanets.svg";
import handbell from "#/assets/characters/handbell.svg";
import taiko from "#/assets/characters/taiko.svg";
import triangle from "#/assets/characters/triangle.svg";

// プレイ画面の設定。数値や色を変えたいときは、まずここを見る。
// 座標と大きさはすべて、下の SCREEN (FullHD) の上での px。時間はミリ秒。
//
// 並びは「画面全体 → パート → タイミング → レーン → ノーツ → 判定の演出 → キャラ」。
// レーン以降は画面の上から下の順。

// ============================================================
// 画面全体
// ============================================================

/** 設計上の画面。実際の画面には、縦がぴったり収まるように拡大縮小し、横は中央に置く。 */
export const SCREEN = { width: 1920, height: 1080 } as const;

/** 絵本ふうの配色。紙の生成り色と、キャラ SVG の線と同じこげ茶。 */
export const COLORS = {
  paper: 0xfbf3df,
  ink: 0x3b2a2a,
} as const;

/** こげ茶の輪郭線の太さ。 */
export const OUTLINE_WIDTH = 4;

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

// ============================================================
// パート
// ============================================================

/** 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。key は KeyboardEvent.code。 */
export const PARTS = [
  { id: "taiko", name: "太鼓", image: taiko, color: 0xf2a39b, key: "KeyA" },
  { id: "handbell", name: "ハンドベル", image: handbell, color: 0xf5d07a, key: "KeyS" },
  { id: "castanets", name: "カスタネット", image: castanets, color: 0xa9d6a0, key: "KeyD" },
  { id: "triangle", name: "トライアングル", image: triangle, color: 0x9cc7e6, key: "KeyF" },
] as const;

export type Part = (typeof PARTS)[number];
export type PartId = Part["id"];

/** パート 1 つの幅 (= レーンの幅) と、隣のパートとのすき間。全体は画面の中央に寄せる。 */
export const PART = { width: 200, gap: 90 } as const;

// ============================================================
// タイミング
// ============================================================

/** ノーツがレーンの上端に現れてから、叩く時刻にレセプターへ届くまでの時間。遊び心地はこの値で決まる。 */
export const APPROACH_MS = 1500;

// ============================================================
// レーン
// ============================================================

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

// ============================================================
// ノーツ
// ============================================================

/** 叩いた時刻がノーツの時刻からこのミリ秒以内 (前後とも) なら、取れたことにする。 */
export const GOOD_WINDOW_MS = 120;

/** レーンを落ちてくるノーツ。 */
export const NOTE = {
  radius: 45,
  /** 現れた瞬間にぱっと出ないよう、透明からこの時間をかけて濃くする。 */
  fadeInMs: 120,
  /** 叩く時刻を過ぎてから、この時間をかけて薄くなって消える。 */
  fadeOutMs: 250,
} as const;

// ============================================================
// 判定の演出
// ============================================================

/**
 * 判定が出たときに、レセプターのまわりへ出す演出。輪が広がり、つぶが散り、ことばが浮かぶ。
 * grades のキーは判定の名前 (Grade)。判定の種類を増やしたら、ここにも同じ名前で足す。
 */
export const JUDGE_EFFECT = {
  /** 出てから消えるまでのミリ秒。 */
  durationMs: 650,
  /** レセプターから広がる輪。太さは広がる前のもの。 */
  ring: { width: 12 },
  /** 輪と一緒に散るつぶ。 */
  dot: { radius: 11 },
  /** 判定のことば。y は出た瞬間の中心の高さ。 */
  word: {
    y: 540,
    fontFamily: '"Hiragino Maru Gothic ProN", "BIZ UDPGothic", "Yu Gothic UI", sans-serif',
    fontSize: 46,
    outlineWidth: 10,
    /** 出た瞬間のふくらみ。from の大きさから始め、演出全体のうち until の割合までにふくらみきる。 */
    pop: { from: 0.6, until: 0.25 },
  },
  grades: {
    // ringScale は輪が広がりきったときの、レセプターに対する大きさ。0 なら輪を出さない。
    // dots はつぶの数、spread はつぶが飛ぶ距離、rise はことばが浮き上がる高さ (負なら沈む)。
    perfect: { word: "ぴったり!", ringScale: 1.9, dots: 10, spread: 170, rise: 70 },
    good: { word: "いいね!", ringScale: 1.5, dots: 6, spread: 130, rise: 50 },
    miss: { word: "おしい…", ringScale: 0, dots: 0, spread: 0, rise: -24 },
  },
} as const;

// ============================================================
// キャラ
// ============================================================

/** レーンの真下に立つキャラ。bottom は足元の高さ。 */
export const CHARACTER = {
  size: 200,
  bottom: 1004,
  /** 足元の影。y は楕円の中心の高さ。 */
  shadow: { y: 1002, radiusX: 72, radiusY: 12, alpha: 0.12 },
} as const;

/** 叩かれたときのキャラの跳ね。 */
export const HOP = {
  /** てっぺんの高さ。 */
  height: 70,
  /** 跳ねてから着地するまでのミリ秒。 */
  duration: 260,
  /** てっぺんで縦に伸びる割合。 */
  stretch: 0.1,
  /** てっぺんで影が小さくなる割合。 */
  shadowShrink: 0.3,
} as const;
