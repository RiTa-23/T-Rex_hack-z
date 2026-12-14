import { Container, Text } from "pixi.js";
import { COLORS, COUNTDOWN, COUNTDOWN_MS, FONT_FAMILY, MESSAGE, TEXTURES } from "#/config";
import { currentPhase, type Phase } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { IReadonlyTimeline } from "#/timeline/timeline";
import { pop } from "./easing";

// 始まる合図。全パートの準備がそろったら、画面の中央に「3、2、1、スタート!」を 1 つずつ出す。
// 最後のことばは、演奏が始まってから出す。
// 姿は state の時刻と段階の記録だけで決まるので、こちらでは何も覚えない。
export function createCountdown(state: ReadonlyPlayState) {
  const last = COUNTDOWN.words.length - 1;
  const words = COUNTDOWN.words.map((text, index) => createWord(text, index === last));
  const view = new Container({ children: words });
  view.position.set(MESSAGE.x, MESSAGE.y);
  view.onRender = () => applyCountdown(words, state);
  return view;
}

function applyCountdown(words: Text[], { now, phases }: ReadonlyPlayState) {
  const step = countdownStep(phases, now);
  for (const [index, word] of words.entries()) {
    word.visible = index === step?.index;
    if (!step || !word.visible) continue;

    const { pop: popping, fadeFrom } = COUNTDOWN;
    word.scale.set(pop(step.ratio, popping.from, popping.until));
    word.alpha = step.ratio < fadeFrom ? 1 : 1 - (step.ratio - fadeFrom) / (1 - fadeFrom);
  }
}

// now の時点で出していることばの番号と、そのことばを出している時間のうちどこまで進んだか (0 から 1)。
// 何も出していなければ undefined。
function countdownStep(phases: IReadonlyTimeline<Phase>, now: number) {
  const phase = currentPhase(phases, now);
  if (!phase) return undefined;

  // カウントダウンを始めてからのミリ秒。演奏はカウントダウンを始めてから COUNTDOWN_MS 後に始まる。
  const since = now - phase.time + (phase.value === "playing" ? COUNTDOWN_MS : 0);
  const index = Math.floor(since / COUNTDOWN.stepMs);
  if (index >= COUNTDOWN.words.length) return undefined;
  return { index, ratio: (since - index * COUNTDOWN.stepMs) / COUNTDOWN.stepMs };
}

// 紙色の太い文字を、こげ茶で縁取ったもの。文字の中心が原点。
function createWord(text: string, isLast: boolean) {
  const word = new Text({
    text,
    style: {
      fontFamily: FONT_FAMILY,
      fontSize: isLast ? COUNTDOWN.fontSize.last : COUNTDOWN.fontSize.count,
      fontWeight: "bold",
      fill: COLORS.paper,
      // 角を丸くつないで、やわらかい縁取りにする。
      stroke: { color: COLORS.ink, width: COUNTDOWN.outlineWidth, join: "round" },
    },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  word.anchor.set(0.5);
  word.visible = false;
  return word;
}
