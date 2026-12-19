import { Assets, Container, Graphics, Sprite, type Renderer, type Texture } from "pixi.js";
import { BACKGROUND } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { beatMs, type Song } from "#/score/chart";
import { backdropOf, sceneAt, type Backdrop, type Mood, type Stage } from "#/score/scenes";
import { barAt } from "#/score/sheet";

/** 絵のファイル。名前は scripts/make-backgrounds.ts が付ける。 */
const PICTURES = import.meta.glob<string>("/src/assets/backgrounds/scenes/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

// 背景の層。白い紙に、曲の調子に合わせた絵をうすく敷く。設計上の画面に収めず、実際の画面の端まで広げる。
// 絵は曲の場面ごとに替わる。どこで替えて何を出すかは src/score/scenes.ts が決め、ここは描くだけ。
// 描かれるたびに state を読んで、いまの場面の絵を出す。こちらでは何も覚えない。
export async function createBackground(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const backdrop = backdropOf(song);
  // この曲で出す絵だけを読み込む。多くても 4 枚。
  const keys = [...new Set(backdrop.scenes.map(({ mood }) => keyOf(mood)))];
  const sprites = new Map(
    await Promise.all(
      keys.map(async (key) => {
        const mood = backdrop.scenes.find((scene) => keyOf(scene.mood) === key)!.mood;
        return [key, new Sprite(await loadPicture(backdrop.stage, mood))] as const;
      }),
    ),
  );

  const paper = new Graphics();
  const pictures = new Container({ children: [...sprites.values()] });
  // 絵をうすめる、紙の色の膜。絵そのものを半透明にすると、入れ替えの途中で下の絵が透けて濃さが変わる。
  const veil = new Graphics();
  const view = new Container({ children: [paper, pictures, veil] });

  const fit = () => {
    const { width, height } = renderer.screen;
    const { picture } = BACKGROUND;
    paper.clear().rect(0, 0, width, height).fill({ color: BACKGROUND.paper });
    veil
      .clear()
      .rect(0, 0, width, height)
      .fill({ color: BACKGROUND.paper, alpha: 1 - picture.strength });
    // 空や太陽が切れないよう、絵の全体を表示領域に合わせる。
    for (const sprite of sprites.values()) {
      sprite.scale.set(width / picture.width, height / picture.height);
    }
  };

  view.onRender = () => {
    const { current, previous, mix } = pictureNow(state, song, backdrop);
    for (const [key, sprite] of sprites) {
      sprite.visible = key === current || key === previous;
      sprite.alpha = key === current ? mix : 1;
    }
    // 前の絵の上に、いまの絵をだんだん濃く重ねる。
    pictures.setChildIndex(sprites.get(current)!, pictures.children.length - 1);
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  return view;
}

// いま出す絵。current はいまの場面の絵、previous は入れ替えの途中だけ下に残す前の場面の絵。
// mix は current の濃さで、場面が替わってから fadeMs かけて 0 から 1 になる。
// 演奏の前は最初の場面、終わったあとは最後の場面の絵を出したままにする。
function pictureNow(
  { now, phases }: ReadonlyPlayState,
  song: Song,
  backdrop: Backdrop,
): { current: string; previous?: string; mix: number } {
  const first = keyOf(backdrop.scenes[0].mood);
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return { current: first, mix: 1 };
  // 終わる時刻は、ゲームが始まったときにもう記録されている。
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  const since = Math.min(now, finished?.time ?? Infinity) - playing.time;
  const index = sceneAt(backdrop, barAt(song, since));
  const current = keyOf(backdrop.scenes[index].mood);
  if (index === 0) return { current, mix: 1 };

  const previous = keyOf(backdrop.scenes[index - 1].mood);
  const startMs = song.firstBarMs + backdrop.scenes[index].fromBar * beatMs(song) * 4;
  const mix = Math.min(1, (now - playing.time - startMs) / BACKGROUND.picture.fadeMs);
  return previous === current || mix >= 1 ? { current, mix: 1 } : { current, previous, mix };
}

function keyOf({ loud, dense }: Mood): string {
  return `${loud ? "loud" : "quiet"}-${dense ? "many" : "few"}`;
}

function loadPicture({ fast, bright, sea }: Stage, mood: Mood) {
  const stage = `${fast ? "fast" : "slow"}-${bright ? "day" : "night"}-${sea ? "sea" : "land"}`;
  const { width, height, resolution } = BACKGROUND.picture;
  return Assets.load<Texture>({
    src: PICTURES[`/src/assets/backgrounds/scenes/${stage}-${keyOf(mood)}.svg`],
    data: { width, height, resolution },
  });
}
