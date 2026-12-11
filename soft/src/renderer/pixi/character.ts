import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import { CHARACTER, COLORS, PART, TEXTURES } from "#/config";

// 楽器キャラと足元の影。レーンの真下に、パート 1 つぶんの幅の中央へ立たせる。
export async function createCharacter(id: CharacterId): Promise<Container> {
  const texture = await Assets.load<Texture>({
    src: characters[id].image,
    data: { ...TEXTURES.character, resolution: TEXTURES.resolution },
  });
  const centerX = PART.width / 2;

  const createShadow = () => {
    const { y, radiusX, radiusY, alpha } = CHARACTER.shadow;
    return new Graphics().ellipse(centerX, y, radiusX, radiusY).fill({ color: COLORS.ink, alpha });
  };

  const createSprite = () => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    sprite.position.set(centerX, CHARACTER.bottom);
    sprite.setSize(CHARACTER.size);
    return sprite;
  };

  return new Container({ children: [createShadow(), createSprite()] });
}
