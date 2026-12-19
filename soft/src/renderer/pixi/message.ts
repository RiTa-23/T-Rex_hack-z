import { Container, Graphics, Text, type Renderer } from "pixi.js";
import type { JoinCodeSwitch } from "#/cheer/qr-mode";
import { COLORS, FONT_FAMILY, MESSAGE, OUTLINE_WIDTH, TEXTURES } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createCheerMeter } from "#/renderer/pixi/cheer-meter";
import { createPowerWord } from "#/renderer/pixi/cheer-power";
import { createCheerRanking, createResultRanking } from "#/renderer/pixi/cheer-ranking";
import { createJoinCode } from "#/renderer/pixi/join-code";
import { createNowPlaying } from "#/renderer/pixi/now-playing";
import { creditOf, type Song } from "#/score/chart";
import { createCountdown } from "./countdown";
import { easeOut } from "./easing";
import { createFinish } from "#/renderer/pixi/finish";
import { fitToScreen } from "./fit";
import { createResult } from "#/renderer/pixi/result";
import { createTeamPoints } from "#/renderer/pixi/team-points";
import { createOutlinedText } from "#/renderer/pixi/text";

// 案内の文字の層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
// 準備を待つあいだの札、始まる合図、演奏中のチームの点数、遊んでいる曲、会場の応援とランキングと参加用の QR、曲が終わった知らせ、リザルトを出す。
// song は遊んでいる曲。準備を待つあいだの札の下と、左上の札に名前と作者を書く。joinCode は、QR を出すかどうか。
export function createMessages(
  renderer: Renderer,
  state: ReadonlyPlayState,
  joinUrl: string,
  song: Song,
  joinCode: JoinCodeSwitch,
) {
  const view = new Container({
    children: [
      // 人数が多いと丸が案内の札まで広がるので、札の後ろに置く。
      createCheerMeter(state),
      createCheerRanking(state),
      createJoinCode(state, joinUrl, joinCode),
      createNowPlaying(state, song),
      createPowerWord(state),
      createStartMessage(state, creditOf(song)),
      createCountdown(state),
      createTeamPoints(state),
      createFinish(state),
      createResult(state),
      createResultRanking(state),
    ],
  });
  fitToScreen(view, renderer);
  return view;
}

// 全パートの準備がそろうのを待っているあいだの案内。待っているあいだはゆっくり揺れ、始まったら消える。
// 姿は state の時刻と段階の記録だけで決まるので、こちらでは何も覚えない。
function createStartMessage(state: ReadonlyPlayState, credit: string) {
  const view = createPanel(MESSAGE.start.text);
  const creditText = createOutlinedText(MESSAGE.start.credit);
  creditText.text = credit;
  creditText.y = MESSAGE.start.credit.gap;
  view.addChild(creditText);
  view.onRender = () => applyStart(view, state);
  return view;
}

function applyStart(view: Container, { now, phases }: ReadonlyPlayState) {
  const { bob, fadeMs } = MESSAGE.start;
  view.y = MESSAGE.y + Math.sin((now / bob.periodMs) * Math.PI * 2) * bob.height;

  // カウントダウンが始まってからの消え具合。待っているあいだは 0、消えきったら 1。
  // 演奏が始まっても、消え始めはカウントダウンの始まりのまま変えない。
  const countdown = latestPhaseOf(phases, "countdown", now);
  const ratio = countdown ? Math.min(1, (now - countdown.time) / fadeMs) : 0;
  view.visible = ratio < 1;
  view.alpha = 1 - ratio;
  // 消えながら少しふくらむ。
  view.scale.set(1 + 0.15 * easeOut(ratio));
}

// 紙色の札に、こげ茶の文字を書いたもの。札の中心が原点。
function createPanel(text: string) {
  const word = new Text({
    text,
    style: {
      fontFamily: FONT_FAMILY,
      fontSize: MESSAGE.fontSize,
      fontWeight: "bold",
      fill: COLORS.ink,
    },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  word.anchor.set(0.5);

  const { paddingX, paddingY, radius } = MESSAGE.panel;
  const width = word.width + paddingX * 2;
  const height = word.height + paddingY * 2;
  const panel = new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  const view = new Container({ children: [panel, word] });
  view.x = MESSAGE.x;
  return view;
}
