import { Container } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import type { PartConfig } from "#/config";
import { createCharacter, type Character } from "./character";
import { createLane } from "./lane";

export type Part = Character;

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、パート 1 つぶんの幅で描く。
// レーンかキャラを押されたら onTap で知らせる。
export async function createPart(
  config: PartConfig,
  onTap: (part: CharacterId) => void,
): Promise<Part> {
  const lane = createLane(config.color);
  const character = await createCharacter(config.character);

  const view = new Container({ children: [lane, character.view] });
  view.eventMode = "static";
  view.cursor = "pointer";
  view.on("pointerdown", () => onTap(config.character));

  return { view, hop: character.hop, update: character.update };
}
