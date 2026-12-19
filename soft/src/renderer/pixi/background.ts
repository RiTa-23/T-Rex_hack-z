import { Assets, Container, Graphics, Sprite, type Renderer, type Texture } from "pixi.js";
import { BACKGROUND, TEXTURES } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pictureAlpha, playProgress } from "./play-progress";

const { width: WIDTH, height: HEIGHT } = TEXTURES.background;

// 背景の層。設計上の画面に収めず、実際の画面の端まで広げる。
// 白い紙の上に、BACKGROUND.pictures の絵を出てくる順に重ねる。どの絵をどの濃さで出すかは、
// 描かれるたびに演奏の進み具合から決めるので、こちらでは何も覚えない。
export async function createBackground(renderer: Renderer, state: ReadonlyPlayState) {
  const textures = await Promise.all(
    BACKGROUND.pictures.map(({ image }) =>
      Assets.load<Texture>({
        src: image,
        data: { width: WIDTH, height: HEIGHT, resolution: TEXTURES.resolution },
      }),
    ),
  );
  const paper = new Graphics().rect(0, 0, WIDTH, HEIGHT).fill({ color: BACKGROUND.paper });
  const pictures = textures.map((texture) => new Sprite(texture));
  const view = new Container({ children: [paper, ...pictures] });
  // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
  view.pivot.set(WIDTH / 2, HEIGHT);

  // 実際の画面を覆う大きさに合わせる。はみ出したぶん (上か左右) は切れる。
  const fit = () => {
    const { width, height } = renderer.screen;
    view.scale.set(Math.max(width / WIDTH, height / HEIGHT));
    view.position.set(width / 2, height);
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  view.onRender = () => {
    const progress = playProgress(state.phases, state.now);
    const alphas = BACKGROUND.pictures.map(({ from }) =>
      pictureAlpha(progress, from, BACKGROUND.fadeMs),
    );
    for (const [index, picture] of pictures.entries()) {
      picture.alpha = alphas[index];
      // まだ出ていない絵と、上の絵にすっかり隠れた絵は描かない。
      picture.visible = alphas[index] > 0 && !alphas.slice(index + 1).includes(1);
    }
  };

  return view;
}
