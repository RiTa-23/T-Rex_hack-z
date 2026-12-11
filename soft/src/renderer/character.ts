import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import { COLORS, TEXTURES } from "#/config";
import type { Drawable } from "./layout";

// 楽器キャラと足元の影。レーンの真下に、レーン 1 本ぶんの幅の中央へ立たせる。
export async function createCharacter(id: CharacterId): Promise<Drawable> {
  const texture = await Assets.load<Texture>({
    src: characters[id].image,
    data: { ...TEXTURES.character, resolution: TEXTURES.resolution },
  });
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, 1);
  const shadow = new Graphics();

  return {
    view: new Container({ children: [shadow, sprite] }),
    draw({ unit, characterBottom, characterSize }) {
      const centerX = unit / 2;

      shadow
        .clear()
        .ellipse(centerX, characterBottom - 2, characterSize * 0.36, characterSize * 0.06)
        .fill({ color: COLORS.ink, alpha: 0.12 });
      sprite.position.set(centerX, characterBottom);
      sprite.setSize(characterSize);
    },
  };
}
