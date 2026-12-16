import { Text } from "pixi.js";
import { COLORS, COUNTDOWN, FINISH, FONT_FAMILY, MESSAGE, TEXTURES } from "#/config";
import { currentPhase } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "#/renderer/pixi/easing";

// 曲が終わったことを知らせることば。曲が終わったら画面の中央にふくらんで出て揺れ、リザルトに替わるときに消える。
// 姿は state の時刻と段階の記録だけで決まるので、こちらでは何も覚えない。
export function createFinish(state: ReadonlyPlayState) {
  const word = new Text({
    text: FINISH.word,
    style: {
      fontFamily: FONT_FAMILY,
      fontSize: FINISH.fontSize,
      fontWeight: "bold",
      fill: COLORS.paper,
      // カウントダウンのことばと同じ縁取りにする。
      stroke: { color: COLORS.ink, width: COUNTDOWN.outlineWidth, join: "round" },
    },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  word.anchor.set(0.5);
  word.x = MESSAGE.x;
  word.visible = false;
  word.onRender = () => applyFinish(word, state);
  return word;
}

function applyFinish(word: Text, { now, phases }: ReadonlyPlayState) {
  const phase = currentPhase(phases, now);
  word.visible = phase?.value === "finished";
  if (!phase || !word.visible) return;

  const since = now - phase.time;
  const { pop: popping, bob } = FINISH;
  word.scale.set(pop(since / popping.popMs, popping.from, 1));
  word.y = MESSAGE.y + Math.sin((since / bob.periodMs) * Math.PI * 2) * bob.height;
}
