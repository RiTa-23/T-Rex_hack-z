import { Container, Graphics, type Text } from "pixi.js";
import type { CheerRank } from "#/cheer/protocol";
import { CHEER, CHEER_RANKING, COLORS, OUTLINE_WIDTH } from "#/config";
import { phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createInkText } from "#/renderer/pixi/text";

// 会場の応援のランキング。おうえんポイントの多い順に、名前とポイントを紙色の札に書く。
// ポイントがたまる演奏中と、曲が終わった知らせのあいだだけ出す。誰も参加していなければ出さない。
// 姿は state の記録だけで決まるので、こちらでは何も覚えない。
export function createCheerRanking(state: ReadonlyPlayState) {
  const { x, y, panel, title, rows, empty } = CHEER_RANKING;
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
  view.position.set(x, y);
  let drawn = "";
  view.onRender = () => {
    view.visible = showsRanking(state);
    const ranking = state.cheers.entries.at(-1)?.value.ranking ?? [];
    // 集計は 1 秒に 1 回しか届かないので、変わったときだけ書き直す。
    const key = JSON.stringify(ranking);
    if (!view.visible || key === drawn) return;
    drawn = key;
    hint.visible = ranking.length === 0;
    for (const [index, line] of lines.entries()) line.show(ranking[index]);
  };
  return view;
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
