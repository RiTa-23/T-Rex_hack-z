import { Container } from "pixi.js";
import type { CharacterId, PartConfig } from "#/config";
import type { Timeline } from "#/timeline/timeline";
import { createCharacter } from "./character";
import { createLane } from "./lane";

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、パート 1 つぶんの幅で描く。
export async function createPart(config: PartConfig, hits: Timeline<CharacterId>) {
  const lane = createLane(config.color);
  const character = await createCharacter(config, hits);

  return {
    view: new Container({ children: [lane, character.view] }),
    update: character.update,
  };
}
