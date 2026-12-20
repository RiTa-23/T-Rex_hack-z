import { BACKGROUND, SCREEN } from "#/config";
import { ITEMS } from "#/score/items";
import type { Item } from "#/score/items/draw";
import type { Scene } from "#/score/scenes";
import { heightAt, hueOf, waveLayers } from "#/score/waves";

/**
 * 場面に置くアイテム 1 つ。along は左の端から右の端までの 0 から 1、foot は足もとの高さで、画面の下の端が 0、上の端が 1。
 * size は絵の 1 辺の長さで、画面の高さを 1 とした比。
 */
export type PlacedItem = { item: Item; along: number; foot: number; size: number };

// 場面に置くアイテムを決める。選び方も置き場所も場面の seed から決めるので、同じ曲の同じ場面はいつも同じ並びになる。
// アイテムは、場面の色相に近いものほど選ばれやすい。色相が世界の境目にある場面には、両どなりの世界のアイテムが混ざる。
// 置き場所は波の上。横は等間隔から少しずらし、どの波に乗せるかはばらばらにする。
export function placeItems(scene: Scene): PlacedItem[] {
  const layers = waveLayers(scene);
  if (layers.length === 0) return [];
  const { count, hueReach, jitter, bandScale, minSize, maxSize } = BACKGROUND.item;
  const random = randomOf(scene.seed);
  const hue = hueOf(scene);

  const pool = ITEMS.map((item) => {
    const apart = Math.abs(((item.hue - hue + 540) % 360) - 180);
    return { item, weight: Math.max(0, 1 - apart / hueReach) ** 2 };
  }).filter(({ weight }) => weight > 0);

  const band = (scene.rise * BACKGROUND.wave.reach) / layers.length;
  const size = Math.min(
    Math.max(band * bandScale, minSize / SCREEN.height),
    maxSize / SCREEN.height,
  );

  const placed: PlacedItem[] = [];
  for (let slot = 0; slot < count && pool.length > 0; slot++) {
    let pick = random() * pool.reduce((sum, { weight }) => sum + weight, 0);
    const index = pool.findIndex(({ weight }) => (pick -= weight) < 0);
    const [{ item }] = pool.splice(index < 0 ? pool.length - 1 : index, 1);

    const along = (slot + 0.5 + (random() - 0.5) * jitter) / count;
    // 画面の上にはみ出さない波だけに乗せる。どの波でもはみ出すなら、いちばん手前の波に乗せる。
    const feet = layers.map((layer) => heightAt(layer, along));
    const fitting = feet.filter((foot) => foot + size <= 1);
    const foot = fitting.length > 0 ? fitting[Math.floor(random() * fitting.length)] : feet.at(-1)!;
    placed.push({ item, along, foot, size });
  }
  return placed;
}

// seed から、0 以上 1 未満の数を順に出す (mulberry32)。
function randomOf(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
