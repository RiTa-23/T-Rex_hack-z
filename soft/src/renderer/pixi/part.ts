import { Container } from "pixi.js";
import type { PartConfig } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";
import { createCharacter } from "./character";
import { createLane } from "./lane";

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、パート 1 つぶんの幅で描く。
export async function createPart(config: PartConfig, state: ReadonlyPlayState): Promise<Container> {
  const lane = createLane(config.color);
  const character = await createCharacter(config, state);

  return new Container({ children: [lane, character] });
}
