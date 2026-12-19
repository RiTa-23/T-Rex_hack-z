import castanetsHit from "#/assets/characters/castanets-hit.svg";
import castanets from "#/assets/characters/castanets.svg";
import handbellHit from "#/assets/characters/handbell-hit.svg";
import handbell from "#/assets/characters/handbell.svg";
import taikoHit from "#/assets/characters/taiko-hit.svg";
import taiko from "#/assets/characters/taiko.svg";
import triangleHit from "#/assets/characters/triangle-hit.svg";
import triangle from "#/assets/characters/triangle.svg";

// パート。1 パートにキャラ 1 体とレーン 1 本。

/**
 * 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。key は KeyboardEvent.code。
 * hitImage は叩いたときの絵。image と同じ大きさ・同じ位置で描く。
 * ribbon はレーン (しおりのひも) の色、note はその上のノーツと輪の色。
 */
export const PARTS = [
  {
    id: "taiko",
    name: "太鼓",
    image: taiko,
    hitImage: taikoHit,
    color: 0xf2a39b,
    ribbon: 0xf9d9cf,
    note: 0xe9806c,
    key: "KeyA",
  },
  {
    id: "handbell",
    name: "ハンドベル",
    image: handbell,
    hitImage: handbellHit,
    color: 0xf5d07a,
    ribbon: 0xfbe9b9,
    note: 0xeeb941,
    key: "KeyS",
  },
  {
    id: "castanets",
    name: "カスタネット",
    image: castanets,
    hitImage: castanetsHit,
    color: 0xa9d6a0,
    ribbon: 0xd8ecd0,
    note: 0x7dbd74,
    key: "KeyD",
  },
  {
    id: "triangle",
    name: "トライアングル",
    image: triangle,
    hitImage: triangleHit,
    color: 0x9cc7e6,
    ribbon: 0xd2e6f3,
    note: 0x6ea6d6,
    key: "KeyF",
  },
] as const;

export type Part = (typeof PARTS)[number];
export type PartId = Part["id"];

/** パート 1 つの幅 (= レーンの幅) と、隣のパートとのすき間。全体は画面の中央に寄せる。 */
export const PART = { width: 200, gap: 90 } as const;
