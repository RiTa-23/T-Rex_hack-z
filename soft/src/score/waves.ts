import { BACKGROUND } from "#/config";
import { colorOf } from "#/score/color";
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

/** 場面の色相。度で、seed から決める。 */
export function hueOf({ seed }: Scene): number {
  return seed % 360;
}

/** 場面の波の色。#rrggbb。 */
export function waveColor(scene: Scene): string {
  const { saturation, brightness } = BACKGROUND.wave;
  return colorOf(hueOf(scene), saturation, brightness);
}

/** 波 1 枚の、左の端から along (0 から 1) のところの高さ。点と点のあいだは、まっすぐつなぐ。 */
export function heightAt({ heights }: WaveLayer, along: number): number {
  const position = Math.min(Math.max(along, 0), 1) * (heights.length - 1);
  const from = Math.floor(position);
  const to = Math.min(from + 1, heights.length - 1);
  return heights[from] + (heights[to] - heights[from]) * (position - from);
}
