import { Assets, Container, Graphics, Text, type Renderer } from "pixi.js";
import kiwiMaru from "@fontsource/kiwi-maru/files/kiwi-maru-latin-500-normal.woff2";
import { COLORS, OUTLINE_WIDTH, SCREEN, START_PROMPT } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { fitToScreen } from "./fit";

// 絵本の文字に近い、筆の丸みが残る書体。英数字のぶんだけを読み込む。
const FONT = { family: "Kiwi Maru", weight: "500" } as const;

// 曲が始まる前に出す「ANY SOUND TO START」の札。誰かが音を出したら消える。
// 設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createStartPrompt(renderer: Renderer, state: ReadonlyPlayState) {
  // 書体が届く前に文字を作ると、既定の書体で描かれたまま直らないので、先に読み込む。
  await Assets.load({ src: kiwiMaru, data: { family: FONT.family, weights: [FONT.weight] } });

  const label = createLabel();
  const sign = new Container({ children: [createPlate(label), label] });
  sign.position.set(SCREEN.width / 2, START_PROMPT.y);
  sign.angle = START_PROMPT.tilt;

  const view = new Container({ children: [sign] });
  view.onRender = () => {
    sign.visible = state.hits.entries.length === 0;
  };

  fitToScreen(view, renderer);

  return view;
}

function createLabel() {
  const label = new Text({
    text: START_PROMPT.text,
    style: {
      fontFamily: FONT.family,
      fontSize: START_PROMPT.fontSize,
      fontWeight: FONT.weight,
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
