import { useEffect, useState } from "react";
import { Assets, type Texture } from "pixi.js";

/**
 * SVG をテクスチャとして読み込む。読み込みが終わるまでは undefined。
 * このプロジェクトの SVG は viewBox だけで寸法を持たないので、ラスタライズする大きさを渡す。
 */
export function useSvgTexture(src: string, width: number, height: number) {
  const [texture, setTexture] = useState<Texture>();

  useEffect(() => {
    let active = true;
    Assets.load<Texture>({ src, data: { width, height, resolution: 2 } })
      .then((loaded) => {
        if (active) setTexture(loaded);
      })
      .catch((error: unknown) => console.error("画像の読み込みに失敗", src, error));
    return () => {
      active = false;
    };
  }, [src, width, height]);

  return texture;
}
