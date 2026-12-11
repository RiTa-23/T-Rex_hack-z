import { useCallback } from "react";
import type { Graphics } from "pixi.js";
import { characters, type CharacterId } from "#/assets/characters";
import type { StageLayout } from "./layout";
import { INK, PAPER } from "./theme";
import { useSvgTexture } from "./useSvgTexture";

export type Lane = { character: CharacterId; color: number };

// キャラ SVG の viewBox と同じ大きさ。
const CHARACTER_TEXTURE_SIZE = 240;

/** レーン・レセプター・キャラ。 */
export function Field({ lanes, layout }: { lanes: readonly Lane[]; layout: StageLayout }) {
  // レーンとレセプターは 1 枚の Graphics にまとめる。配置が変わったときだけ描き直される。
  const draw = useCallback(
    (g: Graphics) => {
      const { unit, pitch, left, margin, laneBottom, receptorY, receptorRadius } = layout;
      const { characterBottom, characterSize } = layout;

      g.clear();
      lanes.forEach((lane, index) => {
        const laneLeft = left + pitch * index;
        const centerX = laneLeft + unit / 2;

        g.roundRect(laneLeft, margin, unit, laneBottom - margin, unit / 2)
          .fill({ color: lane.color, alpha: 0.45 })
          .stroke({ color: INK, width: 4 });
        g.circle(centerX, receptorY, receptorRadius)
          .fill({ color: PAPER })
          .stroke({ color: INK, width: 4 });
        g.circle(centerX, receptorY, receptorRadius * 0.62).stroke({ color: lane.color, width: 6 });
        // キャラの足元の影
        g.ellipse(centerX, characterBottom - 2, characterSize * 0.36, characterSize * 0.06).fill({
          color: INK,
          alpha: 0.12,
        });
      });
    },
    [lanes, layout],
  );

  return (
    <>
      <pixiGraphics draw={draw} />
      {lanes.map((lane, index) => (
        <Character
          key={lane.character}
          id={lane.character}
          x={layout.left + layout.pitch * index + layout.unit / 2}
          bottom={layout.characterBottom}
          size={layout.characterSize}
        />
      ))}
    </>
  );
}

function Character(props: { id: CharacterId; x: number; bottom: number; size: number }) {
  const texture = useSvgTexture(
    characters[props.id].image,
    CHARACTER_TEXTURE_SIZE,
    CHARACTER_TEXTURE_SIZE,
  );
  if (!texture) return null;

  return (
    <pixiSprite
      texture={texture}
      anchor={{ x: 0.5, y: 1 }}
      x={props.x}
      y={props.bottom}
      width={props.size}
      height={props.size}
    />
  );
}
