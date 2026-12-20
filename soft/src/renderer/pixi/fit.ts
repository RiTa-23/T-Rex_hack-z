import type { Container, Renderer } from "pixi.js";
import { placeOnScreen, visibleArea } from "#/renderer/pixi/screen-place";

// 設計上の画面 (FullHD) と実際の画面の合わせ方。置き方の計算は screen-place.ts にあり、ここはそれを Pixi の層に当てる。
// 合わせるのは scene.ts の 1 か所だけ。各層は設計上の画面の座標で組み、画面の大きさを気にしない。

/** 設計上の画面の座標で組んだ層を、実際の画面に合わせる。画面の大きさが変わるたびに合わせ直す。 */
export function fitToScreen(view: Container, renderer: Renderer) {
  const fit = () => {
    const { scale, x, y } = placeOnScreen(renderer.screen);
    view.scale.set(scale);
    view.position.set(x, y);
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));
}

/** 実際の画面に見えている範囲。設計上の画面の座標。 */
export type ScreenArea = ReturnType<typeof visibleArea>;

/**
 * 画面の端まで塗る層 (背景など) のために、見えている範囲を設計上の画面の座標で渡す。
 * すぐに 1 回呼び、画面の大きさが変わるたびに呼び直す。view は fitToScreen で合わせた層の中に置く。
 */
export function coverScreen(view: Container, renderer: Renderer, draw: (area: ScreenArea) => void) {
  const fit = () => draw(visibleArea(renderer.screen));

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));
}
