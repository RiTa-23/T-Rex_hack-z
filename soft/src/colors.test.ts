import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { COLORS } from "#/config";
import { cssColor } from "#/css-color";

// 色は styles.css (HTML の画面) と config/screen.ts (Pixi の画面) の両方に書いてある。片方だけ変えて、画面ごとに色がずれるのを防ぐ。
test("config の COLORS は、styles.css の色と同じ", () => {
  const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
  for (const [name, color] of Object.entries(COLORS)) {
    expect(css).toContain(`--color-${name}: ${cssColor(color)};`);
  }
});
