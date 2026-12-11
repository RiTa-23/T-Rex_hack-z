import { Graphics } from "pixi.js";
import type { StageLayout } from "./layout";
import { SKY } from "./theme";

// 背景: 空・おひさま・雲・丘・キャラが立つ原っぱ。
// レーンを邪魔しないよう線は引かず淡い色だけで描く。
export class BackgroundRenderer {
  readonly view = new Graphics();

  draw({ width, height, characterBottom, characterSize }: StageLayout) {
    const g = this.view;
    const groundTop = characterBottom - characterSize * 0.3;
    const cloudSize = Math.min(width, height) * 0.045;

    g.clear();
    g.rect(0, 0, width, height).fill({ color: SKY });
    g.circle(width * 0.86, height * 0.14, cloudSize * 1.6).fill({ color: 0xfbe08a });
    this.cloud(width * 0.12, height * 0.16, cloudSize);
    this.cloud(width * 0.7, height * 0.3, cloudSize * 0.8);
    this.cloud(width * 0.93, height * 0.46, cloudSize * 0.7);
    g.ellipse(width * 0.2, groundTop + height * 0.2, width * 0.5, height * 0.38).fill({
      color: 0xd3e6b8,
    });
    g.ellipse(width * 0.85, groundTop + height * 0.2, width * 0.45, height * 0.3).fill({
      color: 0xc3dca6,
    });
    g.ellipse(width / 2, groundTop + height * 0.6, width * 1.2, height * 0.6).fill({
      color: 0xb1d192,
    });
  }

  private cloud(x: number, y: number, size: number) {
    this.view
      .circle(x - size * 0.9, y + size * 0.15, size * 0.7)
      .circle(x, y - size * 0.2, size)
      .circle(x + size, y + size * 0.1, size * 0.8)
      .roundRect(x - size * 1.5, y + size * 0.1, size * 3.2, size * 0.75, size * 0.4)
      .fill({ color: 0xffffff, alpha: 0.85 });
  }
}
