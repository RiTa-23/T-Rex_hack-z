import { Container } from "pixi.js";
import type { PartConfig } from "#/config";
import { createCharacter } from "./character";
import { createLane } from "./lane";
import type { Drawable, Layout } from "./layout";

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、レーン 1 本ぶんの幅で描く。
export async function createPart(config: PartConfig): Promise<Drawable> {
  const lane = createLane(config.color);
  const character = await createCharacter(config.character);
  const view = new Container({ children: [lane.view, character.view] });

  const draw = (layout: Layout) => {
    lane.draw(layout);
    character.draw(layout);
  };

  return { view, draw };
}
