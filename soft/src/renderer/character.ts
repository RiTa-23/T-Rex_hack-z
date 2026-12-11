import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import type { ScenePart } from "./layout";
import { INK } from "./theme";

// SVG は viewBox だけで寸法を持たないので、ラスタライズする大きさをこちらで決める。
const TEXTURE_SIZE = 240;

// 楽器キャラと足元の影。レーンの真下に、レーン 1 本ぶんの幅の中央へ立たせる。
export async function createCharacter(id: CharacterId): Promise<ScenePart> {
  const texture = await Assets.load<Texture>({
    src: characters[id].image,
    data: { width: TEXTURE_SIZE, height: TEXTURE_SIZE, resolution: 2 },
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
        .fill({ color: INK, alpha: 0.12 });
      sprite.position.set(centerX, characterBottom);
      sprite.setSize(characterSize);
    },
  };
}
