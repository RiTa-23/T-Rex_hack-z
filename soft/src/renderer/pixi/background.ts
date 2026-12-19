import { Assets, Sprite, type Renderer, type Texture } from "pixi.js";
import { TEXTURES } from "#/config";
import meadow from "#/assets/backgrounds/meadow.svg";

const { width: WIDTH, height: HEIGHT } = TEXTURES.background;

// 背景の層。設計上の画面に収めず、実際の画面の端まで広げる。
export async function createBackground(renderer: Renderer) {
  const texture = await Assets.load<Texture>({
    src: meadow,
    data: { width: WIDTH, height: HEIGHT, resolution: TEXTURES.resolution },
  });
  const view = new Sprite(texture);
  // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
  view.anchor.set(0.5, 1);

  // 空や太陽が切れないよう、背景全体を表示領域に合わせる。
  const fit = () => {
    const { width, height } = renderer.screen;
    view.scale.set(width / WIDTH, height / HEIGHT);
    view.position.set(width / 2, height);
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  return view;
}
