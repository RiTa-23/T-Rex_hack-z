import { Assets, Sprite, type Texture } from "pixi.js";
import meadow from "#/assets/backgrounds/meadow.svg";
import type { ScenePart } from "./layout";

// 背景 SVG の viewBox と同じ大きさ。SVG 自体は寸法を持たないので、ラスタライズする大きさをこちらで決める。
const WIDTH = 1600;
const HEIGHT = 900;

// 背景の絵。絵を差し替えるときは SVG だけ直せば済む。
export async function createBackground(): Promise<ScenePart> {
  const texture = await Assets.load<Texture>({
    src: meadow,
    data: { width: WIDTH, height: HEIGHT, resolution: 2 },
  });
  const view = new Sprite(texture);
  // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
  view.anchor.set(0.5, 1);

  return {
    view,
    draw({ width, height }) {
      // 画面を覆う大きさまで拡大し、はみ出したぶん (上か左右) は切れる。
      view.scale.set(Math.max(width / WIDTH, height / HEIGHT));
      view.position.set(width / 2, height);
    },
  };
}
