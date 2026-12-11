import { Container } from "pixi.js";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけで、Application は持たない。
export async function createScene() {
  const layers = await Promise.all([createBackground(), createParts()]);
  const view = new Container({ children: layers.map((layer) => layer.view) });

  const resize = (width: number, height: number) => {
    for (const layer of layers) layer.resize(width, height);
  };

  return { view, resize };
}
