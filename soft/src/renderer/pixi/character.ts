import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { CHARACTER, COLORS, HOP, PART, TEXTURES, type PartConfig } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";
import { hopHeight } from "./hop";

// 楽器キャラと足元の影。レーンの真下に、パート 1 つぶんの幅の中央へ立たせる。
// 描かれるたびに state を読んで、自分のパートが叩かれていたら跳ねる。
export async function createCharacter(config: PartConfig, state: ReadonlyPlayState) {
  const texture = await Assets.load<Texture>({
    src: config.image,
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

  const view = new Container({ children: [shadow, sprite] });
  view.onRender = () => {
    const height = hopHeight(state.hits, config.character, state.now);
    sprite.y = CHARACTER.bottom - HOP.height * height;
    // 浮いているあいだ、縦に伸びて横に細くなる。
    sprite.scale.set(
      baseScale.x * (1 - (HOP.stretch / 2) * height),
      baseScale.y * (1 + HOP.stretch * height),
    );
    shadow.scale.set(1 - HOP.shadowShrink * height);
  };

  return view;
}
