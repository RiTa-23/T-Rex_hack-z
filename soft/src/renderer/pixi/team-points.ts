import type { Text } from "pixi.js";
import { currentPower } from "#/cheer/gauge";
import { CHEER_POWER, COLORS, MESSAGE, TEAM_POINTS } from "#/config";
import { phaseAt } from "#/controller/phase";
import { teamPoints } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createOutlinedText } from "#/renderer/pixi/text";

// 演奏中に画面の上に出す、チーム全体の点数。パートごとの点数は、あえて出さない。
// 演奏が始まったら出し、リザルトが出たら、同じ点数をそちらに任せて消える。
// おうえんパワーが出ているあいだは金色になる。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createTeamPoints(state: ReadonlyPlayState) {
  const word = createOutlinedText(TEAM_POINTS);
  word.position.set(MESSAGE.x, TEAM_POINTS.y);
  word.onRender = () => applyTeamPoints(word, state);
  return word;
}

function applyTeamPoints(word: Text, state: ReadonlyPlayState) {
  const phase = phaseAt(state.phases, state.now);
  word.visible = phase === "playing" || phase === "finished";
  if (!word.visible) return;
  word.style.fill = currentPower(state) ? CHEER_POWER.color : COLORS.paper;
  word.text = `${TEAM_POINTS.label} ${teamPoints(state)}${TEAM_POINTS.unit}`;
}
