import { Assets, Sprite, type Texture } from "pixi.js";
import { TEXTURES } from "#/config";
import meadow from "#/assets/backgrounds/meadow.svg";

const { width: WIDTH, height: HEIGHT } = TEXTURES.background;

// 背景の層。設計上の画面に収めず、実際の画面の端まで広げる。
export async function createBackground() {
  const texture = await Assets.load<Texture>({
    src: meadow,
    data: { width: WIDTH, height: HEIGHT, resolution: TEXTURES.resolution },
  });
  const view = new Sprite(texture);
  // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
  view.anchor.set(0.5, 1);

  // 毎フレーム、いまの画面を覆う大きさに合わせる。はみ出したぶん (上か左右) は切れる。
  view.onRender = ({ screen }) => {
    view.scale.set(Math.max(screen.width / WIDTH, screen.height / HEIGHT));
    view.position.set(screen.width / 2, screen.height);
  };

  return view;
}
