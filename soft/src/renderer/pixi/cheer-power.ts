import { Container, Graphics, type Renderer } from "pixi.js";
import { currentPower } from "#/cheer/gauge";
import { CHEER_POWER, COLORS, OUTLINE_WIDTH, SCREEN } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { pop } from "#/renderer/pixi/easing";
import { spreadX } from "#/renderer/pixi/spread";
import { createOutlinedText } from "#/renderer/pixi/text";
import { fitToScreen } from "./fit";

// おうえんパワーの演出。どちらも姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。

/** 出ているあいだ、ノーツに重ならない左の脇に出すことば。 */
export function createPowerWord(state: ReadonlyPlayState) {
  const { x, y, lines, bob, pop: popping } = CHEER_POWER.word;
  const view = new Container({
    children: lines.map(({ text, y: lineY, ...style }) => {
      const line = createOutlinedText(style);
      line.text = text;
      line.y = lineY;
      return line;
    }),
  });
  view.x = x;
  view.onRender = () => {
    const power = currentPower(state);
    view.visible = power !== undefined;
    if (!power) return;
    const since = state.now - power.from;
    view.scale.set(pop(since / popping.popMs, popping.from, 1));
    view.y = y + Math.sin((since / bob.periodMs) * Math.PI * 2) * bob.height;
  };
  return view;
}

/** 出ているあいだ、背景を金色に染めて星を昇らせる。背景のすぐ手前に置く。 */
export function createPowerGlow(renderer: Renderer, state: ReadonlyPlayState) {
  const { color, alpha, fadeMs, stars } = CHEER_POWER.glow;
  // 横長の画面では左右が、縦に長い画面では上が、設計上の画面より外まで見えるので、広く塗る。
  const tint = new Graphics()
    .rect(-SCREEN.width, -SCREEN.height * 2, SCREEN.width * 3, SCREEN.height * 3)
    .fill({ color, alpha });
  const points = Array.from({ length: stars.count }, () =>
    new Graphics()
      .star(0, 0, 5, stars.radius, stars.radius / 2)
      .fill({ color: stars.color })
      .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH }),
  );
  const body = new Container({ children: [tint, ...points] });
  body.onRender = () => {
    const power = currentPower(state);
    body.visible = power !== undefined;
    if (!power) return;
    const since = state.now - power.from;
    // ちかちかしないよう、ゆっくり明るくなって、ゆっくり消える。
    body.alpha = Math.min(1, since / fadeMs, (power.until - state.now) / fadeMs);
    for (const [index, star] of points.entries()) {
      // 下から上まで昇ったら、また下から出る。出る場所と時機は、番号ごとにずらす。
      const progress = (since / stars.riseMs + index * 0.4142) % 1;
      star.position.set(spreadX(stars.x, index), SCREEN.height * (1 - progress));
      star.rotation = progress * Math.PI + index;
      star.alpha = Math.sin(progress * Math.PI);
    }
  };
  const view = new Container({ children: [body] });
  fitToScreen(view, renderer);
  return view;
}
