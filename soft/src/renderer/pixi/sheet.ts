import { Container, Graphics, GraphicsContext, type Renderer } from "pixi.js";
import { PARTS, SHEET, type Part, type PartId } from "#/config";
import type { Grade } from "#/controller/judge";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { barAt, pageStartMs, rowMoods, sheetPlace, type Mood } from "#/score/sheet";
import type { ITimelineEntry } from "#/timeline/timeline";
import { lerp, pop } from "./easing";
import { fitToScreen } from "./fit";
import { createPool, type IPoolItem } from "./pool";

const WHITE = 0xffffff;
const MOODS = ["calm", "normal", "lively"] as const satisfies readonly Mood[];

// 背景の楽譜。白い紙のすぐ手前に置く。
// 五線譜を画面いっぱいに並べ、演奏中に叩いたところへ印を置く。横が拍で、高さがパート。
// うまく叩けると、その段の雰囲気に合わせた形の印が出る。
// うまく叩けなかったとき (Miss と、ノーツのないところを叩いたとき) は、同じ場所に小さな点だけが出る。
// 印はそのページのあいだ残り、ページが埋まると消えて、左上からまた並ぶ。
// 描かれるたびに state を読んで、いま出すぶんを並べ直す。
// 場所は叩いた時刻から決め、姿は叩いてからの経過だけで決まるので、こちらでは何も覚えない。
export function createSheet(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const view = new Container({ children: [createStaff()] });
  const moods = rowMoods(song, SHEET.barsPerRow, SHEET.mood);
  // 五線の 4 つの間に、高い音のパートから順に上から置く。
  const kinds = PARTS.map((part, index) => ({
    ...createKind(view, part),
    space: PARTS.length - 1 - index,
  }));
  view.on("destroyed", () => kinds.forEach((kind) => kind.destroy()));

  view.onRender = () => {
    const marks = marksOnScreen(state, song);
    const grades = gradesOf(state, marks);
    for (const { part, space, take, takeDots } of kinds) {
      const mine = marks
        .filter(({ hit }) => hit.value === part.id)
        .map((mark) => ({ ...mark, grade: grades.get(keyOf(mark.hit)) }));
      const good = mine.filter(({ grade }) => grade === "perfect" || grade === "good");
      const bad = mine.filter(({ grade }) => grade !== "perfect" && grade !== "good");
      for (const mood of MOODS) {
        const same = good.filter(({ bar }) => moodAt(moods, bar) === mood);
        const views = take[mood](same.length);
        for (const [index, mark] of same.entries()) apply(views[index].view, mark, space, state);
      }
      const dots = takeDots(bad.length);
      for (const [index, mark] of bad.entries()) apply(dots[index].view, mark, space, state);
    }
  };

  fitToScreen(view, renderer);
  return view;
}

/** いま出す打鍵 1 つぶん。bar は叩いたところの小節の位置 (小数)、alpha はページの入れ替わりに合わせた濃さ。 */
type Mark = { hit: ITimelineEntry<PartId>; bar: number; alpha: number };

// いま出す打鍵。いまのページのあいだの演奏中の打鍵は、ずっと残す。
// ページが替わった直後は、前のページの打鍵も、薄くしながら少しだけ出す。
// 準備の打鍵や、終わったあとの打鍵は入れない。
function marksOnScreen({ now, hits, phases }: ReadonlyPlayState, song: Song): Mark[] {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return [];
  // 終わる時刻は、ゲームが始まったときにもう記録されている。
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  const end = finished?.time ?? Infinity;
  // 演奏が終わったあとは、最後のページを出したままにする。
  const current = sheetPlace(barAt(song, Math.min(now, end) - playing.time), SHEET).page;
  const currentStart = playing.time + pageStartMs(song, current, SHEET);
  const fading = 1 - (now - currentStart) / SHEET.turnMs;
  const oldest = current > 0 && fading > 0 ? current - 1 : current;
  return hits
    .between(playing.time + pageStartMs(song, oldest, SHEET), end)
    .filter((hit) => hit.time <= now)
    .map((hit) => ({
      hit,
      bar: barAt(song, hit.time - playing.time),
      alpha: hit.time < currentStart ? fading : 1,
    }));
}

// 小節の位置 bar がある段の雰囲気。譜面が終わったあとは、ふつう。
function moodAt(moods: readonly Mood[], bar: number): Mood {
  return moods[Math.floor(Math.max(0, bar) / SHEET.barsPerRow)] ?? "normal";
}

// いま出す打鍵についた判定。打鍵と判定は、パートと時刻が同じもので結びつける。
function gradesOf({ judges }: ReadonlyPlayState, marks: Mark[]): Map<string, Grade> {
  if (marks.length === 0) return new Map();
  return new Map(
    judges
      .between(marks[0].hit.time, Infinity)
      .map((judge) => [keyOf({ value: judge.value.part, time: judge.time }), judge.value.grade]),
  );
}

function keyOf({ value, time }: ITimelineEntry<PartId>) {
  return `${value}:${time}`;
}

// row 段目のいちばん上の線の y。
function rowTop(row: number) {
  return SHEET.top + row * SHEET.rowGap;
}

// 印を、楽譜の上にぽんと出た姿にする。space は五線の何番目の間に置くか (上から 0)。
function apply(
  view: Container,
  { hit, bar, alpha }: Mark,
  space: number,
  { now }: ReadonlyPlayState,
) {
  const { row, along } = sheetPlace(bar, SHEET);
  view.position.set(
    lerp(SHEET.x[0], SHEET.x[1], along),
    rowTop(row) + (space + 0.5) * SHEET.lineGap,
  );
  view.scale.set(pop(Math.max(0, now - hit.time) / SHEET.pop.popMs, SHEET.pop.from, 1));
  view.alpha = alpha;
}

// 五線と小節線。段ごとに線を 5 本引き、小節の境目に縦の線を入れる。
function createStaff() {
  const { rows, barsPerRow, x, lineGap, line } = SHEET;
  const staff = new Graphics();
  for (let row = 0; row < rows; row++) {
    const top = rowTop(row);
    for (let index = 0; index < 5; index++) {
      staff.moveTo(x[0], top + index * lineGap).lineTo(x[1], top + index * lineGap);
    }
    for (let bar = 0; bar <= barsPerRow; bar++) {
      const barX = lerp(x[0], x[1], bar / barsPerRow);
      staff.moveTo(barX, top).lineTo(barX, top + 4 * lineGap);
    }
  }
  return staff.stroke({ color: line.color, width: line.width, cap: "round" });
}

// パート 1 つぶんの印と点。形はパートの色で 1 度だけ作り、使い回す。
function createKind(parent: Container, part: Part) {
  const shapes = {
    calm: createCircleShape(part.color, SHEET.mark.calm.radius),
    normal: createFlowerShape(part.color),
    lively: createStarShape(part.color),
    dot: createCircleShape(part.color, SHEET.dot.radius),
  };
  const poolOf = (shape: GraphicsContext) =>
    createPool((): IPoolItem => ({ view: parent.addChild(new Graphics(shape)) }));
  return {
    part,
    take: {
      calm: poolOf(shapes.calm),
      normal: poolOf(shapes.normal),
      lively: poolOf(shapes.lively),
    },
    takeDots: poolOf(shapes.dot),
    destroy: () => Object.values(shapes).forEach((shape) => shape.destroy()),
  };
}

// 白いふちのついた丸。
function createCircleShape(color: number, radius: number) {
  return new GraphicsContext()
    .circle(0, 0, radius)
    .fill({ color })
    .stroke({ color: WHITE, width: SHEET.rim });
}

// 花びら 5 枚の花。白いふちをつける。
function createFlowerShape(color: number) {
  const { radius, center } = SHEET.mark.normal;
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * radius * 0.56, y: Math.sin(angle) * radius * 0.56 };
  });
  const shape = new GraphicsContext();
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46 + SHEET.rim);
  shape.fill({ color: WHITE });
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46);
  shape.fill({ color });
  return shape.circle(0, 0, radius * 0.36).fill({ color: center });
}

// 角が 5 つの星。白いふちをつける。
function createStarShape(color: number) {
  const { radius } = SHEET.mark.lively;
  return new GraphicsContext()
    .star(0, 0, 5, radius, radius * 0.5)
    .fill({ color })
    .stroke({ color: WHITE, width: SHEET.rim, join: "round" });
}
