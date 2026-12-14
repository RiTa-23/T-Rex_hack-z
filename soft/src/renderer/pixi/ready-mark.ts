import { Container, Graphics, Text } from "pixi.js";
import {
  COLORS,
  FONT_FAMILY,
  LANE,
  MESSAGE,
  OUTLINE_WIDTH,
  PART,
  READY_MARK,
  TEXTURES,
  type Part,
} from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import { readyTimes } from "#/controller/ready";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "./easing";

// 準備ができたパートの印。レセプターに重ねる。左上を原点に、パート 1 つぶんの幅で描く。
// 待っているあいだは、準備ができた時刻からふくらんで出る。カウントダウンが始まったら札と一緒に消える。
// 姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
export function createReadyMark(part: Part, state: ReadonlyPlayState) {
  const view = createMark(part.color);
  view.onRender = () => applyMark(view, part, state);
  return view;
}

function applyMark(view: Container, part: Part, state: ReadonlyPlayState) {
  const { now, phases } = state;
  const countdown = latestPhaseOf(phases, "countdown", now);

  // カウントダウンが始まったあと。全パートの準備ができているので、どの印も出たまま札と同じ長さで消える。
  // 演奏が始まっても、消え始めはカウントダウンの始まりのまま変えない。
  if (countdown) {
    const ratio = Math.min(1, (now - countdown.time) / MESSAGE.start.fadeMs);
    view.visible = ratio < 1;
    view.alpha = 1 - ratio;
    view.scale.set(1);
    return;
  }

  const readyAt = readyTimes(state, now).get(part.id);
  view.visible = readyAt !== undefined;
  if (readyAt === undefined) return;
  const { from, popMs } = READY_MARK.pop;
  view.alpha = 1;
  view.scale.set(pop((now - readyAt) / popMs, from, 1));
}

// パートの色で塗った丸に、こげ茶のことばを書いたもの。レセプターの内側の輪にちょうど重なる。
function createMark(color: number) {
  const { ringRadius, ringWidth } = LANE.receptor;
  const disc = new Graphics()
    .circle(0, 0, ringRadius + ringWidth / 2)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  const word = new Text({
    text: READY_MARK.word,
    style: {
      fontFamily: FONT_FAMILY,
      fontSize: READY_MARK.fontSize,
      fontWeight: "bold",
      fill: COLORS.ink,
    },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  word.anchor.set(0.5);

  const view = new Container({ children: [disc, word] });
  view.position.set(PART.width / 2, LANE.receptor.y);
  return view;
}
