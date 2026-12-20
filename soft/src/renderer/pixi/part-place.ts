import { PART, PARTS, SCREEN } from "#/config";

/** 左から index 番目のパートの左端の x。等間隔に並べ、全体を設計上の画面の中央に寄せる。 */
export function partLeft(index: number) {
  const pitch = PART.width + PART.gap;
  return (SCREEN.width - (pitch * PARTS.length - PART.gap)) / 2 + pitch * index;
}
