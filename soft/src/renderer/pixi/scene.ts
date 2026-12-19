import { Container, type Renderer } from "pixi.js";
import type { JoinCodeSwitch } from "#/cheer/qr-mode";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { createPowerGlow } from "#/renderer/pixi/cheer-power";
import { createBackground } from "./background";
import { createHitBloom } from "./hit-bloom";
import { loadFont } from "./font";
import { createMessages } from "./message";
import { createParts } from "./parts";
import { createPenlights } from "./penlights";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
// joinUrl は、観客がスマホで応援に参加するページの URL。song は遊んでいる曲。joinCode は、その QR を出すかどうか。
export async function createScene(
  renderer: Renderer,
  state: ReadonlyPlayState,
  joinUrl: string,
  song: Song,
  joinCode: JoinCodeSwitch,
) {
  // 文字は書体が届いてから作る。先に作ると、代わりの書体で描いたまま残る。
  const [background, parts] = await Promise.all([
    createBackground(renderer, state),
    createParts(renderer, state),
    loadFont(),
  ]);

  return new Container({
    children: [
      background,
      createHitBloom(renderer, state),
      createPowerGlow(renderer, state),
      createPenlights(renderer, state, song),
      parts,
      createMessages(renderer, state, joinUrl, song, joinCode),
    ],
  });
}
