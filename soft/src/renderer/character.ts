import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import { COLORS, TEXTURES } from "#/config";
import type { Drawable, Layout } from "./layout";

// 楽器キャラと足元の影。レーンの真下に、レーン 1 本ぶんの幅の中央へ立たせる。
export async function createCharacter(id: CharacterId): Promise<Drawable> {
  const texture = await Assets.load<Texture>({
    src: characters[id].image,
    data: { ...TEXTURES.character, resolution: TEXTURES.resolution },
  });
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, 1);
  const shadow = new Graphics();
  const view = new Container({ children: [shadow, sprite] });

  const drawShadow = ({ unit, characterBottom, characterSize }: Layout) => {
    shadow
      .clear()
      .ellipse(unit / 2, characterBottom - 2, characterSize * 0.36, characterSize * 0.06)
      .fill({ color: COLORS.ink, alpha: 0.12 });
  };

  const placeSprite = ({ unit, characterBottom, characterSize }: Layout) => {
    sprite.position.set(unit / 2, characterBottom);
    sprite.setSize(characterSize);
  };

  const draw = (layout: Layout) => {
    drawShadow(layout);
    placeSprite(layout);
  };

  return { view, draw };
}
