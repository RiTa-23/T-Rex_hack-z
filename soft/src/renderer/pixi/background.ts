import { Graphics, type Renderer } from "pixi.js";
import { BACKGROUND } from "#/config";

// 背景の層。楽譜を載せる白い紙。設計上の画面に収めず、実際の画面の端まで広げる。
export function createBackground(renderer: Renderer) {
  const view = new Graphics();

  const fit = () => {
    const { width, height } = renderer.screen;
    view.clear().rect(0, 0, width, height).fill({ color: BACKGROUND.paper });
  };

  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  return view;
}
