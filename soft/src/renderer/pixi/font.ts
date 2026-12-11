// 太さは config の FONT.weight と揃える。
import "@fontsource/zen-maru-gothic/700.css";
import { FONT } from "#/config";

// text に出てくる文字のぶんの書体を読み込む。
// 書体が届く前に Text を作ると、既定の書体で描かれたまま直らないので、Text を作る前に呼ぶ。
// 上の CSS は書体を細かい束に分けて宣言していて、text に出てくる文字の束だけが読み込まれる。
export async function loadFont(text: string) {
  await document.fonts.load(`${FONT.weight} 1em "${FONT.family}"`, text);
}
