import { FONT } from "#/config";
import jiyucho from "#/assets/fonts/jiyucho-kana.woff2";

let loading: Promise<void> | undefined;

// 文字の書体を読み込む。canvas は書体が届く前に描くと代わりの書体のまま残るので、文字を作る前に待つ。
// 何度呼んでも読み込みは 1 回だけ。
export function loadFont() {
  loading ??= load();
  return loading;
}

async function load() {
  // 太さは 1 つしかない書体。太字の指定でもこの書体がそのまま使われるよう、太さの範囲を全部にする。
  // こうしないと、ブラウザが線をずらして重ねた偽の太字で描く。
  const face = new FontFace(FONT.name, `url(${jiyucho})`, { weight: "100 900" });
  try {
    document.fonts.add(await face.load());
  } catch (error) {
    // 読み込めなくても遊べるよう、端末の書体で続ける。
    console.warn("書体を読み込めませんでした。端末の書体で表示します。", error);
  }
}
