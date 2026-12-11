import { Application } from "pixi.js";
import { createStageRenderer } from "#/renderer";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  destroy: () => void;
};

// プレイ画面の制御。Application (canvas・ループ・リサイズ) はここが持ち、Renderer には描くものだけを任せる。
// pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
export async function createController(host: HTMLElement): Promise<Controller> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const renderer = await createStageRenderer();
  app.stage.addChild(renderer.view);

  const resize = () => renderer.resize(app.screen.width, app.screen.height);
  resize();
  app.renderer.on("resize", resize);

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => app.destroy(true, { children: true }),
  };
}
