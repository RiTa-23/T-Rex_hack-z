import { Assets, Sprite, type Texture } from "pixi.js";
import { SCREEN, TEXTURES } from "#/config";
import meadow from "#/assets/backgrounds/meadow.svg";

// 設計上の画面いっぱいに貼る背景の絵。
export async function createBackground(): Promise<Sprite> {
  const texture = await Assets.load<Texture>({
    src: meadow,
    data: { ...TEXTURES.background, resolution: TEXTURES.resolution },
  });
  const view = new Sprite(texture);
  view.setSize(SCREEN.width, SCREEN.height);

  return view;
}
