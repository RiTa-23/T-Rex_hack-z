import { Container, Graphics } from "pixi.js";
import { LANE, PART, PARTS, SHEET, type PartId } from "#/config";
import type { Grade } from "#/controller/judge";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { barAt, pageStartMs, sheetPlace, type SheetLayout } from "#/score/sheet";
import type { ITimelineEntry } from "#/timeline/timeline";
import { easeOut, lerp, pop } from "./easing";
import { noise } from "./hand-draw";
import { partLeft } from "./part-place";
import { createSheetMarks } from "./sheet-marks";

// 背景の楽譜。白い紙のすぐ手前に置く。
// 五線譜を画面いっぱいに並べ、演奏中に叩いたところへ印を置く。横が拍で、高さがパート。
// うまく叩けると、花がレセプターから飛んできて咲く。
// うまく叩けなかったとき (Miss と、ノーツのないところを叩いたとき) は、同じ場所に小さな点だけが出る。
// 印はそのページのあいだ残り、ページが埋まると消えて、左上からまた並ぶ。
// 描かれるたびに state を読んで、いま出すぶんを並べ直す。
// 場所は叩いた時刻から決め、姿は叩いてからの経過だけで決まるので、こちらでは何も覚えない。
export function createSheet(state: ReadonlyPlayState, song: Song) {
  const view = new Container({ children: [createStaff()] });
  const kinds = createKinds(view);

  view.onRender = () => {
    const marks = marksOnScreen(state, song);
    const grades = gradesOf(state, marks);
    for (const { part, space, receptorX, takeFlowers, takeDots } of kinds) {
      const { good, bad } = split(marks, grades, part.id);
      const flowers = takeFlowers(good.length);
      for (const [index, mark] of good.entries()) {
        apply(flowers[index].view, mark, space, state);
        fly(flowers[index].view, mark, receptorX, state);
      }
      const dots = takeDots(bad.length);
      for (const [index, mark] of bad.entries()) apply(dots[index].view, mark, space, state);
    }
  };

  return view;
}

/** 五線の並べ方。段の数と 1 段の小節の数、段の左端と右端の x、1 段目のいちばん上の線の y、段と段の間、線と線の間。 */
export type StaffLayout = SheetLayout & {
  x: readonly [number, number];
  top: number;
  rowGap: number;
  lineGap: number;
};

// 楽譜の page ページ目 (0 から数える) を、そのページを演奏しおえたときの姿で描く。動かない。印刷に使う。
// hits と judges の time は、演奏の頭からのミリ秒。五線は layout のとおりに並べる。
export function createSheetPage(
  { hits, judges }: Pick<ReadonlyPlayState, "hits" | "judges">,
  song: Song,
  page: number,
  layout: StaffLayout,
) {
  const view = new Container({ children: [createStaff(layout)] });
  const marks = hits
    .between(pageStartMs(song, page, layout), pageStartMs(song, page + 1, layout))
    .map((hit) => ({ hit, bar: barAt(song, hit.time), alpha: 1 }));
  const grades = gradesOf({ judges }, marks);
  for (const { part, space, takeFlowers, takeDots } of createKinds(view)) {
    const { good, bad } = split(marks, grades, part.id);
    for (const [index, { view: flower }] of takeFlowers(good.length).entries()) {
      place(flower, good[index], space, layout);
    }
    for (const [index, { view: dot }] of takeDots(bad.length).entries()) {
      place(dot, bad[index], space, layout);
    }
  }
  return view;
}

// パートごとの花と点。五線の 4 つの間に、高い音のパートから順に上から置く。
function createKinds(view: Container) {
  const kinds = PARTS.map((part, index) => ({
    ...createSheetMarks(view, part),
    space: PARTS.length - 1 - index,
    receptorX: partLeft(index) + PART.width / 2,
  }));
  view.on("destroyed", () => kinds.forEach((kind) => kind.destroy()));
  return kinds;
}

// パート part の打鍵を、花にするもの (good) と点にするもの (bad) に分ける。
function split(marks: Mark[], grades: Map<string, Grade>, part: PartId) {
  const mine = marks
    .filter(({ hit }) => hit.value === part)
    .map((mark) => ({ ...mark, grade: grades.get(keyOf(mark.hit)) }));
  return {
    good: mine.filter(({ grade }) => grade === "perfect" || grade === "good"),
    bad: mine.filter(({ grade }) => grade !== "perfect" && grade !== "good"),
  };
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

// いま出す打鍵についた判定。打鍵と判定は、パートと時刻が同じもので結びつける。
function gradesOf(
  { judges }: Pick<ReadonlyPlayState, "judges">,
  marks: Mark[],
): Map<string, Grade> {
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
function rowTop(row: number, layout: StaffLayout) {
  return layout.top + row * layout.rowGap;
}

// 印を、楽譜の上の場所に置く。space は五線の何番目の間に置くか (上から 0)。
function place(view: Container, { bar }: Mark, space: number, layout: StaffLayout = SHEET) {
  const { row, along } = sheetPlace(bar, layout);
  view.position.set(
    lerp(layout.x[0], layout.x[1], along),
    rowTop(row, layout) + (space + 0.5) * layout.lineGap,
  );
}

// 印を、楽譜の上にぽんと出た姿にする。
function apply(view: Container, mark: Mark, space: number, { now }: ReadonlyPlayState) {
  place(view, mark, space);
  view.scale.set(pop(Math.max(0, now - mark.hit.time) / SHEET.pop.popMs, SHEET.pop.from, 1));
  view.alpha = mark.alpha;
}

// 咲く場所に置いた花を、レセプターから飛んでくる途中の場所へ戻す。飛び終わっていれば何もしない。
function fly(view: Container, { hit }: Mark, receptorX: number, { now }: ReadonlyPlayState) {
  const ratio = (now - hit.time) / SHEET.fly.ms;
  if (ratio >= 1) return;
  const along = easeOut(Math.max(0, ratio));
  view.position.set(
    lerp(receptorX, view.x, along),
    lerp(LANE.receptor.y, view.y, along) - SHEET.fly.arc * Math.sin(ratio * Math.PI),
  );
}

// 五線と小節線。段ごとに線を 5 本引き、小節の境目に縦の線を入れる。えんぴつで引いたように、少しゆらす。
function createStaff(layout: StaffLayout = SHEET) {
  const { rows, barsPerRow, x, lineGap } = layout;
  const { line } = SHEET;
  const staff = new Graphics();
  const wobble = (seed: number, index: number) => (noise(seed, index) - 0.5) * 2 * line.wobble;
  for (let row = 0; row < rows; row++) {
    const top = rowTop(row, layout);
    for (let index = 0; index < 5; index++) {
      const y = top + index * lineGap;
      const seed = row * 10 + index;
      staff.moveTo(x[0], y + wobble(seed, 0));
      for (let at = x[0] + line.step, step = 1; at < x[1]; at += line.step, step++) {
        staff.lineTo(at, y + wobble(seed, step));
      }
      staff.lineTo(x[1], y + wobble(seed, -1));
    }
    for (let bar = 0; bar <= barsPerRow; bar++) {
      const barX = lerp(x[0], x[1], bar / barsPerRow);
      const seed = 100 + row * 10 + bar;
      staff.moveTo(barX + wobble(seed, 0), top).lineTo(barX + wobble(seed, 1), top + 4 * lineGap);
    }
  }
  return staff.stroke({
    color: line.color,
    alpha: line.alpha,
    width: line.width,
    cap: "round",
    join: "round",
  });
}
