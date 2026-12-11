import { Graphics } from "pixi.js";
import { COLORS } from "#/config";
import type { Drawable, Layout } from "./layout";

// 上から落ちてくる式の縦レーンと、その下端のレセプター。左上を原点に、レーン 1 本ぶんの幅で描く。
export function createLane(color: number): Drawable {
  const view = new Graphics();

  const drawTrack = ({ unit, margin, laneBottom }: Layout) => {
    view
      .roundRect(0, margin, unit, laneBottom - margin, unit / 2)
      .fill({ color, alpha: 0.45 })
      .stroke({ color: COLORS.ink, width: 4 });
  };

  const drawReceptor = ({ unit, receptorY, receptorRadius }: Layout) => {
    const x = unit / 2;
    view
      .circle(x, receptorY, receptorRadius)
      .fill({ color: COLORS.paper })
      .stroke({ color: COLORS.ink, width: 4 });
    view.circle(x, receptorY, receptorRadius * 0.62).stroke({ color, width: 6 });
  };

  const draw = (layout: Layout) => {
    view.clear();
    drawTrack(layout);
    drawReceptor(layout);
  };

  return { view, draw };
}
