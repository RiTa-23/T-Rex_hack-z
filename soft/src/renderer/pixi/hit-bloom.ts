import { Container, Graphics, GraphicsContext, type Renderer } from "pixi.js";
import { BACKGROUND, HIT_BLOOM, PARTS, type Part, type PartId } from "#/config";
import type { Grade } from "#/controller/judge";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { ITimelineEntry } from "#/timeline/timeline";
import { lerp, pop } from "./easing";
import { fitToScreen } from "./fit";
import {
  pictureAlpha,
  pictureIndex,
  pictureStartMs,
  playProgress,
  type PlayProgress,
} from "./play-progress";
import { createPool, type IPoolItem } from "./pool";
import { createStaffClock, staffPlace, type StaffClock } from "./staff";

const WHITE = 0xffffff;
const FROMS = BACKGROUND.pictures.map(({ from }) => from);

// 演奏中に叩くと背景に咲くもの。背景のすぐ手前に置く。
// 画面いっぱいの五線譜の上に、叩いた順に左上から右下へ並ぶ。横が時間で、線がパート。
// うまく叩けると花が 1 輪咲く。
// うまく叩けなかったとき (Miss と、ノーツのないところを叩いたとき) は、同じ場所に小さな点だけが出る。
// 咲いたものは、その絵が出ているあいだずっと残り、絵が替わるときに前の絵と一緒に消える。
// 描かれるたびに state を読んで、いま出すぶんを並べ直す。
// 場所は叩いた時刻から決め、姿は叩いてからの経過だけで決まる。
export function createHitBloom(renderer: Renderer, state: ReadonlyPlayState) {
  const view = new Container();
  const lines = view.addChild(createStaffLines());
  const kinds = PARTS.map((part, line) => ({ ...createKind(view, part), line }));
  const clockOf = createClocks(state);
  view.on("destroyed", () => kinds.forEach((kind) => kind.destroy()));

  view.onRender = () => {
    const progress = playProgress(state.phases, state.now);
    lines.alpha = pictureAlpha(progress, FROMS[0], BACKGROUND.fadeMs);
    const blooms = progress ? bloomsOnScreen(state, progress) : [];
    const grades = gradesOf(state, blooms);
    for (const { part, line, takeFlowers, takeDots } of kinds) {
      const mine = blooms
        .filter(({ hit }) => hit.value === part.id)
        .map((bloom) => ({
          ...bloom,
          grade: grades.get(keyOf(bloom.hit)),
          place: placeOf(clockOf(progress!, bloom.picture)(bloom.hit.time), line),
        }));
      const good = mine.filter(({ grade }) => grade === "perfect" || grade === "good");
      const bad = mine.filter(({ grade }) => grade !== "perfect" && grade !== "good");
      const flowers = takeFlowers(good.length);
      const dots = takeDots(bad.length);
      for (const [index, { hit, alpha, place }] of good.entries()) {
        applyOnLine(flowers[index].view, place, hit.time, state.now, alpha);
      }
      for (const [index, { hit, alpha, place }] of bad.entries()) {
        applyOnLine(dots[index].view, place, hit.time, state.now, alpha);
      }
    }
  };

  fitToScreen(view, renderer);
  return view;
}

/** いま出す打鍵 1 つぶん。picture は叩いたときの絵の番号、alpha は絵の入れ替わりに合わせた濃さ。 */
type Bloom = { hit: ITimelineEntry<PartId>; picture: number; alpha: number };

type Place = { x: number; y: number };

// index 番目の絵が出はじめる時刻。
function startOf(progress: PlayProgress, index: number) {
  return progress.startAt + pictureStartMs(progress, FROMS[index]);
}

// いま出す打鍵。いまの絵が出てからの演奏中の打鍵は、ずっと残す。
// 絵が替わっている途中は、前の絵のあいだの打鍵も、だんだん薄くしながら出す。
// 準備の打鍵や、終わったあとの打鍵は入れない。
function bloomsOnScreen({ now, hits }: ReadonlyPlayState, progress: PlayProgress): Bloom[] {
  const current = pictureIndex(progress, FROMS);
  if (current < 0) return [];
  const currentStart = startOf(progress, current);
  const fading = 1 - (now - currentStart) / BACKGROUND.fadeMs;
  const oldest = current > 0 && fading > 0 ? current - 1 : current;
  return hits
    .between(startOf(progress, oldest), progress.startAt + progress.lengthMs)
    .filter((hit) => hit.time <= now)
    .map((hit) =>
      hit.time < currentStart
        ? { hit, picture: oldest, alpha: fading }
        : { hit, picture: current, alpha: 1 },
    );
}

// 絵ごとの、時刻を楽譜の上の進み具合に直す時計。
// 譜面と演奏の長さが変わらないあいだは同じものを使い回し、毎フレーム作り直さない。
function createClocks({ score }: ReadonlyPlayState) {
  let key = "";
  let clocks: StaffClock[] = [];
  return (progress: PlayProgress, picture: number): StaffClock => {
    const next = `${progress.startAt}:${progress.lengthMs}:${score.entries.length}`;
    if (next !== key) {
      key = next;
      const times = score.entries.map(({ time }) => time);
      // 終わる時刻が分からないときは、最後のノーツまでを 1 ページにする。
      const end = Number.isFinite(progress.lengthMs)
        ? progress.startAt + progress.lengthMs
        : Math.max(progress.startAt + 1, ...times);
      clocks = FROMS.map((_, index) => {
        const from = startOf(progress, index);
        const to = index + 1 < FROMS.length ? Math.min(end, startOf(progress, index + 1)) : end;
        return createStaffClock(times, from, to, HIT_BLOOM.staff.rest);
      });
    }
    return clocks[picture];
  };
}

// 楽譜の上の進み具合と、線の番号 (上から何本目か) を、画面の場所に直す。
function placeOf(progress: number, line: number): Place {
  const { rows, x, top, rowGap, lineGap } = HIT_BLOOM.staff;
  const { row, along } = staffPlace(progress, rows);
  return { x: lerp(x[0], x[1], along), y: top + row * rowGap + line * lineGap };
}

// 五線譜の線。段ごとに、パートの数だけ引く。
function createStaffLines() {
  const { rows, x, top, rowGap, lineGap, line } = HIT_BLOOM.staff;
  const lines = new Graphics();
  for (let row = 0; row < rows; row++) {
    for (let index = 0; index < PARTS.length; index++) {
      const y = top + row * rowGap + index * lineGap;
      lines.moveTo(x[0], y).lineTo(x[1], y);
    }
  }
  return lines.stroke({ color: line.color, alpha: line.alpha, width: line.width, cap: "round" });
}

// いま出す打鍵についた判定。打鍵と判定は、パートと時刻が同じもので結びつける。
function gradesOf({ judges }: ReadonlyPlayState, blooms: Bloom[]): Map<string, Grade> {
  if (blooms.length === 0) return new Map();
  return new Map(
    judges
      .between(blooms[0].hit.time, Infinity)
      .map((judge) => [keyOf({ value: judge.value.part, time: judge.time }), judge.value.grade]),
  );
}

function keyOf({ value, time }: ITimelineEntry<PartId>) {
  return `${value}:${time}`;
}

// 0 以上 1 未満の、決まった並びの乱数。同じ seed と salt なら、いつも同じ値になる。
function random(seed: number, salt: number) {
  const value = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

// 出てから since ミリ秒たったときの、ふくらみ。ふくらみきったら 1 のまま。
function popOf(since: number) {
  return pop(Math.max(0, since) / HIT_BLOOM.pop.popMs, HIT_BLOOM.pop.from, 1);
}

// 花や点を、線の上にぽんと出た姿にする。
function applyOnLine(bloom: Container, place: Place, time: number, now: number, alpha: number) {
  bloom.position.set(place.x, place.y);
  bloom.scale.set(popOf(now - time));
  bloom.rotation = (random(time, 3) - 0.5) * 0.8;
  bloom.alpha = alpha;
}

// パート 1 つぶんの花と点。形はパートの色で 1 度だけ作り、使い回す。
function createKind(parent: Container, part: Part) {
  const flower = createFlowerShape(part.color);
  const dot = new GraphicsContext()
    .circle(0, 0, HIT_BLOOM.dot.radius)
    .fill({ color: part.color })
    .stroke({ color: WHITE, width: HIT_BLOOM.rim });
  const add = (shape: GraphicsContext) => (): IPoolItem => ({
    view: parent.addChild(new Graphics(shape)),
  });
  return {
    part,
    takeFlowers: createPool(add(flower)),
    takeDots: createPool(add(dot)),
    destroy: () => {
      flower.destroy();
      dot.destroy();
    },
  };
}

// 花びら 5 枚の花。白いふちをつけて、どの絵の上でも見えるようにする。
function createFlowerShape(color: number) {
  const { radius, center } = HIT_BLOOM.flower;
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * radius * 0.56, y: Math.sin(angle) * radius * 0.56 };
  });
  const shape = new GraphicsContext();
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46 + HIT_BLOOM.rim);
  shape.fill({ color: WHITE });
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46);
  shape.fill({ color });
  return shape.circle(0, 0, radius * 0.36).fill({ color: center });
}
