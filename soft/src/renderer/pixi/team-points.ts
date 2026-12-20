import { Container, Graphics, type GraphicsContext, type Text } from "pixi.js";
import { currentPower } from "#/cheer/gauge";
import { CHEER_POWER, COLORS, MESSAGE, TEAM_POINTS } from "#/config";
import { phaseAt } from "#/controller/phase";
import { teamPoints } from "#/controller/points";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createSoftShadow } from "#/renderer/pixi/soft-shadow";
import { createInkText, createText } from "#/renderer/pixi/text";

// 演奏中に画面の上に出す、チーム全体の点数。パートごとの点数は、あえて出さない。
// 演奏が始まったら出し、リザルトが出たら、同じ点数をそちらに任せて消える。
// 絵本から浮いた白い札に書く。点数の数字だけ、リザルトと同じ朱色にする。おうえんパワーが出ているあいだは、札が金色になる。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createTeamPoints(state: ReadonlyPlayState) {
  const { width, height } = TEAM_POINTS.panel;
  const trace = (shape: GraphicsContext) =>
    shape.roundRect(-width / 2, -height / 2, width, height, height / 2);
  const card = new Graphics().roundRect(-width / 2, -height / 2, width, height, height / 2).fill({
    color: 0xffffff,
  });
  const label = createInkText(TEAM_POINTS.fontSize);
  label.text = TEAM_POINTS.label;
  const points = createText(TEAM_POINTS.fontSize, COLORS.accent);
  const unit = createInkText(TEAM_POINTS.fontSize);
  unit.text = TEAM_POINTS.unit;
  const words = [label, points, unit];
  const view = new Container({ children: [createSoftShadow(trace), card, ...words] });
  view.position.set(MESSAGE.x, TEAM_POINTS.y);
  view.onRender = () => {
    const phase = phaseAt(state.phases, state.now);
    view.visible = phase === "playing" || phase === "finished";
    if (!view.visible) return;
    card.tint = currentPower(state) ? CHEER_POWER.color : COLORS.white;
    points.text = String(teamPoints(state));
    lineUp(words);
  };
  return view;
}

// ことばを左から順に、全体がまんなかに来るように並べる。どれも文字の中心が原点。
function lineUp(words: Text[]) {
  const gaps = [TEAM_POINTS.gap, 0];
  const total = words.reduce((sum, word, index) => sum + word.width + (gaps[index] ?? 0), 0);
  let left = -total / 2;
  for (const [index, word] of words.entries()) {
    word.x = left + word.width / 2;
    left += word.width + (gaps[index] ?? 0);
  }
}
