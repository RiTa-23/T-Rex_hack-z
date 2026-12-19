import { Graphics } from "pixi.js";
import { currentPower } from "#/cheer/gauge";
import { EMPTY_SEAT } from "#/cheer/protocol";
import { CHEER_METER, COLORS } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { layoutLights } from "#/renderer/pixi/lights-layout";

// 応援している人の丸。1 人につき 1 つで、席番号の順に並ぶ。曲のテンポに合わせて振れている人の丸が光る。
// 光る丸はふだん朱色で、おうえんパワーが出ているあいだは金色になる。
// 丸は人数を表すので、空いている席は飛ばして詰めて並べる。
// 人数に上限がないので、枠に収まらなくなったら丸を小さくする。枠の上端の中央が原点。
export function createCheerLights(state: ReadonlyPlayState) {
  const view = new Graphics();
  let drawn = "";
  view.onRender = () => {
    const lights = (state.cheers.entries.at(-1)?.value.lights ?? "").replaceAll(EMPTY_SEAT, "");
    const { on, powered } = CHEER_METER.lights;
    const color = currentPower(state) === undefined ? on : powered;
    // 集計は 1 秒に 1 回しか届かないので、変わったときだけ描き直す。
    const next = `${color}:${lights}`;
    if (next === drawn) return;
    drawn = next;
    drawLights(view, lights, color);
  };
  return view;
}

function drawLights(view: Graphics, lights: string, on: number) {
  const { width, height, pitch, radius, glow, off, outline } = CHEER_METER.lights;
  const layout = layoutLights(lights.length, { width, height, maxPitch: pitch });
  // 丸を小さくしたときも、すき間と線の太さの割合を保つ。
  const scale = layout.pitch / pitch;
  const spots = Array.from(lights, (light, index) => ({
    lit: light === "1",
    x: ((index % layout.columns) + 0.5) * layout.pitch - (layout.columns * layout.pitch) / 2,
    y: (Math.floor(index / layout.columns) + 0.5) * layout.pitch,
  }));

  view.clear();
  // 光は、隣の丸にかぶらないよう先に描く。
  for (const { x, y } of spots.filter((spot) => spot.lit)) {
    view.circle(x, y, radius * glow.scale * scale).fill({ color: on, alpha: glow.alpha });
  }
  for (const { lit, x, y } of spots) {
    view
      .circle(x, y, radius * scale)
      .fill(lit ? { color: on } : { color: off.color, alpha: off.alpha })
      .stroke({ color: COLORS.ink, width: outline * scale, alpha: lit ? 1 : off.alpha });
  }
}
