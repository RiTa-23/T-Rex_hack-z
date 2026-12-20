import { Container, Graphics, type GraphicsContext } from "pixi.js";
import { COLORS, NOW_PLAYING } from "#/config";
import { phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { showsArtist, type Song } from "#/score/chart";
import { createSoftShadow } from "#/renderer/pixi/soft-shadow";
import { createInkText, fitText } from "#/renderer/pixi/text";

// 遊んでいる曲の名前と作者。準備を待つあいだの札は始まると消えるので、途中から見た人にも分かるよう、左上に出しておく。
// リザルトの札は左上まで広がるので、リザルトが出たらほかの演奏中の表示と一緒に消す。
export function createNowPlaying(state: ReadonlyPlayState, song: Song) {
  const { x, y, panel, title, artist } = NOW_PLAYING;
  const trace = (shape: GraphicsContext) =>
    shape.roundRect(-panel.width / 2, 0, panel.width, panel.height, panel.radius);
  const card = new Graphics()
    .roundRect(-panel.width / 2, 0, panel.width, panel.height, panel.radius)
    .fill({ color: COLORS.white });

  // じぶんの曲は名前を自由に付けられて長くなりやすいので、札からはみ出さないよう縮める。
  const name = createInkText(title.fontSize);
  fitText(name, `${title.prefix}${song.title}`, title.maxWidth);
  const view = new Container({ children: [createSoftShadow(trace), card, name] });

  // じぶんの曲は作者を出さず、名前を札のまんなかに置く。
  if (showsArtist(song)) {
    name.y = title.y;
    const credit = createInkText(artist.fontSize);
    fitText(credit, `${artist.prefix}${song.artist}`, artist.maxWidth);
    credit.y = artist.y;
    view.addChild(credit);
  } else {
    name.y = panel.height / 2;
  }

  view.position.set(x, y);
  view.onRender = () => {
    view.visible = phaseAt(state.phases, state.now) !== "result";
  };
  return view;
}
