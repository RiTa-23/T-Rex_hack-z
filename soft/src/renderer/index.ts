import { Application } from "pixi.js";
import { createBackground } from "./background";
import { createField, type Lane } from "./field";
import { computeLayout } from "./layout";

export type StageRenderer = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  destroy: () => void;
};

// 左から順のレーン。1 レーンに 1 キャラが対応する。
const LANES: readonly Lane[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

// プレイ画面の描画全体。pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
export async function createStageRenderer(host: HTMLElement): Promise<StageRenderer> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  // 奥から順に重ねる。
  const parts = await Promise.all([createBackground(), createField(LANES)]);
  app.stage.addChild(...parts.map((part) => part.view));

  const draw = () => {
    const layout = computeLayout(app.screen.width, app.screen.height, LANES.length);
    for (const part of parts) part.draw(layout);
  };
  draw();
  app.renderer.on("resize", draw);

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => app.destroy(true, { children: true }),
  };
}
