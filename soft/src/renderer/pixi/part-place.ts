import { PART, PARTS, SCREEN } from "#/config";

/** 左から index 番目のパートの左端の x。等間隔に並べ、全体を設計上の画面の中央に寄せる。 */
export function partLeft(index: number) {
  const pitch = PART.width + PART.gap;
  return (SCREEN.width - (pitch * PARTS.length - PART.gap)) / 2 + pitch * index;
}

/** 設計上の画面の x にあるパートが、左から何番目か。レーンの間の真ん中を境目にし、両端の外は端のパートにする。 */
export function partIndexAt(x: number) {
  const pitch = PART.width + PART.gap;
  const index = Math.floor((x - partLeft(0) + PART.gap / 2) / pitch);
  return Math.min(Math.max(index, 0), PARTS.length - 1);
}
