import { Container, Graphics } from "pixi.js";
import { COLORS, MESSAGE, OUTLINE_WIDTH, PARTS, RESULT, TEAM_POINTS, type Part } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import { bestParts, teamPoints } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "#/renderer/pixi/easing";
import { createInkText, createOutlinedText } from "#/renderer/pixi/text";

// リザルト。「おしまい!」のあとに、チーム全体の点数と、いちばん上手く叩けたパートだけを出す。
// パートごとの点数や順位は、あえて出さない。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createResult(state: ReadonlyPlayState) {
  const { width, height, radius, paddingX } = RESULT.panel;
  const panel = new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  const title = createInkText(RESULT.title.fontSize);
  title.text = RESULT.title.text;
  title.y = RESULT.title.y;
  const points = createOutlinedText(RESULT.points);
  points.y = RESULT.points.y;
  const praise = createInkText(RESULT.praise.fontSize);
  praise.y = RESULT.praise.y;

  const view = new Container({ children: [panel, title, points, praise] });
  view.position.set(MESSAGE.x, RESULT.y);

  view.onRender = () => {
    const result = latestPhaseOf(state.phases, "result", state.now);
    view.visible = result !== undefined;
    if (!result) return;

    points.text = `${teamPoints(state)}${TEAM_POINTS.unit}`;
    praise.text = praiseFor(bestParts(state));
    // 同点のパートが多くて長くなったら、札に収まるまで縮める。
    praise.scale.set(1);
    praise.scale.set(Math.min(1, (width - paddingX * 2) / praise.width));
    view.scale.set(pop((state.now - result.time) / RESULT.pop.popMs, RESULT.pop.from, 1));
  };
  return view;
}

function praiseFor(best: Part[]): string {
  const { one, all, none } = RESULT.praise;
  if (best.length === 0) return none;
  if (best.length === PARTS.length) return all;
  return `${best.map((part) => part.name).join("と")}${one}`;
}
