import { Assets, Sprite, type Texture } from "pixi.js";
import meadow from "#/assets/backgrounds/meadow.svg";
import type { StageLayout } from "./layout";

// 背景 SVG の viewBox と同じ大きさ。SVG 自体は寸法を持たないので、ラスタライズする大きさをこちらで決める。
const WIDTH = 1600;
const HEIGHT = 900;

// 背景の絵。絵を差し替えるときは SVG だけ直せば済む。
export class BackgroundRenderer {
  readonly view: Sprite;

  private constructor(texture: Texture) {
    this.view = new Sprite(texture);
    // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
    this.view.anchor.set(0.5, 1);
  }

  static async load() {
    const texture = await Assets.load<Texture>({
      src: meadow,
      data: { width: WIDTH, height: HEIGHT, resolution: 2 },
    });
    return new BackgroundRenderer(texture);
  }

  draw({ width, height }: StageLayout) {
    // 画面を覆う大きさまで拡大し、はみ出したぶん (上か左右) は切れる。
    this.view.scale.set(Math.max(width / WIDTH, height / HEIGHT));
    this.view.position.set(width / 2, height);
  }
}
