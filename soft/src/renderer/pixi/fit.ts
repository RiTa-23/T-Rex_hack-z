import type { Container, Renderer } from "pixi.js";
import { placeOnScreen } from "#/renderer/pixi/screen-place";

// 設計上の画面 (FullHD) の座標で組んだ層を、実際の画面に合わせる。画面の大きさが変わるたびに合わせ直す。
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
