import { Container, Graphics, Sprite, Texture, type Renderer } from "pixi.js";
import { BACKGROUND } from "#/config";
import { coverScreen, type ScreenArea } from "#/renderer/pixi/fit";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { beatMs, type Song } from "#/score/chart";
import { PICTURE_FOOT, PICTURE_SIZE, pictureOf } from "#/score/items";
import { placeItems, type PlacedItem } from "#/score/items/place";
import { backdropOf, sceneAt, type Backdrop, type Scene } from "#/score/scenes";
import { barAt } from "#/score/sheet";
import { hueOf, waveColor, waveLayers } from "#/score/waves";

// 背景の層。白い紙に、曲の音から作った波を敷き、波の上にアイテムを置く。設計上の画面に収めず、実際に見えている範囲の端まで広げる。
// 波とアイテムは曲の場面ごとに替わる。どこで替えて何を出すかは src/score/ が決め、ここは描くだけ。
// 描かれるたびに state を読んで、いまの場面を出す。
// 持つ場面は、いま出しているものと次の 1 つだけ。次の場面は出番の前に描く準備まで済ませ、替わる瞬間に重くならないようにする。
export async function createBackground(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const backdrop = backdropOf(song);
  const paper = new Graphics({ zIndex: -1 });
  const view = new Container({ sortableChildren: true });
  view.addChild(paper);
  const scenes = new Map<number, SceneView>();
  const loading = new Set<number>();
  let area: ScreenArea;

  coverScreen(view, renderer, (visible) => {
    area = visible;
    paper.clear().rect(area.x, area.y, area.width, area.height).fill({ color: BACKGROUND.paper });
    for (const scene of scenes.values()) scene.fit(area);
  });

  const load = async (index: number) => {
    if (index >= backdrop.scenes.length || scenes.has(index) || loading.has(index)) return;
    loading.add(index);
    const scene = await createSceneView(backdrop.scenes[index], renderer);
    loading.delete(index);
    if (view.destroyed) return scene.view.destroy(DESTROY_ALL);
    scene.fit(area);
    scene.view.visible = false;
    scene.view.zIndex = index;
    scenes.set(index, scene);
    view.addChild(scene.view);
  };

  await Promise.all([load(0), load(1)]);
  for (const scene of scenes.values()) while (scene.prepare());

  view.onRender = () => {
    const { current, previous, mix } = sceneNow(state, song, backdrop);
    // 次の場面を持つのは、入れ替えが終わってから。
    const next = previous === undefined ? current + 1 : undefined;
    for (const [index, scene] of scenes) {
      if (index !== current && index !== previous && index !== next) {
        scenes.delete(index);
        scene.view.destroy(DESTROY_ALL);
        continue;
      }
      scene.view.visible = index === current || index === previous;
      scene.view.alpha = index === current ? mix : 1 - mix;
    }
    void load(current);
    if (next === undefined) return;
    void load(next);
    // 準備は 1 フレームに 1 つずつ進める。
    scenes.get(next)?.prepare();
  };

  return view;
}

const DESTROY_ALL = { children: true, texture: true, textureSource: true, context: true };

type SceneView = Awaited<ReturnType<typeof createSceneView>>;

// 1 つの場面の波とアイテム。fit で、見えている範囲に合わせて描き直す。
// prepare は、描く準備 (絵を GPU に送る・波を三角形に分ける) を 1 つ進める。残りがなければ false。
// 印刷する楽譜 (sheet-print) も、ページごとの絵にこれを敷く。
export async function createSceneView(scene: Scene, renderer: Renderer) {
  const layers = waveLayers(scene);
  const color = waveColor(scene);
  const waves = new Graphics();
  const items = await Promise.all(
    placeItems(scene).map(async (placed) => ({
      placed,
      sprite: new Sprite({
        texture: await loadPicture(placed, hueOf(scene)),
        anchor: { x: 0.5, y: PICTURE_FOOT },
      }),
    })),
  );
  const view = new Container({ children: [waves, ...items.map(({ sprite }) => sprite)] });

  const prepareWaves = () => void renderer.graphicsContext.updateGpuContext(waves.context);
  const steps = items.map(
    ({ sprite }) =>
      () =>
        void renderer.texture.initSource(sprite.texture.source),
  );
  const prepare = () => {
    steps.shift()?.();
    return steps.length > 0;
  };

  const fit = ({ x, y, width, height }: ScreenArea) => {
    const bottom = y + height;
    waves.clear();
    for (const { heights, alpha } of layers) {
      const points = heights.map((level, step) => ({
        x: x + (width * step) / (heights.length - 1),
        y: bottom - height * level,
      }));
      // 点と点の真ん中を通る曲線でつないで、角を丸める。
      waves.moveTo(x, bottom).lineTo(points[0].x, points[0].y);
      for (let step = 1; step < points.length - 1; step++) {
        const { x: fromX, y: fromY } = points[step];
        const { x: toX, y: toY } = points[step + 1];
        waves.quadraticCurveTo(fromX, fromY, (fromX + toX) / 2, (fromY + toY) / 2);
      }
      waves
        .lineTo(x + width, points.at(-1)!.y)
        .lineTo(x + width, bottom)
        .fill({ color, alpha });
    }
    for (const { placed, sprite } of items) {
      sprite.position.set(x + width * placed.along, bottom - height * placed.foot);
      sprite.setSize((height * placed.size * PICTURE_SIZE) / 100);
    }
    if (!steps.includes(prepareWaves)) steps.push(prepareWaves);
  };

  return { view, fit, prepare };
}

// アイテムの絵を、場面の色で塗ってテクスチャにする。
async function loadPicture({ item }: PlacedItem, hue: number): Promise<Texture> {
  const { maxSize, resolution } = BACKGROUND.item;
  const pixels = Math.ceil(((maxSize * PICTURE_SIZE) / 100) * resolution);
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = `data:image/svg+xml,${encodeURIComponent(pictureOf(item, hue, pixels))}`;
  });
  return Texture.from(image);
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
