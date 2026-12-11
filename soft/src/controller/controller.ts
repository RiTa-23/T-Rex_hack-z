import { Application } from "pixi.js";
import { COLORS } from "#/config";
import { createScene } from "#/renderer/scene";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  destroy: () => void;
};

// プレイ画面の制御。Application (canvas・ループ・リサイズ) はここが持ち、Scene には描くものだけを任せる。
// pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
export async function createController(host: HTMLElement): Promise<Controller> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: COLORS.paper,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const scene = await createScene();
  app.stage.addChild(scene.view);

  const resize = () => scene.resize(app.screen.width, app.screen.height);
  resize();
  app.renderer.on("resize", resize);

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => app.destroy(true, { children: true }),
  };
}
