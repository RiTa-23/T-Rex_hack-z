import meadow from "#/assets/backgrounds/meadow.svg";
import type { StageLayout } from "./layout";
import { useSvgTexture } from "./useSvgTexture";

// 背景 SVG の viewBox と同じ大きさ。
const WIDTH = 1600;
const HEIGHT = 900;

/** 背景の絵。絵を差し替えるときは SVG だけ直せば済む。 */
export function Background({ layout }: { layout: StageLayout }) {
  const texture = useSvgTexture(meadow, WIDTH, HEIGHT);
  if (!texture) return null;

  const { width, height } = layout;
  return (
    <pixiSprite
      texture={texture}
      // 原っぱがいつもキャラの足元に来るよう、下端中央を基準にする。
      anchor={{ x: 0.5, y: 1 }}
      x={width / 2}
      y={height}
      // 画面を覆う大きさまで拡大し、はみ出したぶん (上か左右) は切れる。
      scale={Math.max(width / WIDTH, height / HEIGHT)}
    />
  );
}
