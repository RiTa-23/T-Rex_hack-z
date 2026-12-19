import { SCREEN } from "#/config";

// 設計上の画面を、実際の画面のどこにどの大きさで置くか。横は中央に置く。
// ふだんは縦がぴったり収まる大きさにする。4:3 のような縦に長い画面では両脇の表示が切れるので、
// SCREEN.safeWidth が入るまで縮める。縮めて余った高さは上に空け、キャラが背景の原っぱに立つよう下にそろえる。
// align が "middle" なら、余った高さを上下に分けて、縦も中央に置く。背景の絵を覆って出すリザルトで使う。
export function placeOnScreen(
  { width, height }: { width: number; height: number },
  align: "bottom" | "middle" = "bottom",
) {
  const scale = Math.min(height / SCREEN.height, width / SCREEN.safeWidth);
  const spare = height - SCREEN.height * scale;
  return {
    scale,
    x: (width - SCREEN.width * scale) / 2,
    y: align === "middle" ? spare / 2 : spare,
  };
}
