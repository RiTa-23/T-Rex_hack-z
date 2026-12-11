import { Graphics } from "pixi.js";
import { COLORS } from "#/config";
import type { Drawable } from "./layout";

// 上から落ちてくる式の縦レーンと、その下端のレセプター。左上を原点に、レーン 1 本ぶんの幅で描く。
export function createLane(color: number): Drawable {
  const view = new Graphics();

  return {
    view,
    draw({ unit, margin, laneBottom, receptorY, receptorRadius }) {
      const centerX = unit / 2;

      view.clear();
      view
        .roundRect(0, margin, unit, laneBottom - margin, unit / 2)
        .fill({ color, alpha: 0.45 })
        .stroke({ color: COLORS.ink, width: 4 });
      view
        .circle(centerX, receptorY, receptorRadius)
        .fill({ color: COLORS.paper })
        .stroke({ color: COLORS.ink, width: 4 });
      view.circle(centerX, receptorY, receptorRadius * 0.62).stroke({ color, width: 6 });
    },
  };
}
