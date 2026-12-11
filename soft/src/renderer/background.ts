import { Assets, Sprite, type Texture } from "pixi.js";
import { TEXTURES } from "#/config";
import meadow from "#/assets/backgrounds/meadow.svg";

const { width: WIDTH, height: HEIGHT } = TEXTURES.background;

export type Background = {
  view: Sprite;
  /** 実際の画面を覆うように広げる。 */
  cover: (width: number, height: number) => void;
};

// 背景だけは設計上の画面に収めず、実際の画面の端まで広げる。
export async function createBackground(): Promise<Background> {
  const texture = await Assets.load<Texture>({
    src: meadow,
    data: { width: WIDTH, height: HEIGHT, resolution: TEXTURES.resolution },
  });
  const view = new Sprite(texture);
  // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
  view.anchor.set(0.5, 1);

  // はみ出したぶん (上か左右) は切れる。
  const cover = (width: number, height: number) => {
    view.scale.set(Math.max(width / WIDTH, height / HEIGHT));
    view.position.set(width / 2, height);
  };

  return { view, cover };
}
