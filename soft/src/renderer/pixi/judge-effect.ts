import { Container, Graphics, GraphicsContext, Text } from "pixi.js";
import { COLORS, JUDGE_EFFECT, LANE, OUTLINE_WIDTH, PART, TEXTURES, type Part } from "#/config";
import type { Grade } from "#/controller/judge";
import type { ReadonlyPlayState } from "#/play-store";

type GradeStyle = (typeof JUDGE_EFFECT.grades)[Grade];

// 判定が出たときの演出。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートの判定のうち、まだ演出が終わっていないぶんを並べ直す。
// 姿は判定からの経過時間だけで決まるので、こちらでは何も覚えない。
export function createJudgeEffect(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const shapes = createShapes(part.color);
  view.on("destroyed", () => shapes.destroy());

  // 判定の種類ごとに形が違うので、使い回しも種類ごとに分ける。
  const pools = new Map<Grade, Effect[]>();
  const poolOf = (grade: Grade) => {
    const pool = pools.get(grade) ?? [];
    pools.set(grade, pool);
    return pool;
  };

  view.onRender = () => {
    for (const pool of pools.values()) {
      for (const effect of pool) effect.view.visible = false;
    }

    const used = new Map<Grade, number>();
    for (const judge of judgesOnScreen(state, part)) {
      const { grade } = judge.value;
      const pool = poolOf(grade);
      const index = used.get(grade) ?? 0;
      used.set(grade, index + 1);

      pool[index] ??= addEffect(view, part, JUDGE_EFFECT.grades[grade], shapes);
      pool[index].view.visible = true;
      pool[index].apply((state.now - judge.time) / JUDGE_EFFECT.durationMs);
    }
  };

  return view;
}

// このパートの判定のうち、いま演出の途中のもの。
function judgesOnScreen({ now, judges }: ReadonlyPlayState, part: Part) {
  return (
    judges
      // between は終わりを含まないので、今ちょうど出た判定も入るように少し先まで取る。
      .between(now - JUDGE_EFFECT.durationMs, now + 1)
      .filter((judge) => judge.value.part === part.id)
  );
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

type Effect = {
  view: Container;
  /** ratio まで進んだときの姿にする。判定が出た瞬間が 0、消えるときが 1。 */
  apply: (ratio: number) => void;
};

function addEffect(parent: Container, part: Part, style: GradeStyle, shapes: Shapes): Effect {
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
      const spread = easeOut(ratio);

      ring.scale.set(lerp(0.9, style.ringScale, spread));
      ring.alpha = 1 - ratio;

      for (const [index, dot] of dots.entries()) {
        // 真上から始めて、ぐるりと等間隔に散らす。
        const angle = (index / dots.length) * Math.PI * 2 - Math.PI / 2;
        const distance = lerp(LANE.receptor.radius * 0.5, style.spread, spread);
        dot.position.set(Math.cos(angle) * distance, Math.sin(angle) * distance);
        dot.scale.set(1 - ratio * 0.7);
        dot.alpha = Math.min(1, (1 - ratio) * 2.5);
      }

      word.y = JUDGE_EFFECT.word.y - style.rise * spread;
      word.scale.set(popScale(ratio));
      word.alpha = Math.min(1, ratio / 0.08, (1 - ratio) / 0.35);
    },
  };
}

function createWord(text: string, color: number) {
  const { fontFamily, fontSize, outlineWidth } = JUDGE_EFFECT.word;
  const word = new Text({
    text,
    style: {
      fontFamily,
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

function lerp(from: number, to: number, ratio: number) {
  return from + (to - from) * ratio;
}

// はじめ速く、だんだんゆっくり。
function easeOut(ratio: number) {
  return 1 - (1 - ratio) ** 3;
}

// 小さいところから少し行きすぎるまでふくらんで、元の大きさに落ち着く。
function popScale(ratio: number) {
  const POP = 0.25;
  if (ratio >= POP) return 1;
  const t = ratio / POP;
  const overshoot = 1.7;
  return 0.6 + 0.4 * (1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2);
}
