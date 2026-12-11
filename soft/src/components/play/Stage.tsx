import { useMemo, useRef } from "react";
import { Application, extend } from "@pixi/react";
import { Graphics, Sprite } from "pixi.js";
import { Background } from "./Background";
import { Field, type Lane } from "./Field";
import { computeLayout } from "./layout";
import { PAPER } from "./theme";
import { useScreenSize } from "./useScreenSize";

// JSX で <pixiSprite> のように書く PixiJS のクラスは、ここで登録したものだけが使える。
extend({ Graphics, Sprite });

// 左から順のレーン。1 レーンに 1 キャラが対応する。
const LANES: readonly Lane[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

/** プレイ画面の canvas。親要素いっぱいに広がる。 */
export function Stage() {
  const hostRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={hostRef} className="h-dvh w-full overflow-hidden">
      <Application
        resizeTo={hostRef}
        background={PAPER}
        antialias
        autoDensity
        resolution={window.devicePixelRatio}
      >
        <Scene />
      </Application>
    </div>
  );
}

// 画面の大きさから配置を決め、奥から順に重ねる。
function Scene() {
  const { width, height } = useScreenSize();
  const layout = useMemo(() => computeLayout(width, height, LANES.length), [width, height]);

  return (
    <>
      <Background layout={layout} />
      <Field lanes={LANES} layout={layout} />
    </>
  );
}
