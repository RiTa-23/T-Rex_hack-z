import { Container, Graphics, GraphicsContext, Text } from "pixi.js";
import {
  COLORS,
  FONT_FAMILY,
  JUDGE_EFFECT,
  LANE,
  OUTLINE_WIDTH,
  PART,
  TEXTURES,
  type Part,
} from "#/config";
import type { HitGrade, Judge } from "#/controller/judge";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import type { ITimelineEntry } from "#/timeline/timeline";
import { easeOut, lerp, pop } from "./easing";
import { createPool, type IPoolItem } from "./pool";

type GradeStyle = (typeof JUDGE_EFFECT.grades)[HitGrade];

// 判定が出たときの演出。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートの判定のうち、まだ演出が終わっていないぶんを並べ直す。
// 姿は判定からの経過時間だけで決まるので、こちらでは何も覚えない。
export function createJudgeEffect(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const shapes = createShapes(part.color);
  view.on("destroyed", () => shapes.destroy());

  // 判定の種類ごとに形が違うので、使い回しも種類ごとに分ける。
  // 通り過ぎたノーツ (Pass) は JUDGE_EFFECT.grades にないので、何も出ない。
  const kinds = Object.entries(JUDGE_EFFECT.grades).map(([grade, style]) => ({
    grade,
    takeEffects: createPool(() => addEffect(view, part, style, shapes)),
  }));

  view.onRender = () => applyEffects(kinds, judgesOnScreen(state, part), state.now);

  return view;
}

/** 判定の種類 1 つぶんの演出の出どころ。 */
type Kind = { grade: string; takeEffects: (count: number) => IEffect[] };

// 判定 1 つにつき、その種類の演出を 1 つ割り当てて、判定からの経過に合わせた姿にする。
function applyEffects(kinds: Kind[], judges: ITimelineEntry<Judge>[], now: number) {
  for (const { grade, takeEffects } of kinds) {
    const ofGrade = judges.filter((judge) => judge.value.grade === grade);
    const effects = takeEffects(ofGrade.length);
    for (const [index, judge] of ofGrade.entries()) {
      effects[index].apply((now - judge.time) / JUDGE_EFFECT.durationMs);
    }
  }
}

// このパートの判定のうち、いま演出の途中のもの。
function judgesOnScreen({ now, judges }: ReadonlyPlayState, part: Part) {
  return judges
    .between(now - JUDGE_EFFECT.durationMs, now)
    .filter((judge) => judge.value.part === part.id);
}

type Shapes = { ring: GraphicsContext; dot: GraphicsContext; destroy: () => void };

function createShapes(color: number): Shapes {
  const ring = new GraphicsContext()
    .circle(0, 0, LANE.receptor.radius)
    .stroke({ color, width: JUDGE_EFFECT.ring.width });
  const dot = new GraphicsContext()
    .circle(0, 0, JUDGE_EFFECT.dot.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  return {
    ring,
    dot,
    destroy: () => {
      ring.destroy();
      dot.destroy();
    },
  };
}

interface IEffect extends IPoolItem {
  /** ratio まで進んだときの姿にする。判定が出た瞬間が 0、消えるときが 1。 */
  apply: (ratio: number) => void;
}

function addEffect(parent: Container, part: Part, style: GradeStyle, shapes: Shapes): IEffect {
  const ring = new Graphics(shapes.ring);
  ring.visible = style.ringScale > 0;
  const dots = Array.from({ length: style.dots }, () => new Graphics(shapes.dot));
  const burst = new Container({ children: [ring, ...dots] });
  burst.position.set(PART.width / 2, LANE.receptor.y);

  const word = createWord(style.word, part.color);
  const view = parent.addChild(new Container({ children: [burst, word] }));

  return {
    view,
    apply: (ratio) => {
      applyRing(ring, style, ratio);
      applyDots(dots, style, ratio);
      applyWord(word, style, ratio);
    },
  };
}

// 輪を、レセプターから広がりながら薄くなる途中の姿にする。
function applyRing(ring: Graphics, style: GradeStyle, ratio: number) {
  ring.scale.set(lerp(0.9, style.ringScale, easeOut(ratio)));
  ring.alpha = 1 - ratio;
}

// つぶを、レセプターから散りながら小さくなる途中の姿にする。
function applyDots(dots: Graphics[], style: GradeStyle, ratio: number) {
  const distance = lerp(LANE.receptor.radius * 0.5, style.spread, easeOut(ratio));
  for (const [index, dot] of dots.entries()) {
    // 真上から始めて、ぐるりと等間隔に散らす。
    const angle = (index / dots.length) * Math.PI * 2 - Math.PI / 2;
    dot.position.set(Math.cos(angle) * distance, Math.sin(angle) * distance);
    dot.scale.set(1 - ratio * 0.7);
    dot.alpha = Math.min(1, (1 - ratio) * 2.5);
  }
}

// ことばを、ふくらんで出てから浮き上がって消える途中の姿にする。
function applyWord(word: Text, style: GradeStyle, ratio: number) {
  word.y = JUDGE_EFFECT.word.y - style.rise * easeOut(ratio);
  word.scale.set(pop(ratio, JUDGE_EFFECT.word.pop.from, JUDGE_EFFECT.word.pop.until));
  word.alpha = Math.min(1, ratio / 0.08, (1 - ratio) / 0.35);
}

function createWord(text: string, color: number) {
  const { fontSize, outlineWidth } = JUDGE_EFFECT.word;
  const word = new Text({
    text,
    style: {
      fontFamily: FONT_FAMILY,
      fontSize,
      fontWeight: "bold",
      fill: color,
      // 角を丸くつないで、やわらかい縁取りにする。
      stroke: { color: COLORS.ink, width: outlineWidth, join: "round" },
    },
    // 全体を拡大して表示してもぼやけないようにする。
    resolution: TEXTURES.resolution,
  });
  word.anchor.set(0.5);
  word.x = PART.width / 2;
  return word;
}
