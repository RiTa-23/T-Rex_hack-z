import { Container, Graphics, Sprite, Texture, type Renderer } from "pixi.js";
import type { CheerRank } from "#/cheer/protocol";
import { cssColor } from "#/css-color";
import {
  CHARACTER,
  CHEER,
  CLEAR,
  DANCE,
  PART,
  PARTS,
  RESULT,
  SCREEN,
  SONG_SELECT,
  TEAM_POINTS,
} from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import { generateResult, type ResultSummary } from "#/controller/result";
import { resultPraise } from "#/controller/result-praise";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { countRatio } from "#/renderer/pixi/dance";
import { lerp, sway } from "#/renderer/pixi/easing";
import { coverScreen } from "#/renderer/pixi/fit";
import { createResultPart, lineUp } from "#/renderer/pixi/result-part";
import { createOutlinedText, createText, fitText } from "#/renderer/pixi/text";
import type { Song } from "#/score/chart";

// リザルト。「おしまい!」のあとに、プレイ画面をまるごと覆って出す。
// 上から、見出しとお祝いのことばとチームの点数・キャラと楽器ごとの札・会場の応援のランキング・戻る案内。
// 中身は設計上の画面 (FullHD) の座標で組む。下地だけは、見えている範囲の端まで敷く。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export async function createResult(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const backdrop = createBackdrop(renderer);
  const header = createHeader();
  const parts = await Promise.all(PARTS.map((part) => createResultPart(part, state, song)));
  const ranking = createRanking();
  const back = createBack();
  const clear = createClear();

  const stage = new Container({ children: parts.map(({ view }) => view) });
  stage.pivot.set(SCREEN.width / 2, CHARACTER.bottom);
  stage.position.copyFrom(stage.pivot);

  const view = new Container({
    children: [backdrop, header.view, clear.view, stage, ranking.view, back],
  });
  view.visible = false;
  view.onRender = () => {
    const phase = latestPhaseOf(state.phases, "result", state.now);
    view.visible = phase !== undefined;
    if (!phase) return;
    const since = state.now - phase.time;
    const result = generateResult(state);

    // 上から順に積む。高さが変わるのは、達成の印が出た列と、ランキングの行の数。
    const { area, headerHeight, parts: partsStyle } = RESULT;
    const partsHeight = Math.max(...parts.map((part, index) => part.height(result.parts[index])));
    const rankingHeight = ranking.height(result.ranking);
    const backTop = headerHeight + partsHeight + partsStyle.marginBottom + rankingHeight;
    const height = backTop + RESULT.back.marginTop + RESULT.back.height;
    const top = area.top + (area.bottom - area.top - height) / 2;

    const only = RESULT.charactersOnly;
    header.view.visible = back.visible = !only;
    stage.scale.set(only ? DANCE.zoom : 1);
    const beat = since / (60_000 / DANCE.bpm);
    clear.view.visible = only;
    clear.show(result.points, beat, result.percentage / 100, since);
    header.view.y = top;
    header.show(result, since);
    const winners = new Set(result.best.map(({ id }) => id));
    for (const [index, part] of parts.entries()) {
      const pitch = only ? PART.width + PART.gap : partsStyle.pitch;
      part.view.x = SCREEN.width / 2 + (index - (parts.length - 1) / 2) * pitch;
      part.view.y = only
        ? CHARACTER.bottom -
          partsStyle.character.size -
          partsStyle.character.top +
          partsStyle.pivotY
        : top + headerHeight + partsStyle.pivotY;
      part.show(
        result.parts[index],
        winners.has(PARTS[index].id),
        since - index * partsStyle.bob.delayMs,
        only ? { beat, rate: result.percentage / 100 } : undefined,
      );
    }
    ranking.view.position.set(
      only ? CLEAR.ranking.x : SCREEN.width / 2,
      only ? CLEAR.ranking.y : top + headerHeight + partsHeight + partsStyle.marginBottom,
    );
    ranking.view.scale.set(only ? CLEAR.ranking.scale : 1);
    ranking.show(result.ranking);
    back.y = top + backTop + RESULT.back.marginTop;
  };
  return view;
}

// 「ゲームクリア!」とチームの点数。
function createClear() {
  const title = createOutlinedText(CLEAR.title);
  title.text = CLEAR.title.text;
  title.y = CLEAR.title.y;
  const score = createOutlinedText(CLEAR.score);
  score.y = CLEAR.score.y;
  const next = createOutlinedText(CLEAR.next);
  next.text = CLEAR.next.text;
  next.y = CLEAR.next.y;
  const view = new Container({ children: [title, score, next] });
  view.x = SCREEN.width / 2;
  return {
    view,
    show: (points: number, beat: number, rate: number, sinceMs: number) => {
      next.visible = sinceMs >= CLEAR.next.afterMs;
      title.visible = beat >= CLEAR.countBeats;
      score.text = `${CLEAR.score.label}${Math.round(points * countRatio(beat, rate)).toLocaleString()}`;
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

// 見出しと、お祝いのことばと、チーム全体の点数の札。上端が原点で、横は画面の中央。
function createHeader() {
  const { heading, praise, total } = RESULT;
  const title = createText(heading.fontSize, heading.color);
  title.text = heading.text;
  title.y = heading.y;
  const word = createText(praise.fontSize, RESULT.ink);
  word.y = praise.y;

  const panel = new Graphics();
  const label = createText(total.fontSize, RESULT.ink);
  label.text = TEAM_POINTS.label;
  const points = createText(total.points.fontSize, total.points.color);
  const unit = createText(total.fontSize, RESULT.ink);
  unit.text = TEAM_POINTS.unit;
  label.y = unit.y = total.textY;
  points.y = total.points.y;
  const card = new Container({ children: [panel, label, points, unit] });
  card.y = total.y;

  const view = new Container({ children: [title, word, card] });
  view.x = SCREEN.width / 2;
  let drawnWidth = 0;
  return {
    view,
    show: (result: ResultSummary, since: number) => {
      const { text, celebration } = resultPraise(result);
      const celebrates = celebration !== "good";
      fitText(word, text, praise.maxWidth);
      word.style.fill = celebrates ? praise.celebrate.color : RESULT.ink;
      const { scale, halfMs } = praise.celebrate;
      if (celebrates) word.scale.set(word.scale.x * lerp(1, scale, sway(since, halfMs)));

      points.text = result.points.toLocaleString();
      const width = lineUp([label, points, unit], total.points.gaps) + total.paddingX * 2;
      if (width === drawnWidth) return;
      drawnWidth = width;
      panel
        .clear()
        .roundRect(
          -width / 2,
          -total.height / 2 + total.shadow.y,
          width,
          total.height,
          total.radius,
        )
        .fill({ color: total.shadow.color })
        .roundRect(-width / 2, -total.height / 2, width, total.height, total.radius)
        .fill({ color: total.color });
    },
  };
}

// 会場の応援のランキング。上の余白の上端が原点で、横は画面の中央。誰にもポイントがなければ出さず、高さも取らない。
function createRanking() {
  const { title, marginY, width, paddingX, paddingBottom, radius, color, rows } = RESULT.ranking;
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
  const card = new Container({
    children: [panel, heading, ...lines.flatMap(({ name, points }) => [name, points])],
  });
  card.y = marginY;
  const view = new Container({ children: [card] });
  view.x = SCREEN.width / 2;

  const cardHeight = (count: number) => rows.y + rows.pitch * (count - 0.5) + paddingBottom;
  let drawn = "";
  return {
    view,
    height: (ranking: readonly CheerRank[]) =>
      ranking.length > 0 ? marginY * 2 + cardHeight(Math.min(ranking.length, lines.length)) : 0,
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
      panel
        .clear()
        .roundRect(-width / 2, 0, width, cardHeight(count), radius)
        .fill({ color });
    },
  };
}

// 曲を選ぶ画面へ戻る案内。上端が原点で、横は画面の中央。
function createBack() {
  const { text, height, paddingX, fontSize, color, border } = RESULT.back;
  const word = createText(fontSize, RESULT.ink);
  word.text = `${PARTS.find(({ id }) => id === SONG_SELECT.cancel)!.name}${text}`;
  word.y = height / 2;
  const width = word.width + paddingX * 2;
  const inset = border.width / 2;
  const panel = new Graphics()
    .roundRect(
      -width / 2 + inset,
      inset,
      width - border.width,
      height - border.width,
      height / 2 - inset,
    )
    .fill({ color })
    .stroke({ color: border.color, width: border.width });
  const view = new Container({ children: [panel, word] });
  view.x = SCREEN.width / 2;
  return view;
}
