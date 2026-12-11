import type { Container } from "pixi.js";
import { LAYOUT } from "#/config";

// 画面サイズから決まる配置。背景もパートもこれを見て描く。
export type Layout = {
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

/** シーンを構成する描画物。view をシーンに載せ、配置が変わるたびに draw を呼ぶ。 */
export type Drawable = {
  view: Container;
  draw: (layout: Layout) => void;
};

export function computeLayout(width: number, height: number, partCount: number): Layout {
  // レーン幅を 1 として、レーン間と左右の余白も同じ単位で割り付ける。
  const { gap, side, maxUnit } = LAYOUT;
  const unit = Math.min(width / (partCount + gap * (partCount - 1) + side * 2), maxUnit);
  const pitch = unit * (1 + gap);
  const left = (width - (pitch * partCount - unit * gap)) / 2;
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
