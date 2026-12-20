import { Text } from "pixi.js";
import { COLORS, FONT_FAMILY, TEXTURES } from "#/config";

type OutlinedStyle = { fontSize: number; outlineWidth: number; fill?: number };

/** こげ茶で縁取った太い文字。fill を省くと紙色になる。文字の中心が原点。 */
export function createOutlinedText({ fontSize, outlineWidth, fill = COLORS.paper }: OutlinedStyle) {
  const text = createText(fontSize, fill);
  // 角を丸くつないで、やわらかい縁取りにする。
  text.style.stroke = { color: COLORS.ink, width: outlineWidth, join: "round" };
  return text;
}

/** 縁取りのない、こげ茶の文字。文字の中心が原点。 */
export function createInkText(fontSize: number) {
  return createText(fontSize, COLORS.ink);
}

/** 縁取りのない、fill の色の文字。文字の中心が原点。 */
export function createText(fontSize: number, fill: number) {
  const text = new Text({
    style: { fontFamily: FONT_FAMILY, fontSize, fontWeight: "bold", fill },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  text.anchor.set(0.5);
  return text;
}

/** 文字を書き、maxWidth を超えたら収まるまで縮める。 */
export function fitText(word: Text, text: string, maxWidth: number) {
  word.text = text;
  word.scale.set(1);
  word.scale.set(Math.min(1, maxWidth / word.width));
}
