import { Container, Graphics, Rectangle } from "pixi.js";
import {
  COLORS,
  MESSAGE,
  OUTLINE_WIDTH,
  PARTS,
  RESULT,
  SONG_SELECT,
  TEAM_POINTS,
  type Part,
} from "#/config";
import { canChooseResultAction, type ResultActions } from "#/controller/back";
import { latestPhaseOf } from "#/controller/phase";
import { bestParts, teamPoints } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { hasRanking } from "#/renderer/pixi/cheer-ranking";
import { pop } from "#/renderer/pixi/easing";
import { createInkText, createOutlinedText } from "#/renderer/pixi/text";

// リザルト。「おしまい!」のあとに、チーム全体の点数と、いちばん上手く叩けたパートだけを出す。
// パートごとの点数や順位は、あえて出さない。
// 会場の応援のランキング (cheer-ranking) を右に並べるときは、札を左に寄せる。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createResult(state: ReadonlyPlayState, { replay, back }: ResultActions) {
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

  // スコアの札と一緒に位置を合わせ、押す場所が動かないように拡大演出の外に置く。
  const bell = PARTS.find(({ id }) => id === SONG_SELECT.decide)!;
  const castanets = PARTS.find(({ id }) => id === SONG_SELECT.cancel)!;
  const { replayLabel, backLabel, gap, y, waitMs, fadeMs } = RESULT.actions;
  const replayButton = createResultButton(replayLabel, `${bell.name} / Enter`, bell.color, replay);
  const backButton = createResultButton(backLabel, `${castanets.name} / Esc`, COLORS.paper, back);
  const offset = (RESULT.actions.width + gap) / 2;
  replayButton.x = -offset;
  backButton.x = offset;
  const actions = new Container({ children: [replayButton, backButton], visible: false, y });

  const card = new Container({ children: [panel, title, points, praise] });
  const view = new Container({ children: [card, actions], visible: false });
  view.position.set(MESSAGE.x, RESULT.y);

  view.onRender = () => {
    const result = latestPhaseOf(state.phases, "result", state.now);
    view.visible = result !== undefined;
    if (!result) return;
    view.x = hasRanking(state) ? RESULT.withRanking.x : MESSAGE.x;

    points.text = `${teamPoints(state)}${TEAM_POINTS.unit}`;
    praise.text = praiseFor(bestParts(state));
    // 同点のパートが多くて長くなったら、札に収まるまで縮める。
    praise.scale.set(1);
    praise.scale.set(Math.min(1, (width - paddingX * 2) / praise.width));
    card.scale.set(pop((state.now - result.time) / RESULT.pop.popMs, RESULT.pop.from, 1));

    actions.visible = canChooseResultAction(state.phases, state.now);
    if (actions.visible) actions.alpha = Math.min(1, (state.now - result.time - waitMs) / fadeMs);
  };
  return view;
}

function createResultButton(label: string, shortcut: string, color: number, choose: () => void) {
  const { width, height, radius, labelSize, hintSize } = RESULT.actions;
  const left = -width / 2;
  const top = -height / 2;
  const background = new Graphics()
    .roundRect(left, top, width, height, radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH * 2 });
  const name = createInkText(labelSize);
  name.text = label;
  name.y = -23;
  const hint = createInkText(hintSize);
  hint.text = shortcut;
  hint.y = 29;

  const button = new Container({
    children: [background, name, hint],
    hitArea: new Rectangle(left, top, width, height),
    eventMode: "static",
    interactiveChildren: false,
    cursor: "pointer",
    accessible: true,
    accessibleTitle: label,
    accessibleHint: label,
  });
  button.on("pointertap", choose);
  // Pixi はキーボードでフォーカスしたときにも mouseover / mouseout を送る。
  button.on("mouseover", () => (background.tint = 0xddd0bd));
  button.on("mouseout", () => (background.tint = 0xffffff));
  return button;
}

function praiseFor(best: Part[]): string {
  const { one, all, none } = RESULT.praise;
  if (best.length === 0) return none;
  if (best.length === PARTS.length) return all;
  return `${best.map((part) => part.name).join("と")}${one}`;
}
