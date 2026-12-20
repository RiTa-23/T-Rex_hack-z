import { Assets, Color, Container, Sprite, type Texture } from "pixi.js";
import { COLORS, OUTLINE_WIDTH, PARTS, PENLIGHT, TEXTURES } from "#/config";
import { latestPhaseOf, phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import {
  penlightPart,
  penlightPresence,
  penlightScale,
  penlightSpot,
} from "#/renderer/pixi/penlight-crowd";
import { frameNow } from "#/renderer/pixi/character";
import { createPool } from "#/renderer/pixi/pool";
import { beatMs, type Song } from "#/score/chart";
import { easeOutBack } from "./easing";

// 会場の客席。曲のテンポに合わせて振れている人の数だけペンライトが現れ、拍に合わせて左右に揺れる。
// 合わなくなった人と、振るのをやめた人のぶんは消える。リザルトが出たら、すべて消す。
// キャラとレーンの奥に置く。姿は state の時刻と記録だけで決まるので、こちらでは何も覚えない。
// 絵はキャラと同じく、線が少しだけ違う 2 コマを拍ごとに入れ替える。
// song は遊んでいる曲。揺れをその曲の拍に合わせる。
export async function createPenlights(state: ReadonlyPlayState, song: Song) {
  const view = new Container();
  const shapes = await Promise.all(PARTS.map(({ color }) => loadFrames(color)));
  const take = createPool(() => ({ view: view.addChild(createSprite()) }));

  view.onRender = () => {
    const { cheers, now, phases } = state;
    const shown = phaseAt(phases, now) === "result" ? [] : presences(state);
    const scale = penlightScale(cheers.entries.at(-1)?.value.audience ?? 0);
    const beat = beatsAt(state, song);
    const frame = frameNow(state, song);
    const lights = take(shown.length);
    for (const [order, { seat, presence }] of shown.entries()) {
      const light = lights[order].view;
      const { x, y } = penlightSpot(seat);
      // 色はその人のスマホの色にそろえる。どのペンライトが自分のものか、色で見分けられるように。
      light.texture = (shapes[penlightPart(cheers, seat)] ?? shapes[0])[frame];
      light.position.set(x, y);
      light.zIndex = y;
      light.scale.set(scale * easeOutBack(presence));
      light.alpha = presence;
      light.rotation = swingAngle(beat, seat);
    }
  };
  view.sortableChildren = true;
  return view;
}

// 出ている人の席番号と出具合。消えている途中の人は直前の集計にだけいることがあるので、長いほうの席の数まで見る。
function presences({ cheers, now }: ReadonlyPlayState) {
  const count = Math.max(0, ...cheers.entries.slice(-2).map(({ value }) => value.lights.length));
  return Array.from({ length: count }, (_, seat) => ({
    seat,
    presence: penlightPresence(cheers, seat, now),
  })).filter(({ presence }) => presence > 0);
}

// 曲の最初の小節の頭から数えた拍。演奏が始まるまでは、同じ速さで揺れるだけでよい。
function beatsAt({ now, phases }: ReadonlyPlayState, song: Song): number {
  const start = latestPhaseOf(phases, "playing", now)?.time ?? 0;
  return (now - start - song.firstBarMs) / beatMs(song);
}

// 拍ちょうどで端まで振りきり、次の拍で反対の端に着く。人ごとに少しだけずらして、機械的にそろうのを避ける。
function swingAngle(beat: number, seat: number): number {
  const { angle, stagger } = PENLIGHT.swing;
  const delay = (((seat * 0.618) % 1) - 0.5) * stagger;
  return angle * Math.cos((beat - delay) * Math.PI);
}

/** 絵のまわりの余白。線がゆれてもはみ出さないぶん。 */
const MARGIN = PENLIGHT.glow.size + PENLIGHT.wobble.scale;
const SIZE = {
  width: PENLIGHT.width + MARGIN * 2,
  height: PENLIGHT.grip.length + PENLIGHT.length + MARGIN * 2,
};

// 持ち手の下端を軸にする。ここを中心に揺れる。
function createSprite() {
  const sprite = new Sprite();
  sprite.anchor.set(0.5, 1 - MARGIN / SIZE.height);
  return sprite;
}

function loadFrames(color: number) {
  return Promise.all(
    PENLIGHT.wobble.seeds.map((seed) =>
      Assets.load<Texture>({
        src: `data:image/svg+xml,${encodeURIComponent(createSvg(color, seed))}`,
        data: { resolution: TEXTURES.resolution },
      }),
    ),
  );
}

// 持ち手の下端を原点に描いて、ゆれのフィルタでくるむ。scripts/make-character-frames.ts と同じゆらし方。
function createSvg(color: number, seed: number) {
  const { width, length, grip, glow, wobble } = PENLIGHT;
  const tube = { x: -width / 2, y: -grip.length - length };
  const [fill, ink] = [color, COLORS.ink].map((value) => new Color(value).toHex());
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE.width}" height="${SIZE.height}">` +
    `<filter id="wobble" filterUnits="userSpaceOnUse" x="0" y="0" width="${SIZE.width}" height="${SIZE.height}" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="${wobble.frequency}" numOctaves="2" seed="${seed}" result="noise"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="noise" scale="${wobble.scale}" xChannelSelector="R" yChannelSelector="G"/>` +
    `</filter>` +
    `<g filter="url(#wobble)"><g transform="translate(${SIZE.width / 2} ${SIZE.height - MARGIN})">` +
    `<rect x="${tube.x - glow.size}" y="${tube.y - glow.size}" width="${width + glow.size * 2}" height="${length + glow.size * 2}" rx="${width / 2 + glow.size}" fill="${fill}" fill-opacity="${glow.alpha}"/>` +
    `<rect x="${tube.x}" y="${tube.y}" width="${width}" height="${length + width / 2}" rx="${width / 2}" fill="${fill}" stroke="${ink}" stroke-width="${OUTLINE_WIDTH}"/>` +
    `<rect x="${-grip.width / 2}" y="${-grip.length}" width="${grip.width}" height="${grip.length}" rx="6" fill="${ink}"/>` +
    `</g></g></svg>`
  );
}
