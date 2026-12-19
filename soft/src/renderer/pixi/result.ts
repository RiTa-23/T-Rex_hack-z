import { Container, Graphics } from "pixi.js";
import {
  COLORS,
  JUDGE_EFFECT,
  MESSAGE,
  OUTLINE_WIDTH,
  PARTS,
  RESULT,
  SONG_SELECT,
  TEAM_POINTS,
  type Part,
} from "#/config";
import { canGoBack } from "#/controller/back";
import { latestPhaseOf } from "#/controller/phase";
import { bestParts, teamPoints } from "#/controller/points";
import { countPartJudges, teamHitPercentage } from "#/controller/result";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { hasRanking } from "#/renderer/pixi/cheer-ranking";
import { pop } from "#/renderer/pixi/easing";
import { createInkText, createOutlinedText } from "#/renderer/pixi/text";

// リザルト。「おしまい!」のあとに、チーム全体の点数と叩けた率、いちばん上手く叩けたパートを出す。
// 会場の応援のランキング (cheer-ranking) を右に並べるときは、札を左に寄せる。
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
  const hitRate = createInkText(RESULT.hitRate.fontSize);
  hitRate.y = RESULT.hitRate.y;
  const praise = createInkText(RESULT.praise.fontSize);
  praise.y = RESULT.praise.y;

  const { fontSize, columnOffset, rowGap, y } = RESULT.partJudges;
  const partRows = PARTS.map((part, index) => {
    const label = createInkText(fontSize);
    label.x = index % 2 === 0 ? -columnOffset : columnOffset;
    label.y = y + Math.floor(index / 2) * rowGap;
    return { part, label };
  });

  // 曲を選ぶ画面へ戻る案内。札は pop でふくらむので、案内はその外に置いて揺らす。
  const back = createOutlinedText(RESULT.back);
  back.text = `${PARTS.find(({ id }) => id === SONG_SELECT.cancel)!.name}${RESULT.back.text}`;

  const card = new Container({
    children: [panel, title, points, hitRate, praise, ...partRows.map(({ label }) => label)],
  });
  const view = new Container({ children: [card, back] });
  view.position.set(MESSAGE.x, RESULT.y);

  view.onRender = () => {
    const result = latestPhaseOf(state.phases, "result", state.now);
    view.visible = result !== undefined;
    if (!result) return;
    view.x = hasRanking(state) ? RESULT.withRanking.x : MESSAGE.x;

    points.text = `${teamPoints(state)}${TEAM_POINTS.unit}`;
    hitRate.text = `たたけた率 ${teamHitPercentage(state).toFixed(1)}%`;
    for (const { part, label } of partRows) {
      const { perfect, good, miss } = countPartJudges(state, part.id);
      const { grades } = JUDGE_EFFECT;
      label.text = `${part.name}  ${grades.perfect.word} ${perfect}  ${grades.good.word} ${good}  ${grades.miss.word} ${miss}`;
      label.scale.set(1);
      label.scale.set(Math.min(1, (width / 2 - paddingX * 2) / label.width));
    }
    praise.text = praiseFor(bestParts(state));
    // 同点のパートが多くて長くなったら、札に収まるまで縮める。
    praise.scale.set(1);
    praise.scale.set(Math.min(1, (width - paddingX * 2) / praise.width));
    card.scale.set(pop((state.now - result.time) / RESULT.pop.popMs, RESULT.pop.from, 1));

    const { waitMs, fadeMs, bob, y } = RESULT.back;
    back.visible = canGoBack(state.phases, state.now);
    back.alpha = Math.min(1, (state.now - result.time - waitMs) / fadeMs);
    back.y = y + Math.sin((state.now / bob.periodMs) * Math.PI * 2) * bob.height;
  };
  return view;
}

function praiseFor(best: Part[]): string {
  const { one, all, none } = RESULT.praise;
  if (best.length === 0) return none;
  if (best.length === PARTS.length) return all;
  return `${best.map((part) => part.name).join("と")}${one}`;
}
