import { Graphics, GraphicsContext } from "pixi.js";
import { COLORS, FLOAT_SHADOW } from "#/config";

// 絵本から浮いているものが、絵本に落とす影。
// うすい線を太さを変えて重ね、外へ行くほどうすくする。trace が形の道筋を足す。
export function createSoftShadow(trace: (shape: GraphicsContext) => GraphicsContext) {
  const { y, spread, alpha } = FLOAT_SHADOW;
  const shape = trace(new GraphicsContext()).fill({ color: COLORS.ink, alpha: alpha / 2 });
  for (let layer = 1; layer <= LAYERS; layer++) {
    shape.stroke({
      color: COLORS.ink,
      alpha: alpha / 2 / LAYERS,
      width: (spread * 2 * layer) / LAYERS,
      join: "round",
    });
  }
  const shadow = new Graphics(shape);
  shadow.y = y;
  return shadow;
}

const LAYERS = 7;
