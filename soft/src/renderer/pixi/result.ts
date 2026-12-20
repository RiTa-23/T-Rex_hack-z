import { Container, Graphics, Sprite, Texture, type Renderer } from "pixi.js";
import type { CheerRank } from "#/cheer/protocol";
import { cssColor } from "#/css-color";
import { CHARACTER, CHEER, DANCE, PART, PARTS, RESULT, SCREEN } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import { generateResult } from "#/controller/result";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { countRatio } from "#/renderer/pixi/dance";
import { coverScreen } from "#/renderer/pixi/fit";
import { createResultPart } from "#/renderer/pixi/result-part";
import { createSheetCode } from "#/renderer/pixi/sheet-code";
import { createOutlinedText, createText, fitText } from "#/renderer/pixi/text";
import type { Song } from "#/score/chart";

// リザルト。「おしまい!」のあとに、プレイ画面をまるごと覆って出す。
// 上に「ゲームクリア!」とチームの点、下に踊るキャラ、右上に会場の応援のランキング、左上に楽譜を印刷する画面の QR。
// 中身は設計上の画面 (FullHD) の座標で組む。下地だけは、見えている範囲の端まで敷く。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export async function createResult(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const words = createWords();
  const ranking = createRanking();
  const sheetCode = createSheetCode(state, song);
  const parts = await Promise.all(PARTS.map((part) => createResultPart(part, state, song)));

  // キャラはプレイ画面と同じ位置に立たせ、足元の高さと画面の中央を動かさずに寄る。
  for (const [index, part] of parts.entries()) {
    const pitch = PART.width + PART.gap;
    part.view.position.set(
      SCREEN.width / 2 + (index - (parts.length - 1) / 2) * pitch,
      CHARACTER.bottom,
    );
  }
  const stage = new Container({ children: parts.map(({ view }) => view) });
  stage.pivot.set(SCREEN.width / 2, CHARACTER.bottom);
  stage.position.copyFrom(stage.pivot);
  stage.scale.set(DANCE.zoom);

  const view = new Container({
    children: [createBackdrop(renderer), words.view, stage, ranking.view, sheetCode.view],
  });
  view.visible = false;
  view.onRender = () => {
    const phase = latestPhaseOf(state.phases, "result", state.now);
    view.visible = phase !== undefined;
    if (!phase) return;
    const since = state.now - phase.time;
    const beat = since / (60_000 / DANCE.bpm);
    const result = generateResult(state);
    const rate = result.percentage / 100;

    words.show(result.points, beat, rate, since);
    for (const [index, part] of parts.entries()) part.show(result.parts[index], beat, rate);
    ranking.show(result.ranking);
    sheetCode.show();
  };
  return view;
}

// 「ゲームクリア!」と、チームの点と、戻り方の案内。横は画面の中央。
function createWords() {
  const title = createOutlinedText(RESULT.title);
  title.text = RESULT.title.text;
  title.y = RESULT.title.y;
  const score = createOutlinedText(RESULT.score);
  score.y = RESULT.score.y;
  const next = createOutlinedText(RESULT.next);
  next.text = RESULT.next.text;
  next.y = RESULT.next.y;
  const view = new Container({ children: [title, score, next] });
  view.x = SCREEN.width / 2;
  return {
    view,
    show: (points: number, beat: number, rate: number, sinceMs: number) => {
      title.visible = beat >= RESULT.countBeats;
      next.visible = sinceMs >= RESULT.next.afterMs;
      score.text = `${RESULT.score.label}${Math.round(points * countRatio(beat, rate)).toLocaleString()}`;
    },
  };
}

// 見えている範囲いっぱいに敷く下地。中心から外へ楕円に色が変わる。小さな canvas に描いて、その大きさに引きのばす。
function createBackdrop(renderer: Renderer) {
  const { inner, outer, center } = RESULT.backdrop;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    // いちばん遠い角を通る楕円まで広げる。
    const radiusX = Math.max(center.x, 1 - center.x) * Math.SQRT2 * size;
    const radiusY = Math.max(center.y, 1 - center.y) * Math.SQRT2 * size;
    context.translate(center.x * size, center.y * size);
    context.scale(radiusX, radiusY);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, cssColor(inner));
    gradient.addColorStop(1, cssColor(outer));
    context.fillStyle = gradient;
    context.fillRect(-2, -2, 4, 4);
  }
  const texture = Texture.from(canvas);
  const sprite = new Sprite(texture);
  coverScreen(sprite, renderer, ({ x, y, width, height }) => {
    sprite.position.set(x, y);
    sprite.setSize(width, height);
  });
  sprite.on("destroyed", () => texture.destroy(true));
  return sprite;
}

// 会場の応援のランキング。札の上端の中央が原点。誰にもポイントがなければ出さない。
function createRanking() {
  const { x, y, scale, title, width, paddingX, paddingBottom, radius, color, rows } =
    RESULT.ranking;
  const panel = new Graphics();
  const heading = createText(title.fontSize, RESULT.ink);
  heading.text = title.text;
  heading.y = title.y;
  const lines = Array.from({ length: CHEER.ranking.screen }, (_, index) => {
    const name = createText(rows.fontSize, RESULT.ink);
    name.anchor.set(0, 0.5);
    name.position.set(-width / 2 + paddingX, rows.y + rows.pitch * index);
    const points = createText(rows.fontSize, RESULT.ink);
    points.anchor.set(1, 0.5);
    points.position.set(width / 2 - paddingX, name.y);
    return { name, points };
  });
  const view = new Container({
    children: [panel, heading, ...lines.flatMap(({ name, points }) => [name, points])],
  });
  view.position.set(x, y);
  view.scale.set(scale);

  let drawn = "";
  return {
    view,
    show: (ranking: readonly CheerRank[]) => {
      view.visible = ranking.length > 0;
      // 集計は 1 秒に 1 回しか届かないので、変わったときだけ書き直す。
      const key = JSON.stringify(ranking);
      if (key === drawn) return;
      drawn = key;
      for (const [index, { name, points }] of lines.entries()) {
        const rank = ranking[index];
        name.visible = points.visible = rank !== undefined;
        if (!rank) continue;
        fitText(name, `${index + 1}. ${rank.name}`, rows.nameMaxWidth);
        points.text = `${rank.points} ${CHEER.points.unit}`;
      }
      const count = Math.min(ranking.length, lines.length);
      const height = rows.y + rows.pitch * (count - 0.5) + paddingBottom;
      panel
        .clear()
        .roundRect(-width / 2, 0, width, height, radius)
        .fill({ color });
    },
  };
}
