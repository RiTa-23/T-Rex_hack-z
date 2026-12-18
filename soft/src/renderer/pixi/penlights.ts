import { Container, Graphics, GraphicsContext, type Renderer } from "pixi.js";
import { COLORS, OUTLINE_WIDTH, PARTS, PENLIGHT } from "#/config";
import { latestPhaseOf, phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import {
  penlightPart,
  penlightPresence,
  penlightScale,
  penlightSpot,
} from "#/renderer/pixi/penlight-crowd";
import { createPool } from "#/renderer/pixi/pool";
import { beatMs, type Song } from "#/score/chart";
import { easeOutBack } from "./easing";
import { fitToScreen } from "./fit";

// 会場の客席。曲のテンポに合わせて振れている人の数だけペンライトが現れ、拍に合わせて左右に揺れる。
// 合わなくなった人と、振るのをやめた人のぶんは消える。リザルトが出たら、すべて消す。
// キャラとレーンの奥に置く。姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
// song は遊んでいる曲。揺れをその曲の拍に合わせる。
export function createPenlights(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const view = new Container();
  const shapes = PARTS.map(({ color }) => createShape(color));
  view.on("destroyed", () => {
    for (const shape of shapes) shape.destroy();
  });
  const take = createPool(() => ({ view: view.addChild(new Graphics()) }));

  view.onRender = () => {
    const { cheers, now, phases } = state;
    const shown = phaseAt(phases, now) === "result" ? [] : presences(state);
    const scale = penlightScale(cheers.entries.at(-1)?.value.audience ?? 0);
    const beat = beatsAt(state, song);
    const lights = take(shown.length);
    for (const [order, { index, presence }] of shown.entries()) {
      const light = lights[order].view;
      const { x, y } = penlightSpot(index);
      // 色はその人のスマホの色にそろえる。どのペンライトが自分のものか、色で見分けられるように。
      light.context = shapes[penlightPart(cheers, index)] ?? shapes[0];
      light.position.set(x, y);
      light.zIndex = y;
      light.scale.set(scale * easeOutBack(presence));
      light.alpha = presence;
      light.rotation = swingAngle(beat, index);
    }
  };
  view.sortableChildren = true;
  fitToScreen(view, renderer);
  return view;
}

// 出ている人の番号と出具合。消えている途中の人は直前の集計にだけいることがあるので、多いほうの人数まで見る。
function presences({ cheers, now }: ReadonlyPlayState) {
  const count = Math.max(0, ...cheers.entries.slice(-2).map(({ value }) => value.audience));
  return Array.from({ length: count }, (_, index) => ({
    index,
    presence: penlightPresence(cheers, index, now),
  })).filter(({ presence }) => presence > 0);
}

// 曲の最初の小節の頭から数えた拍。演奏が始まるまでは、同じ速さで揺れるだけでよい。
function beatsAt({ now, phases }: ReadonlyPlayState, song: Song): number {
  const start = latestPhaseOf(phases, "playing", now)?.time ?? 0;
  return (now - start - song.firstBarMs) / beatMs(song);
}

// 拍ちょうどで端まで振りきり、次の拍で反対の端に着く。人ごとに少しだけずらして、機械的にそろうのを避ける。
function swingAngle(beat: number, index: number): number {
  const { angle, stagger } = PENLIGHT.swing;
  const delay = (((index * 0.618) % 1) - 0.5) * stagger;
  return angle * Math.cos((beat - delay) * Math.PI);
}

// 持ち手の下端が原点。ここを中心に揺れる。
function createShape(color: number) {
  const { width, length, grip, glow } = PENLIGHT;
  const tube = { x: -width / 2, y: -grip.length - length };
  return new GraphicsContext()
    .roundRect(
      tube.x - glow.size,
      tube.y - glow.size,
      width + glow.size * 2,
      length + glow.size * 2,
      width / 2 + glow.size,
    )
    .fill({ color, alpha: glow.alpha })
    .roundRect(tube.x, tube.y, width, length + width / 2, width / 2)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH })
    .roundRect(-grip.width / 2, -grip.length, grip.width, grip.length, 6)
    .fill({ color: COLORS.ink });
}
