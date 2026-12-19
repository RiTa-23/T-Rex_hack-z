/** Pixi の数値の色を、CSS の #rrggbb に直す。パートの色のように、config の数値をそのまま HTML で使うときに。 */
export function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
