import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { CHARACTER, COLORS, HOP, PART, TEXTURES, type Part, type PartId } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { barAt } from "#/score/sheet";

// パート 1 つぶんの幅の中央。
const CENTER_X = PART.width / 2;

/** 絵のコマ。線が少しだけ違う 2 枚ずつで、scripts/make-character-frames.ts が書き出す。 */
const FRAMES = import.meta.glob<string>("/src/assets/characters/frames/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

// 楽器キャラと足元の影。レーンの真下に、パート 1 つぶんの幅の中央へ立たせる。
// 描かれるたびに state を読んで、自分のパートが叩かれていたら、叩いたときの絵になって跳ねる。
// 絵は拍ごとに 2 コマを入れ替える。ロゴと同じく、手書きの線が揺れて見える。
export async function createCharacter(part: Part, state: ReadonlyPlayState, song: Song) {
  const [frames, hitFrames] = await Promise.all(
    [part.id, `${part.id}-hit`].map((pose) =>
      Promise.all([1, 2].map((frame) => loadTexture(frameUrl(pose, frame)))),
    ),
  );
  const shadow = createShadow();
  const sprite = createSprite(frames[0]);

  const view = new Container({ children: [shadow, sprite] });
  view.onRender = () => {
    const ratio = hopRatio(state, part.id);
    // 跳ねているあいだだけ叩いたときの絵にし、着地したら元の絵に戻す。
    sprite.texture = (ratio < 1 ? hitFrames : frames)[frameNow(state, song)];
    applyHop(sprite, shadow, ratio);
  };

  return view;
}

function frameUrl(pose: string, frame: number) {
  return FRAMES[`/src/assets/characters/frames/${pose}-${frame}.svg`];
}

// いま出すコマ。拍が替わるたびに 0 と 1 を行き来する。演奏の前も、曲の速さで入れ替える。
function frameNow({ now, phases }: ReadonlyPlayState, song: Song): number {
  const playing = latestPhaseOf(phases, "playing", now);
  const beat = Math.floor(barAt(song, playing ? now - playing.time : now) * 4);
  return Math.abs(beat) % 2;
}

/** キャラの絵を読み込む。同じ絵は 1 回だけ読み込まれる。 */
export function loadTexture(src: string) {
  return Assets.load<Texture>({
    src,
    data: { ...TEXTURES.character, resolution: TEXTURES.resolution },
  });
}

function createShadow() {
  const { y, radiusX, radiusY, alpha } = CHARACTER.shadow;
  const shadow = new Graphics().ellipse(0, 0, radiusX, radiusY).fill({ color: COLORS.ink, alpha });
  shadow.position.set(CENTER_X, y);
  return shadow;
}

function createSprite(texture: Texture) {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, 1);
  sprite.position.set(CENTER_X, CHARACTER.bottom);
  sprite.setSize(CHARACTER.size);
  return sprite;
}

// 跳ねがどこまで進んだか。叩かれた瞬間が 0、着地が 1。跳ねていなければ 1。
// 最後に叩かれてからの経過だけで決まる。跳ねている途中で叩かれたら、そこから跳ね直す。
function hopRatio({ now, hits }: ReadonlyPlayState, part: PartId): number {
  const lastHit = hits
    .between(now - HOP.duration, now)
    .filter((hit) => hit.value === part)
    .at(-1);

  return lastHit ? (now - lastHit.time) / HOP.duration : 1;
}

// キャラと影を、跳ねが ratio まで進んだときの姿にする。
function applyHop(sprite: Sprite, shadow: Graphics, ratio: number) {
  // 0 が地面、1 がてっぺんの放物線。
  const height = 4 * ratio * (1 - ratio);
  sprite.y = CHARACTER.bottom - HOP.height * height;
  // 浮いているあいだ、縦に伸びて横に細くなる。
  // 浮いているあいだ、すこし大きくなる。
  const size = CHARACTER.size * (1 + HOP.grow * height);
  sprite.setSize(size * (1 - (HOP.stretch / 2) * height), size * (1 + HOP.stretch * height));
  // 浮いているあいだ、足元を軸に傾く。
  sprite.angle = HOP.tilt * height;
  shadow.scale.set(1 - HOP.shadowShrink * height);
}
