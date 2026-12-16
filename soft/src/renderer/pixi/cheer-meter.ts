import { Container, Graphics } from "pixi.js";
import { cheerRatio, type CheerTally } from "#/cheer/protocol";
import { CHEER_METER, COLORS, OUTLINE_WIDTH } from "#/config";
import { phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { easeOut, lerp } from "#/renderer/pixi/easing";
import { createOutlinedText } from "#/renderer/pixi/text";
import type { ITimelineEntry } from "#/timeline/timeline";

// 会場の応援。参加している人数と、応援の量 (振っている人のうち、テンポに合っている人の割合) の棒。
// 誰も参加していなければ出さない。リザルトが出たら、ほかの演奏中の表示と一緒に消す。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createCheerMeter(state: ReadonlyPlayState) {
  const { x, y, bar, label } = CHEER_METER;
  const count = createOutlinedText(label);
  const back = new Graphics()
    .roundRect(-bar.width / 2, 0, bar.width, bar.height, bar.height / 2)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  back.y = bar.y;

  // 満タンの棒を、量に応じた幅の窓から見せる。縮めて描くと、端の丸みがつぶれる。
  const fill = new Graphics()
    .roundRect(-bar.width / 2, 0, bar.width, bar.height, bar.height / 2)
    .fill({ color: bar.color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  fill.y = bar.y;
  const edge = OUTLINE_WIDTH;
  const mask = new Graphics()
    .rect(0, -edge, bar.width + edge * 2, bar.height + edge * 2)
    .fill({ color: COLORS.ink });
  mask.position.set(-bar.width / 2 - edge, bar.y);
  fill.mask = mask;

  const view = new Container({ children: [back, fill, mask, count] });
  view.position.set(x, y);
  view.onRender = () => {
    const [before, latest] = latestTwo(state);
    const audience = latest?.value.audience ?? 0;
    view.visible = audience > 0 && phaseAt(state.phases, state.now) !== "result";
    if (!latest || !view.visible) return;

    count.text = `${label.text} ${audience}${label.unit}`;
    // 集計は 1 秒ごとに飛び飛びで届くので、前の量からなめらかに動かす。
    const progress = easeOut(Math.min(1, (state.now - latest.time) / bar.moveMs));
    mask.scale.x = lerp(before ? cheerRatio(before.value) : 0, cheerRatio(latest.value), progress);
  };
  return view;
}

function latestTwo({
  cheers,
}: ReadonlyPlayState): [
  ITimelineEntry<CheerTally> | undefined,
  ITimelineEntry<CheerTally> | undefined,
] {
  return [cheers.entries.at(-2), cheers.entries.at(-1)];
}
