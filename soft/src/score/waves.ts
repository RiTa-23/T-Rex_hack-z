import { BACKGROUND } from "#/config";
import type { Scene } from "#/score/scenes";

/** 波 1 枚。heights は左から右への高さで、画面の下の端が 0、上の端が 1。alpha は塗りの濃さ。 */
export type WaveLayer = { heights: number[]; alpha: number };

// 場面の波を、奥から手前の順に並べる。どの波も、場面の音の大きさの並びをそのまま形にする。
// 形は、場面の中のいちばん小さいところから大きいところまでを、波 1 枚ぶんの高さいっぱいに広げる。
// 細かく上下する場面ほど枚数が増え、音の大きい場面ほど上まで届いて色が濃くなる。高さは、曲の中でいちばん音の大きい場面が reach に届く。
export function waveLayers({ wave, loud, rise, fine }: Scene): WaveLayer[] {
  if (wave.length === 0) return [];
  const { maxCount, reach, density } = BACKGROUND.wave;
  const lowest = Math.min(...wave);
  const swing = Math.max(...wave) - lowest || 1;
  const count = Math.max(1, Math.round(fine * maxCount));
  // 全部が重なるいちばん下で、濃さが loud * density になるようにする。
  const alpha = 1 - (1 - loud * density) ** (1 / count);
  return Array.from({ length: count }, (_, index) => {
    const layer = count - 1 - index;
    // 同じ形が縦にそろわないよう、1 枚ごとに横へずらす。
    const shift = Math.round((layer * wave.length) / count);
    return {
      heights: wave.map((_, step) => {
        const level = (wave[(step + shift) % wave.length] - lowest) / swing;
        return (rise * reach * (layer + level)) / count;
      }),
      alpha,
    };
  });
}

// 場面の波の色。色相は seed から決め、どの色相でも同じ明るさに見えるようにする。
// HSL の明るさをそろえるだけだと、黄色は明るく青は暗く見えて、黄色の波が紙に埋もれる。
export function waveColor({ seed }: Scene): number {
  const { saturation, brightness } = BACKGROUND.wave;
  const hue = seed % 360;
  let dark = 0;
  let light = 1;
  for (let round = 0; round < 20; round++) {
    const middle = (dark + light) / 2;
    if (brightnessOf(rgbOf(hue, saturation, middle)) < brightness) dark = middle;
    else light = middle;
  }
  const [red, green, blue] = rgbOf(hue, saturation, dark).map((level) => Math.round(level * 255));
  return (red << 16) | (green << 8) | blue;
}

// HSL から RGB へ。hue は 0 から 360、ほかは 0 から 1。
function rgbOf(hue: number, saturation: number, lightness: number): number[] {
  const spread = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((offset) => {
    const position = (offset + hue / 30) % 12;
    return lightness - spread * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  });
}

// 目に見える明るさ。緑は明るく、青は暗く見える。
function brightnessOf([red, green, blue]: number[]): number {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}
