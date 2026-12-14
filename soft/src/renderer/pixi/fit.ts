import type { Container, Renderer } from "pixi.js";
import { SCREEN } from "#/config";

// 設計上の画面 (FullHD) の座標で組んだ層を、実際の画面に合わせる。
// 縦がぴったり収まるように拡大縮小し、横は中央に置く。画面の大きさが変わるたびに合わせ直す。
export function fitToScreen(view: Container, renderer: Renderer) {
  const fit = () => {
    const { width, height } = renderer.screen;
    const scale = height / SCREEN.height;
    view.scale.set(scale);
    view.x = (width - SCREEN.width * scale) / 2;
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));
}
