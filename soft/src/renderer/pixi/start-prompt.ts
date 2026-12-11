import { Container, Graphics, Text, type Renderer } from "pixi.js";
import { COLORS, OUTLINE_WIDTH, SCREEN, START_PROMPT } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";
import { fitToScreen } from "./fit";

// 曲が始まる前に出す「ANY SOUND TO START」の札。誰かが音を出したら消える。
// 設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export function createStartPrompt(renderer: Renderer, state: ReadonlyPlayState) {
  const label = createLabel();
  const sign = new Container({ children: [createPlate(label), label] });
  sign.position.set(SCREEN.width / 2, START_PROMPT.y);

  const view = new Container({ children: [sign] });
  view.onRender = () => {
    sign.visible = state.hits.entries.length === 0;
    sign.alpha = blinkAlpha(state.now);
  };

  fitToScreen(view, renderer);

  return view;
}

function createLabel() {
  const label = new Text({
    text: START_PROMPT.text,
    style: {
      fontFamily: "system-ui, sans-serif",
      fontSize: START_PROMPT.fontSize,
      fontWeight: "900",
      letterSpacing: START_PROMPT.letterSpacing,
      fill: COLORS.ink,
    },
  });
  label.anchor.set(0.5);
  return label;
}

// 文字がレーンや背景に埋もれないよう、後ろに敷く紙色の札。
function createPlate(label: Text) {
  const { x: paddingX, y: paddingY } = START_PROMPT.padding;
  const width = label.width + paddingX * 2;
  const height = label.height + paddingY * 2;
  return new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, height / 2)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
}

// 待っていることが伝わるよう、ゆっくり明滅させる。
function blinkAlpha(now: number) {
  const wave = (1 + Math.cos((now / START_PROMPT.blinkMs) * Math.PI * 2)) / 2;
  return START_PROMPT.minAlpha + (1 - START_PROMPT.minAlpha) * wave;
}
