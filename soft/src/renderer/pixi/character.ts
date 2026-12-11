import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import { CHARACTER, COLORS, HOP, PART, TEXTURES } from "#/config";

export type Character = {
  view: Container;
  /** time (ミリ秒) の時点から跳ねはじめる。跳ねている途中なら、そこから跳ね直す。 */
  hop: (time: number) => void;
  /** time (ミリ秒) の時点の姿にする。毎フレーム呼ぶ。 */
  update: (time: number) => void;
};

// 楽器キャラと足元の影。レーンの真下に、パート 1 つぶんの幅の中央へ立たせる。
export async function createCharacter(id: CharacterId): Promise<Character> {
  const texture = await Assets.load<Texture>({
    src: characters[id].image,
    data: { ...TEXTURES.character, resolution: TEXTURES.resolution },
  });
  const centerX = PART.width / 2;

  const createShadow = () => {
    const { y, radiusX, radiusY, alpha } = CHARACTER.shadow;
    const shadow = new Graphics()
      .ellipse(0, 0, radiusX, radiusY)
      .fill({ color: COLORS.ink, alpha });
    shadow.position.set(centerX, y);
    return shadow;
  };

  const createSprite = () => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    sprite.position.set(centerX, CHARACTER.bottom);
    sprite.setSize(CHARACTER.size);
    return sprite;
  };

  const shadow = createShadow();
  const sprite = createSprite();
  const baseScale = { x: sprite.scale.x, y: sprite.scale.y };
  let hoppedAt = Number.NEGATIVE_INFINITY;

  // 跳ねの高さの割合。0 が地面、1 がてっぺんの放物線。跳ねていなければ 0。
  const arcAt = (time: number) => {
    const progress = (time - hoppedAt) / HOP.duration;
    return progress >= 0 && progress < 1 ? 4 * progress * (1 - progress) : 0;
  };

  return {
    view: new Container({ children: [shadow, sprite] }),
    hop: (time) => {
      hoppedAt = time;
    },
    // 差分を足し込まず、跳ねはじめた時刻から毎回計算する。フレームが落ちても着地の時刻はずれない。
    update: (time) => {
      const arc = arcAt(time);
      sprite.y = CHARACTER.bottom - HOP.height * arc;
      // 浮いているあいだ、縦に伸びて横に細くなる。
      sprite.scale.set(
        baseScale.x * (1 - (HOP.stretch / 2) * arc),
        baseScale.y * (1 + HOP.stretch * arc),
      );
      // 地面から離れるほど、影は小さくなる。
      shadow.scale.set(1 - HOP.shadowShrink * arc);
    },
  };
}
