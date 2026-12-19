import { Container, Graphics, type Text } from "pixi.js";
import type { CheerRank } from "#/cheer/protocol";
import { CHEER, CHEER_RANKING, COLORS, OUTLINE_WIDTH, RESULT } from "#/config";
import { latestPhaseOf, phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "#/renderer/pixi/easing";
import { createInkText } from "#/renderer/pixi/text";

// 会場の応援のランキング。おうえんポイントの多い順に、名前とポイントを紙色の札に書く。
// 演奏中は右上に小さく、リザルトではリザルトの札の右に大きく出す。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。

/** 演奏中に右上に出すランキング。ポイントがたまる演奏中と、曲が終わった知らせのあいだだけ出す。 */
export function createCheerRanking(state: ReadonlyPlayState) {
  const { x, y } = CHEER_RANKING;
  const card = createRankingCard();
  card.view.position.set(x, y);
  card.view.onRender = () => {
    card.view.visible = showsRanking(state);
    if (card.view.visible) card.show(latestRanking(state));
  };
  return card.view;
}

/**
 * リザルトで、リザルトの札の右に出すランキング。誰かにポイントがあるときだけ出す。
 * リザルトの札と同じときに、同じようにふくらんで出る。
 */
export function createResultRanking(state: ReadonlyPlayState) {
  const { x, y, scale } = RESULT.ranking;
  const { panel } = CHEER_RANKING;
  const card = createRankingCard();
  // ふくらむときの中心を、札の真ん中にする。
  card.view.pivot.y = panel.height / 2;
  card.view.position.set(x, y);
  card.view.onRender = () => {
    const result = latestPhaseOf(state.phases, "result", state.now);
    card.view.visible = result !== undefined && hasRanking(state);
    if (!result || !card.view.visible) return;
    card.show(latestRanking(state));
    card.view.scale.set(
      scale * pop((state.now - result.time) / RESULT.pop.popMs, RESULT.pop.from, 1),
    );
  };
  return card.view;
}

/** いま届いているランキングに、ポイントのある人が 1 人でもいるか。 */
export function hasRanking(state: ReadonlyPlayState): boolean {
  return latestRanking(state).length > 0;
}

function latestRanking(state: ReadonlyPlayState): readonly CheerRank[] {
  return state.cheers.entries.at(-1)?.value.ranking ?? [];
}

// ランキングの札。札の上端の中央が原点。show で書く中身を渡す。
function createRankingCard() {
  const { panel, title, rows, empty } = CHEER_RANKING;
  const card = new Graphics()
    .roundRect(-panel.width / 2, 0, panel.width, panel.height, panel.radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  const heading = createInkText(title.fontSize);
  heading.text = title.text;
  heading.y = title.y;

  const hint = createInkText(empty.fontSize);
  hint.text = empty.text;
  hint.style.align = "center";
  hint.y = empty.y;

  const lines = Array.from({ length: CHEER.ranking.screen }, (_, index) => {
    const line = createRow(index);
    line.view.y = rows.y + rows.pitch * index;
    return line;
  });

  const view = new Container({
    children: [card, heading, hint, ...lines.map(({ view }) => view)],
  });
  let drawn = "";
  return {
    view,
    show: (ranking: readonly CheerRank[]) => {
      // 集計は 1 秒に 1 回しか届かないので、変わったときだけ書き直す。
      const key = JSON.stringify(ranking);
      if (key === drawn) return;
      drawn = key;
      hint.visible = ranking.length === 0;
      for (const [index, line] of lines.entries()) line.show(ranking[index]);
    },
  };
}

/** いま、ランキングを出しているか。会場の応援の丸は、出ているときだけその下にずらす。 */
export function showsRanking(state: ReadonlyPlayState): boolean {
  const audience = state.cheers.entries.at(-1)?.value.audience ?? 0;
  const phase = phaseAt(state.phases, state.now);
  return audience > 0 && (phase === "playing" || phase === "finished");
}

// 1 行ぶん。左から順位の丸、名前、ポイント。
function createRow(index: number) {
  const { rows, badge, name: nameStyle, points: pointsStyle } = CHEER_RANKING;
  const circle = new Graphics()
    .circle(0, 0, badge.radius)
    .fill({ color: badge.colors[index] ?? badge.other })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH * 0.75 });
  const place = createInkText(badge.fontSize);
  place.text = String(index + 1);
  const mark = new Container({ children: [circle, place] });
  mark.x = badge.x;

  const name = createInkText(rows.fontSize);
  name.anchor.set(0, 0.5);
  name.x = nameStyle.x;
  const points = createInkText(rows.fontSize);
  points.anchor.set(1, 0.5);
  points.x = pointsStyle.x;

  const view = new Container({ children: [mark, name, points] });
  return {
    view,
    show: (rank: CheerRank | undefined) => {
      view.visible = rank !== undefined;
      if (!rank) return;
      fitText(name, rank.name, nameStyle.maxWidth);
      fitText(points, `${rank.points}${CHEER.points.unit}`, pointsStyle.maxWidth);
    },
  };
}

// 文字を書き、maxWidth を超えたら収まるまで縮める。
function fitText(word: Text, text: string, maxWidth: number) {
  word.text = text;
  word.scale.set(1);
  word.scale.set(Math.min(1, maxWidth / word.width));
}
