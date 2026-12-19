import type { Container, Renderer } from "pixi.js";
import { placeOnScreen } from "#/renderer/pixi/screen-place";

// 設計上の画面 (FullHD) の座標で組んだ層を、実際の画面に合わせる。画面の大きさが変わるたびに合わせ直す。
// 縦に余ったときは下にそろえる。align が "middle" なら縦も中央に置く。
export function fitToScreen(
  view: Container,
  renderer: Renderer,
  align: "bottom" | "middle" = "bottom",
) {
  const fit = () => {
    const { scale, x, y } = placeOnScreen(renderer.screen, align);
    view.scale.set(scale);
    view.position.set(x, y);
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));
}
