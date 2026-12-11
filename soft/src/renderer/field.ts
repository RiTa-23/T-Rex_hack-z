import { Container } from "pixi.js";
import type { Drawable } from "./layout";
import { createPart, type PartConfig } from "./part";

// パートを左から等間隔に並べる。
export async function createField(configs: readonly PartConfig[]): Promise<Drawable> {
  const parts = await Promise.all(configs.map(createPart));

  return {
    view: new Container({ children: parts.map((part) => part.view) }),
    draw(layout) {
      parts.forEach((part, index) => {
        part.view.x = layout.left + layout.pitch * index;
        part.draw(layout);
      });
    },
  };
}
