import { Container, type Renderer } from "pixi.js";
import type { JoinCodeSwitch } from "#/cheer/qr-mode";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { createPowerGlow } from "#/renderer/pixi/cheer-power";
import { createBackground } from "./background";
import { fitToScreen } from "./fit";
import { loadFont } from "./font";
import { createMessages } from "./message";
import { createParts } from "./parts";
import { createPenlights } from "./penlights";
import { createResult } from "./result";
import { createSheet } from "./sheet";

// プレイ画面の描画全体。層を奥から順に重ねる。
// どの層も設計上の画面 (FullHD) の座標で組み、実際の画面にはここでまとめて拡大縮小して合わせる。
// 画面の端まで塗る層 (背景・おうえんパワーの色・リザルトの下地) だけは、見えている範囲を coverScreen で受け取る。
// joinUrl は、観客がスマホで応援に参加するページの URL。song は遊んでいる曲。joinCode は、その QR を出すかどうか。
export async function createScene(
  renderer: Renderer,
  state: ReadonlyPlayState,
  joinUrl: string,
  song: Song,
  joinCode: JoinCodeSwitch,
) {
  // 文字は書体が届いてから作る。先に作ると、代わりの書体で描いたまま残る。
  const [parts, penlights, background] = await Promise.all([
    createParts(state, song),
    createPenlights(state, song),
    createBackground(renderer, state, song),
    loadFont(),
  ]);
  // リザルトも文字を作るので、書体が届いてから作る。
  const result = await createResult(renderer, state, song);

  const view = new Container({
    children: [
      background,
      createSheet(state, song),
      createPowerGlow(renderer, state),
      penlights,
      parts,
      createMessages(state, joinUrl, song, joinCode),
      // リザルトは、ほかの層をまるごと覆っていちばん手前に出す。
      result,
    ],
  });
  fitToScreen(view, renderer);
  return view;
}
