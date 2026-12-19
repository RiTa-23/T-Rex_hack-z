import { COLORS } from "#/config";

// HTML の画面で使う色。値は config の COLORS から取り、ここでは CSS の書き方に直すだけ。
// styles.css からは、__root.tsx が入れる --ink などの変数で同じ色を使う。

/** Pixi の数値の色を、CSS の #rrggbb に直す。 */
export function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

export const INK = cssColor(COLORS.ink);
export const PAPER = cssColor(COLORS.paper);
export const WHITE = cssColor(COLORS.white);
export const ACCENT = cssColor(COLORS.accent);
export const GOLD = cssColor(COLORS.gold);

/** styles.css に渡す変数。html 要素の style に入れる。 */
export const COLOR_VARIABLES = {
  "--ink": INK,
  "--paper": PAPER,
  "--white": WHITE,
  "--accent": ACCENT,
  "--gold": GOLD,
} as Record<string, string>;
