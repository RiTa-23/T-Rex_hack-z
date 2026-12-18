import { Container, Graphics } from "pixi.js";
import { cheerGauge, currentPower } from "#/cheer/gauge";
import { CHEER_METER, CHEER_POWER, COLORS, OUTLINE_WIDTH } from "#/config";
import { phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createCheerLights } from "#/renderer/pixi/cheer-lights";
import { showsRanking } from "#/renderer/pixi/cheer-ranking";
import { createOutlinedText } from "#/renderer/pixi/text";

// 会場の応援。上から、参加している人数、たまったゲージ、1 人 1 つの丸を出す。
// ランキング (cheer-ranking) が出ているあいだは、丸をその下にずらす。
// おうえんパワーが出ているあいだは、ゲージが金色になって残り時間を表す。
// 誰も参加していなければ出さない。リザルトが出たら、ほかの演奏中の表示と一緒に消す。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createCheerMeter(state: ReadonlyPlayState) {
  const { x, y, label, gauge, lights: frame } = CHEER_METER;
  const count = createOutlinedText(label);
  const back = createBar(COLORS.paper);
  const fill = createBar(gauge.color);
  const powered = createBar(CHEER_POWER.color);

  // 満タンの棒を、たまったぶんの幅の窓から見せる。縮めて描くと、端の丸みがつぶれる。
  const edge = OUTLINE_WIDTH;
  const mask = new Graphics()
    .rect(0, -edge, gauge.width + edge * 2, gauge.height + edge * 2)
    .fill({ color: COLORS.ink });
  mask.position.set(-gauge.width / 2 - edge, gauge.y);
  const filled = new Container({ children: [fill, powered] });
  filled.mask = mask;

  const lights = createCheerLights(state);

  const view = new Container({ children: [back, filled, mask, count, lights] });
  view.position.set(x, y);
  view.onRender = () => {
    const audience = state.cheers.entries.at(-1)?.value.audience ?? 0;
    view.visible = audience > 0 && phaseAt(state.phases, state.now) !== "result";
    if (!view.visible) return;
    count.text = `${label.text} ${audience}${label.unit}`;
    count.scale.set(Math.min(1, label.maxWidth / count.getLocalBounds().width));
    lights.y = showsRanking(state) ? frame.belowRanking : frame.y;
    powered.visible = currentPower(state) !== undefined;
    mask.scale.x = cheerGauge(state);
  };
  return view;
}

function createBar(color: number) {
  const { width, height, y } = CHEER_METER.gauge;
  const bar = new Graphics()
    .roundRect(-width / 2, 0, width, height, height / 2)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  bar.y = y;
  return bar;
}
