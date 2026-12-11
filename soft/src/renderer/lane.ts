import { Graphics } from "pixi.js";
import { COLORS, LANE, OUTLINE_WIDTH, PART } from "#/config";

// 上から落ちてくる式の縦レーンと、その下端のレセプター。左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(color: number): Graphics {
  const view = new Graphics();
  const centerX = PART.width / 2;

  const drawTrack = () => {
    view
      .roundRect(0, LANE.top, PART.width, LANE.bottom - LANE.top, PART.width / 2)
      .fill({ color, alpha: LANE.alpha })
      .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  };

  const drawReceptor = () => {
    const { y, radius, ringRadius, ringWidth } = LANE.receptor;
    view
      .circle(centerX, y, radius)
      .fill({ color: COLORS.paper })
      .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
    view.circle(centerX, y, ringRadius).stroke({ color, width: ringWidth });
  };

  drawTrack();
  drawReceptor();

  return view;
}
