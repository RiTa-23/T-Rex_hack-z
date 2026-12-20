import { Container, Graphics, GraphicsContext } from "pixi.js";
import { LANE, PART } from "#/config";
import { createSoftShadow } from "./soft-shadow";

// レーンになる、しおりのひも。本の上の端から垂れ、先は燕尾に切ってある。
// 左上を原点に、パート 1 つぶんの幅で描く。

/** ひもの形の道筋を足す。塗りや線は呼ぶ側で付ける。 */
export function traceRibbon(shape: GraphicsContext) {
  const { hangFrom, bottom, notch } = LANE;
  return shape.poly([
    0,
    hangFrom,
    PART.width,
    hangFrom,
    PART.width,
    bottom,
    PART.width / 2,
    bottom - notch,
    0,
    bottom,
  ]);
}

/** ひもと、それが絵本に落とす影。 */
export function createRibbon(color: number) {
  const body = new Graphics(traceRibbon(new GraphicsContext()).fill({ color, alpha: LANE.alpha }));
  return new Container({ children: [createSoftShadow(traceRibbon), body] });
}
