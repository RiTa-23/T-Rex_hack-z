import { Graphics } from "pixi.js";
import type { ScenePart } from "./layout";
import { INK, PAPER } from "./theme";

// 上から落ちてくる式の縦レーンと、その下端のレセプター。左上を原点に、レーン 1 本ぶんの幅で描く。
export function createLane(color: number): ScenePart {
  const view = new Graphics();

  return {
    view,
    draw({ unit, margin, laneBottom, receptorY, receptorRadius }) {
      const centerX = unit / 2;

      view.clear();
      view
        .roundRect(0, margin, unit, laneBottom - margin, unit / 2)
        .fill({ color, alpha: 0.45 })
        .stroke({ color: INK, width: 4 });
      view
        .circle(centerX, receptorY, receptorRadius)
        .fill({ color: PAPER })
        .stroke({ color: INK, width: 4 });
      view.circle(centerX, receptorY, receptorRadius * 0.62).stroke({ color, width: 6 });
    },
  };
}
