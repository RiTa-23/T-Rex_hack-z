import type { GraphicsContext } from "pixi.js";

// 手で書いたような、少しいびつな丸。同じ seed なら同じ形になる。

/** 原点を中心に、ペンでぐりっと書いた丸の道筋を足す。塗りや線は呼ぶ側で付ける。 */
export function handCircle(shape: GraphicsContext, radius: number, seed: number, y = 0) {
  const points = Array.from({ length: COUNT }, (_, index) => {
    const angle = (index / COUNT) * Math.PI * 2 + noise(seed, -1) * Math.PI * 2;
    const reach = radius * (1 + (noise(seed, index) - 0.5) * 2 * WOBBLE);
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach + y };
  });
  const between = (index: number) => {
    const [from, to] = [points[index % COUNT], points[(index + 1) % COUNT]];
    return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  };

  // 頂点と頂点のまん中を通る、なめらかな曲線でつなぐ。
  const start = between(COUNT - 1);
  shape.moveTo(start.x, start.y);
  for (const [index, point] of points.entries()) {
    const next = between(index);
    shape.quadraticCurveTo(point.x, point.y, next.x, next.y);
  }
  return shape.closePath();
}

/** 頂点の数。少ないほどいびつになる。 */
const COUNT = 9;
/** 半径のばらつき。曲線でつなぐと内側に寄るので、そのぶんも見込む。 */
const WOBBLE = 0.045;

/** 0 以上 1 未満の、seed と index で決まる値。 */
export function noise(seed: number, index: number) {
  const value = Math.sin(seed * 127.1 + index * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
