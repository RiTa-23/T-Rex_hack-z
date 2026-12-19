// 色相から色を作る。どの色相でも、同じ明るさに見える色にする。
// HSL の明るさをそろえるだけだと、黄色は明るく青は暗く見えて、黄色が紙に埋もれる。

/** hue は度 (360 で一周)。saturation はあざやかさ、brightness は見た目の明るさで、どちらも 0 から 1。#rrggbb で返す。 */
export function colorOf(hue: number, saturation: number, brightness: number): string {
  let dark = 0;
  let light = 1;
  for (let round = 0; round < 20; round++) {
    const middle = (dark + light) / 2;
    if (brightnessOf(rgbOf(hue, saturation, middle)) < brightness) dark = middle;
    else light = middle;
  }
  const channels = rgbOf(hue, saturation, dark).map((level) =>
    Math.round(level * 255)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${channels.join("")}`;
}

/** その色相の、いちばんあざやかな色。RGB を 0 から 1 で返す。 */
export function pureColorOf(hue: number): number[] {
  return rgbOf(hue, 1, 0.5);
}

/** 目に見える明るさ。緑は明るく、青は暗く見える。RGB は 0 から 1。 */
export function brightnessOf([red, green, blue]: number[]): number {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

// HSL から RGB へ。hue は度、ほかは 0 から 1。
function rgbOf(hue: number, saturation: number, lightness: number): number[] {
  const turn = ((hue % 360) + 360) % 360;
  const spread = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((offset) => {
    const position = (offset + turn / 30) % 12;
    return lightness - spread * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  });
}
