import type { Container } from "pixi.js";

// 画面サイズから決まる配置。背景とフィールドの両方がこれを見て描く。
export type StageLayout = {
  width: number;
  height: number;
  /** レーン 1 本の幅。 */
  unit: number;
  /** 隣のレーンまでの距離 (レーン幅 + すき間)。 */
  pitch: number;
  /** いちばん左のレーンの左端。 */
  left: number;
  margin: number;
  characterSize: number;
  characterBottom: number;
  laneBottom: number;
  receptorRadius: number;
  receptorY: number;
};

/** ステージを構成する描画物。view をステージに載せ、配置が変わるたびに draw を呼ぶ。 */
export type StagePart = {
  view: Container;
  draw: (layout: StageLayout) => void;
};

// レーン幅を 1 としたときの、レーン間・左右の余白。
const GAP = 0.45;
const SIDE = 0.8;
const MAX_UNIT = 150;

export function computeLayout(width: number, height: number, laneCount: number): StageLayout {
  // レーン幅を 1 として、レーン間と左右の余白も同じ単位で割り付ける。
  const unit = Math.min(width / (laneCount + GAP * (laneCount - 1) + SIDE * 2), MAX_UNIT);
  const pitch = unit * (1 + GAP);
  const left = (width - (pitch * laneCount - unit * GAP)) / 2;
  const margin = Math.max(28, height * 0.07);
  const characterSize = Math.min(unit, height * 0.22);
  // 下から順に: キャラ → レセプター → 上へ伸びるレーン
  const characterBottom = height - margin;
  const laneBottom = characterBottom - characterSize - margin * 0.6;

  return {
    width,
    height,
    unit,
    pitch,
    left,
    margin,
    characterSize,
    characterBottom,
    laneBottom,
    receptorRadius: unit * 0.36,
    receptorY: laneBottom - unit / 2,
  };
}
