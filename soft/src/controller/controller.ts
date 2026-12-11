import { Application } from "pixi.js";
import { createScene } from "#/scene";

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
    // 不透明な canvas にする (透過だとブラウザ側の合成が余分にかかる)。色は play.tsx の下地と同じ紙色。
    background: 0xfbf3df,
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
