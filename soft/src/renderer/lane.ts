import { Graphics } from "pixi.js";
import { COLORS, LANE, PART } from "#/config";

// 上から落ちてくる式の縦レーンと、その下端のレセプター。左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(color: number): Graphics {
  const view = new Graphics();
  const centerX = PART.width / 2;

  const drawTrack = () => {
    view
      .roundRect(0, LANE.top, PART.width, LANE.bottom - LANE.top, PART.width / 2)
      .fill({ color, alpha: 0.45 })
      .stroke({ color: COLORS.ink, width: 4 });
  };

  const drawReceptor = () => {
    view
      .circle(centerX, LANE.receptorY, LANE.receptorRadius)
      .fill({ color: COLORS.paper })
      .stroke({ color: COLORS.ink, width: 4 });
    view.circle(centerX, LANE.receptorY, LANE.receptorRadius * 0.62).stroke({ color, width: 6 });
  };

  drawTrack();
  drawReceptor();

  return view;
}
