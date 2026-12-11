import { Container } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import { createCharacter } from "./character";
import { createLane } from "./lane";
import type { ScenePart } from "./layout";

export type LaneConfig = { character: CharacterId; color: number };

// レーンとキャラを 1 組にまとめ、左から等間隔に並べる。
export async function createField(configs: readonly LaneConfig[]): Promise<ScenePart> {
  const columns = await Promise.all(
    configs.map(async (config) => {
      const lane = createLane(config.color);
      const character = await createCharacter(config.character);
      return { lane, character, view: new Container({ children: [lane.view, character.view] }) };
    }),
  );

  return {
    view: new Container({ children: columns.map((column) => column.view) }),
    draw(layout) {
      columns.forEach((column, index) => {
        column.view.x = layout.left + layout.pitch * index;
        column.lane.draw(layout);
        column.character.draw(layout);
      });
    },
  };
}
