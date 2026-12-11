import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import type { StagePart } from "./layout";
import { INK, PAPER } from "./theme";

export type Lane = { character: CharacterId; color: number };

// SVG は viewBox だけで寸法を持たないので、ラスタライズする大きさをこちらで決める。
const CHARACTER_TEXTURE_SIZE = 240;

// レーン・レセプター・キャラ。レーンとレセプターは 1 枚の Graphics にまとめ、リサイズのたびに描き直す。
export async function createField(lanes: readonly Lane[]): Promise<StagePart> {
  const textures = await Promise.all(
    lanes.map((lane) =>
      Assets.load<Texture>({
        src: characters[lane.character].image,
        data: {
          width: CHARACTER_TEXTURE_SIZE,
          height: CHARACTER_TEXTURE_SIZE,
          resolution: 2,
        },
      }),
    ),
  );
  const shapes = new Graphics();
  const sprites = textures.map((texture) => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    return sprite;
  });
  const view = new Container();
  view.addChild(shapes, ...sprites);

  return {
    view,
    draw(layout) {
      const { unit, pitch, left, margin, laneBottom, receptorY, receptorRadius } = layout;
      const { characterBottom, characterSize } = layout;

      shapes.clear();
      lanes.forEach((lane, index) => {
        const laneLeft = left + pitch * index;
        const centerX = laneLeft + unit / 2;

        shapes
          .roundRect(laneLeft, margin, unit, laneBottom - margin, unit / 2)
          .fill({ color: lane.color, alpha: 0.45 })
          .stroke({ color: INK, width: 4 });
        shapes
          .circle(centerX, receptorY, receptorRadius)
          .fill({ color: PAPER })
          .stroke({ color: INK, width: 4 });
        shapes
          .circle(centerX, receptorY, receptorRadius * 0.62)
          .stroke({ color: lane.color, width: 6 });
        // キャラの足元の影
        shapes
          .ellipse(centerX, characterBottom - 2, characterSize * 0.36, characterSize * 0.06)
          .fill({ color: INK, alpha: 0.12 });

        const sprite = sprites[index];
        sprite.position.set(centerX, characterBottom);
        sprite.setSize(characterSize);
      });
    },
  };
}
