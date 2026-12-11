import { Application } from "pixi.js";
import { BackgroundRenderer } from "./background";
import { FieldRenderer, type Lane } from "./field";
import { computeLayout } from "./layout";

export type { Lane };

// 左から順のレーン。1 レーンに 1 キャラが対応する。
const LANES: readonly Lane[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

// プレイ画面の描画全体。pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
export class StageRenderer {
  private constructor(
    private readonly app: Application,
    private readonly background: BackgroundRenderer,
    private readonly field: FieldRenderer,
  ) {
    app.stage.addChild(background.view, field.view);
    this.layout();
    app.renderer.on("resize", this.layout);
  }

  /** 準備だけ行う。canvas を画面に出すのは mount。 */
  static async create(host: HTMLElement) {
    const app = new Application();
    await app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio,
    });
    const [background, field] = await Promise.all([
      BackgroundRenderer.load(),
      FieldRenderer.load(LANES),
    ]);
    return new StageRenderer(app, background, field);
  }

  mount(host: HTMLElement) {
    host.appendChild(this.app.canvas);
  }

  destroy() {
    this.app.destroy(true, { children: true });
  }

  private layout = () => {
    const { width, height } = this.app.screen;
    const layout = computeLayout(width, height, LANES.length);
    this.background.draw(layout);
    this.field.draw(layout);
  };
}
