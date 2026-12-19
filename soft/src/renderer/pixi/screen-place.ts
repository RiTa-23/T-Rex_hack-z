import { SCREEN } from "#/config";

// 設計上の画面を、実際の画面のどこにどの大きさで置くか。横は中央に置く。
// ふだんは縦がぴったり収まる大きさにする。4:3 のような縦に長い画面では両脇の表示が切れるので、
// SCREEN.safeWidth が入るまで縮める。縮めて余った高さは上に空け、キャラが背景の原っぱに立つよう下にそろえる。
export function placeOnScreen({ width, height }: { width: number; height: number }) {
  const scale = Math.min(height / SCREEN.height, width / SCREEN.safeWidth);
  return {
    scale,
    x: (width - SCREEN.width * scale) / 2,
    y: height - SCREEN.height * scale,
  };
}

// 実際の画面に見えている範囲を、設計上の画面の座標で返す。
// 横長の画面では左右が、縦に長い画面では上が、設計上の画面より外まで見える。画面の端まで塗るものは、この範囲を塗る。
export function visibleArea(screen: { width: number; height: number }) {
  const { scale, x, y } = placeOnScreen(screen);
  return {
    x: -x / scale,
    y: -y / scale,
    width: screen.width / scale,
    height: screen.height / scale,
  };
}
