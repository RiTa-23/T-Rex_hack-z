import { Container, Graphics, type Renderer } from "pixi.js";
import { BACKGROUND } from "#/config";
import { coverScreen } from "#/renderer/pixi/fit";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { beatMs, type Song } from "#/score/chart";
import { backdropOf, sceneAt, type Backdrop } from "#/score/scenes";
import { barAt } from "#/score/sheet";
import { waveColor, waveLayers } from "#/score/waves";

// 背景の層。白い紙に、曲の音から作った波を敷く。設計上の画面に収めず、実際に見えている範囲の端まで広げる。
// 波は曲の場面ごとに替わる。どこで替えてどんな波を出すかは src/score/scenes.ts と src/score/waves.ts が決め、ここは描くだけ。
// 描かれるたびに state を読んで、いまの場面の波を出す。こちらでは何も覚えない。
export function createBackground(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const backdrop = backdropOf(song);
  const layers = backdrop.scenes.map(waveLayers);
  const waves = layers.map(() => new Graphics());
  const paper = new Graphics();
  const view = new Container({ children: [paper, ...waves] });

  coverScreen(view, renderer, ({ x, y, width, height }) => {
    paper.clear().rect(x, y, width, height).fill({ color: BACKGROUND.paper });
    const bottom = y + height;
    for (const [index, graphics] of waves.entries()) {
      const color = waveColor(backdrop.scenes[index]);
      graphics.clear();
      for (const { heights, alpha } of layers[index]) {
        const points = heights.map((level, step) => ({
          x: x + (width * step) / (heights.length - 1),
          y: bottom - height * level,
        }));
        // 点と点の真ん中を通る曲線でつないで、角を丸める。
        graphics.moveTo(x, bottom).lineTo(points[0].x, points[0].y);
        for (let step = 1; step < points.length - 1; step++) {
          const { x: fromX, y: fromY } = points[step];
          const { x: toX, y: toY } = points[step + 1];
          graphics.quadraticCurveTo(fromX, fromY, (fromX + toX) / 2, (fromY + toY) / 2);
        }
        graphics
          .lineTo(x + width, points.at(-1)!.y)
          .lineTo(x + width, bottom)
          .fill({ color, alpha });
      }
    }
  });

  view.onRender = () => {
    const { current, previous, mix } = sceneNow(state, song, backdrop);
    for (const [index, graphics] of waves.entries()) {
      graphics.visible = index === current || index === previous;
      graphics.alpha = index === current ? mix : 1 - mix;
    }
  };

  return view;
}

// いま出す場面。current はいまの場面、previous は入れ替えの途中だけ残す前の場面。
// mix は current の濃さで、場面が替わってから fadeMs かけて 0 から 1 になる。
// 演奏の前は最初の場面、終わったあとは最後の場面を出したままにする。
function sceneNow(
  { now, phases }: ReadonlyPlayState,
  song: Song,
  backdrop: Backdrop,
): { current: number; previous?: number; mix: number } {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return { current: 0, mix: 1 };
  // 終わる時刻は、ゲームが始まったときにもう記録されている。
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  const since = Math.min(now, finished?.time ?? Infinity) - playing.time;
  const current = sceneAt(backdrop, barAt(song, since));
  if (current === 0) return { current, mix: 1 };

  const startMs = song.firstBarMs + backdrop.scenes[current].fromBar * beatMs(song) * 4;
  const mix = Math.min(1, (now - playing.time - startMs) / BACKGROUND.wave.fadeMs);
  return mix >= 1 ? { current, mix: 1 } : { current, previous: current - 1, mix };
}
