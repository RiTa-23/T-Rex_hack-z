import type { Text } from "pixi.js";
import { COMBO, PART, POINTS, type Part } from "#/config";
import { phaseAt } from "#/controller/phase";
import { tallyPart } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "#/renderer/pixi/easing";
import { createOutlinedText } from "#/renderer/pixi/text";

// いま続いているコンボの数。キャラの足元に出す。左上を原点に、パート 1 つぶんの幅で描く。
// 数が増えるたびにふくらみ、ボーナスが上がる節目では大きくふくらむ。途切れたら消える。
// パートごとの成績はリザルトに出さないので、リザルトが出たら続いていても消す。
// 姿は state の時刻と判定の記録だけで決まるので、こちらでは何も覚えない。
export function createCombo(part: Part, state: ReadonlyPlayState) {
  const word = createOutlinedText({ ...COMBO, fill: part.color });
  word.position.set(PART.width / 2, COMBO.y);
  word.onRender = () => applyCombo(word, part, state);
  return word;
}

function applyCombo(word: Text, part: Part, state: ReadonlyPlayState) {
  const { combo, comboAt } = tallyPart(state, part.id);
  const isResult = phaseAt(state.phases, state.now) === "result";
  word.visible = !isResult && combo >= COMBO.showFrom;
  if (comboAt === undefined || !word.visible) return;

  word.text = `${combo}${COMBO.suffix}`;
  const { popMs, from } = COMBO.pop;
  const isMilestone = combo % POINTS.comboBonus.every === 0;
  word.scale.set(pop((state.now - comboAt) / popMs, isMilestone ? from.milestone : from.normal, 1));
}
