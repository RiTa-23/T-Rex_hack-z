import { useRef } from "react";
import { Application, extend } from "@pixi/react";
import { Text } from "pixi.js";
import { useScreenSize } from "./useScreenSize";

// JSX で <pixiText> のように書く PixiJS のクラスは、ここで登録したものだけが使える。
extend({ Text });

/** プレイ画面の canvas。親要素いっぱいに広がる。 */
export function Stage() {
  const hostRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={hostRef} className="h-dvh w-full overflow-hidden">
      <Application
        resizeTo={hostRef}
        background={0xfbf3df}
        antialias
        autoDensity
        resolution={window.devicePixelRatio}
      >
        <Hello />
      </Application>
    </div>
  );
}

// PixiJS が動くことを確かめるための文字。
function Hello() {
  const { width, height } = useScreenSize();

  return (
    <pixiText
      text="Hello, PixiJS!"
      anchor={0.5}
      x={width / 2}
      y={height / 2}
      style={{ fill: 0x3b2a2a, fontSize: 48, fontWeight: "bold" }}
    />
  );
}
