import { Container, Graphics, Sprite, Texture, type Text } from "pixi.js";
import { cssColor } from "#/css-color";
import { CLEAR, DANCE, JUDGE_EFFECT, READY_MARK, RESULT, TEXTURES, type Part } from "#/config";
import { readyTimes } from "#/controller/ready";
import type { ResultSummary } from "#/controller/result";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { frameNow, loadTexture } from "#/renderer/pixi/character";
import { countRatio, dancePose, REST_POSE } from "#/renderer/pixi/dance";
import { lerp, pop, sway } from "#/renderer/pixi/easing";
import { createMark } from "#/renderer/pixi/ready-mark";
import { createOutlinedText, createText, fitText } from "#/renderer/pixi/text";
import type { Song } from "#/score/chart";

const GRADES = ["perfect", "good", "miss"] as const;

type PartResult = ResultSummary["parts"][number];

// リザルトの 1 パートぶんの列。上から「いちばん!」の札・キャラ・楽器の札。
// 原点は揺れの中心 (列の上端から RESULT.parts.pivotY 下の、列の中央)。
// キャラは 1 体ずつ別の表示オブジェクト (character) にしてあり、あとから個別に動かせる。
// キャラの絵は、プレイ中と同じく拍ごとに 2 コマを入れ替える。
export async function createResultPart(part: Part, state: ReadonlyPlayState, song: Song) {
  const { pivotY, character: figureStyle } = RESULT.parts;
  const [frames, hitFrames] = await Promise.all(
    [part.frames, part.hitFrames].map((urls) => Promise.all(urls.map(loadTexture))),
  );

  const label = createWinnerLabel();
  const celebration = createCelebration();
  const character = new Sprite(frames[0]);
  character.anchor.set(0.5);
  character.position.set(figureStyle.size / 2);
  // キャラの絵の左上を原点にした入れ物。後光はキャラの後ろ、王冠ときらきらは手前。足元の中央を軸に動かす。
  const figure = new Container({
    children: [celebration.halo, character, celebration.front],
  });
  figure.pivot.set(figureStyle.size / 2, figureStyle.size);
  const feetY = figureStyle.top + figureStyle.size - pivotY;
  const card = createCard(part);
  card.view.y = RESULT.parts.card.top - pivotY;

  const points = createOutlinedText(CLEAR.partPoints);
  points.anchor.set(0, 0.5);
  points.x = CLEAR.partStats.left;
  const pointsY = figureStyle.top - pivotY - CLEAR.partPoints.gap;
  const stats = CLEAR.partStats;
  const climb = CLEAR.partPoints.rise / DANCE.zoom;
  const statKinds = ["combo", ...GRADES] as const;
  const statPitch = (climb - stats.margin) / statKinds.length;
  const statLines = statKinds.map((kind, index) => {
    const fontSize = kind === "combo" ? stats.fontSize : stats.judgeFontSize;
    const name = createText(fontSize, RESULT.ink);
    name.anchor.set(0, 0.5);
    name.x = stats.left;
    const { before, after } = RESULT.parts.card.combo;
    name.text = kind === "combo" ? `${before}${after}` : JUDGE_EFFECT.grades[kind].word;
    const value = createText(fontSize, RESULT.ink);
    value.anchor.set(0, 0.5);
    value.x = stats.valueLeft;
    const line = new Container({ children: [name, value] });
    line.y = pointsY - climb + statPitch * (index + 1);
    return { kind, line, value };
  });

  const ready = createMark(part.color);
  ready.position.set(CLEAR.ready.x, feetY + CLEAR.ready.y);

  const view = new Container({
    children: [label, points, ...statLines.map(({ line }) => line), figure, ready, card.view],
  });
  return {
    view,
    /**
     * このパートの結果を書く。winner はいちばんのパートか。sinceMs は、この列が揺れ始めてからのミリ秒。
     * dance を渡すと、列を揺らすかわりにキャラを踊らせる。beat はリザルトが出てからの拍、rate はチームのたたけた率。
     */
    show: (
      result: PartResult,
      winner: boolean,
      sinceMs: number,
      dance?: { beat: number; rate: number },
    ) => {
      const { rise, tilt, halfMs } = RESULT.parts.bob;
      const swing = !dance && sinceMs > 0 ? sway(sinceMs, halfMs) : 0;
      view.pivot.y = rise * swing;
      view.angle = tilt * swing;

      const decorated = winner && !RESULT.charactersOnly;
      label.visible = decorated;
      celebration.halo.visible = decorated;
      celebration.front.visible = decorated;
      const grade = result.ap ? "ap" : result.fc ? "fc" : "none";
      const pose = dance ? dancePose(dance.beat, dance.rate, grade) : REST_POSE;
      figure.y = feetY - pose.y;
      points.visible = RESULT.charactersOnly;
      const counted = countRatio(dance?.beat ?? 0, result.percentage / 100);
      points.text = Math.round(result.points * counted).toLocaleString();
      points.y = pointsY - climb * counted;
      const judged = GRADES.reduce((sum, grade) => sum + result.counts[grade], 0);
      for (const { kind, line, value } of statLines) {
        line.visible = RESULT.charactersOnly && points.y <= line.y - statPitch;
        if (kind === "combo") {
          value.text = String(result.maxCombo);
        } else {
          const percent = judged > 0 ? Math.round((result.counts[kind] / judged) * 100) : 0;
          value.text = `${percent}%`;
        }
      }
      figure.angle = pose.tilt;
      figure.scale.set(pose.scaleX, pose.scaleY);
      character.angle = pose.spin;
      character.texture = (decorated || pose.jumping ? hitFrames : frames)[frameNow(state, song)];
      character.setSize(figureStyle.size * (decorated ? figureStyle.winnerScale : 1));
      if (decorated) celebration.animate(Math.max(0, sinceMs));
      card.view.visible = !RESULT.charactersOnly;
      const readyAt = readyTimes(state, state.now).get(part.id);
      ready.visible = RESULT.charactersOnly && readyAt !== undefined;
      if (readyAt !== undefined) {
        const { from, popMs } = READY_MARK.pop;
        ready.scale.set(CLEAR.ready.scale * pop((state.now - readyAt) / popMs, from, 1));
      }
      card.show(result);
    },
    /** 列の高さ。達成の印が出ていると、そのぶん高い。 */
    height: (result: PartResult) => RESULT.parts.card.top + cardHeight(result),
  };
}

function cardHeight({ fc, ap }: PartResult) {
  const { height, badge } = RESULT.parts.card;
  return height + (fc || ap ? badge.grow : 0);
}

// 影つきの丸い札を描く。上端の中央が原点。border を渡すと、札の内側に枠を引く。
function drawPanel(
  graphics: Graphics,
  { width, height, radius }: { width: number; height: number; radius: number },
  color: number,
  shadow: { color: number; y: number },
  border?: { color: number; width: number },
) {
  graphics
    .clear()
    .roundRect(-width / 2, shadow.y, width, height, radius)
    .fill({ color: shadow.color })
    .roundRect(-width / 2, 0, width, height, radius)
    .fill({ color });
  if (!border) return graphics;
  const inset = border.width / 2;
  return graphics
    .roundRect(
      -width / 2 + inset,
      inset,
      width - border.width,
      height - border.width,
      radius - inset,
    )
    .stroke({ color: border.color, width: border.width });
}

function createWinnerLabel() {
  const { winner, pivotY } = RESULT.parts;
  const panel = drawPanel(
    new Graphics(),
    { width: winner.width, height: winner.height, radius: winner.height / 2 },
    winner.color,
    winner.shadow,
    winner.border,
  );
  panel.y = -winner.height / 2;
  const word = createText(winner.fontSize, winner.ink);
  word.text = winner.text;
  const view = new Container({ children: [panel, word] });
  view.y = winner.y - pivotY;
  return view;
}

// いちばんのパートの飾り。halo はキャラの後ろに置く後光、front は手前に置く王冠ときらきら。
function createCelebration() {
  const { halo: haloStyle, sparkles } = RESULT.parts;
  const halo = createHalo();
  const marks = sparkles.marks.map((mark) => {
    const word = createText(sparkles.fontSize, mark.color);
    word.text = mark.text;
    word.position.set(mark.x, mark.y);
    return { ...mark, word };
  });
  const front = new Container({ children: [createCrown(), ...marks.map(({ word }) => word)] });
  return {
    halo,
    front,
    animate: (sinceMs: number) => {
      const pulse = sway(sinceMs, haloStyle.pulse.halfMs);
      halo.scale.set(lerp(1, haloStyle.pulse.scale, pulse) / TEXTURES.resolution);
      halo.alpha = lerp(1, haloStyle.pulse.alpha, pulse);
      const { rise, scale, alpha, halfMs } = sparkles.twinkle;
      for (const { word, y, delayMs } of marks) {
        const twinkle = sinceMs > delayMs ? sway(sinceMs - delayMs, halfMs) : 0;
        word.y = y - rise * twinkle;
        word.scale.set(lerp(1, scale, twinkle));
        word.alpha = lerp(1, alpha, twinkle);
      }
    },
  };
}

// 後光。破線で縁取った楕円を、中心から外へ色が変わるように塗る。Graphics では破線を引けないので、canvas に描いて絵にする。
function createHalo() {
  const { x, y, width, height, inner, outer, stops, border } = RESULT.parts.halo;
  const canvas = document.createElement("canvas");
  canvas.width = width * TEXTURES.resolution;
  canvas.height = height * TEXTURES.resolution;
  const context = canvas.getContext("2d");
  if (context) {
    context.scale(TEXTURES.resolution, TEXTURES.resolution);
    const corner = Math.hypot(width / 2, height / 2);
    const gradient = context.createRadialGradient(
      width / 2,
      height / 2,
      0,
      width / 2,
      height / 2,
      corner,
    );
    gradient.addColorStop(stops[0], cssColor(inner));
    gradient.addColorStop(stops[1], cssColor(outer));
    context.fillStyle = gradient;
    context.beginPath();
    context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = cssColor(border.color);
    context.lineWidth = border.width;
    context.setLineDash([...border.dash]);
    context.beginPath();
    const inset = border.width / 2;
    context.ellipse(
      width / 2,
      height / 2,
      width / 2 - inset,
      height / 2 - inset,
      0,
      0,
      Math.PI * 2,
    );
    context.stroke();
  }
  const texture = Texture.from(canvas);
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.position.set(x + width / 2, y + height / 2);
  sprite.scale.set(1 / TEXTURES.resolution);
  sprite.on("destroyed", () => texture.destroy(true));
  return sprite;
}

// 王冠。80×58 の枠に描き、その中心を原点にして傾ける。下に、明るい色の影を落とす。
function createCrown() {
  const { x, y, scale, angle, fill, line, jewel, shadow } = RESULT.parts.crown;
  const draw = (colors: { fill: number; line: number; jewel: number }) => {
    const crown = new Graphics()
      .poly([10, 16, 26, 27, 40, 8, 54, 27, 70, 16, 65, 45, 15, 45])
      .fill({ color: colors.fill })
      .stroke({ color: colors.line, width: 4, join: "round" })
      .moveTo(16, 50)
      .lineTo(64, 50)
      .stroke({ color: colors.line, width: 4, cap: "round" })
      .circle(40, 35, 4)
      .fill({ color: colors.jewel });
    crown.pivot.set(40, 29);
    crown.scale.set(scale);
    crown.angle = angle;
    return crown;
  };
  const cast = draw({ fill: shadow.color, line: shadow.color, jewel: shadow.color });
  cast.y = shadow.y;
  const view = new Container({ children: [cast, draw({ fill, line, jewel })] });
  view.position.set(x, y);
  return view;
}

// 数字だけ大きく色を変えた 1 行。words を左から順に並べ、全体を中央に寄せる。並べた幅を返す。
// gaps は、となりの文字とのすき間。数 1 つなら、どのすき間も同じにする。
export function lineUp(words: readonly Text[], gaps: number | readonly number[]) {
  const gapAt = (index: number) => (typeof gaps === "number" ? gaps : (gaps[index] ?? 0));
  const width = words.reduce(
    (sum, word, index) => sum + word.width + (index > 0 ? gapAt(index - 1) : 0),
    0,
  );
  let left = -width / 2;
  for (const [index, word] of words.entries()) {
    word.x = left + word.width / 2;
    left += word.width + gapAt(index);
  }
  return width;
}

// 楽器ごとの札。上端の中央が原点。
function createCard(part: Part) {
  const style = RESULT.parts.card;
  const panel = new Graphics();
  const name = createText(style.name.fontSize, RESULT.ink);
  name.y = style.name.y;
  fitText(name, part.name, style.name.maxWidth);

  const plain = (text: string, y: number) => {
    const word = createText(style.row.fontSize, RESULT.ink);
    word.text = text;
    word.y = y;
    return word;
  };
  const strong = (y: number, fontSize: number = style.row.strongFontSize) => {
    const word = createText(fontSize, RESULT.strong);
    word.y = y;
    return word;
  };
  const points = [strong(style.points.y), plain(style.points.unit, style.points.y)];
  const combo = [
    plain(style.combo.before, style.combo.y),
    strong(style.combo.y),
    plain(style.combo.after, style.combo.y),
  ];

  const { line, xs, word: wordStyle, count } = style.judges;
  const rule = new Graphics();
  const [dash, space] = line.dash;
  for (let x = -line.width / 2; x < line.width / 2; x += dash + space) {
    rule.rect(x, line.y, Math.min(dash, line.width / 2 - x), 1);
  }
  rule.fill({ color: line.color });
  const judges = GRADES.map((grade, index) => {
    const word = createText(wordStyle.fontSize, RESULT.ink);
    word.text = JUDGE_EFFECT.grades[grade].word;
    word.position.set(xs[index], wordStyle.y);
    const number = strong(count.y, count.fontSize);
    number.x = xs[index];
    return { grade, word, number };
  });

  const badge = createBadge();
  const view = new Container({
    children: [
      panel,
      name,
      ...points,
      ...combo,
      rule,
      ...judges.flatMap(({ word, number }) => [word, number]),
      badge.view,
    ],
  });

  let drawnHeight = 0;
  return {
    view,
    show: (result: PartResult) => {
      const height = cardHeight(result);
      if (height !== drawnHeight) {
        drawnHeight = height;
        drawPanel(panel, { ...style, height }, style.color, style.shadow, {
          color: part.color,
          width: style.borderWidth,
        });
      }
      points[0].text = result.points.toLocaleString();
      lineUp(points, style.row.gap);
      combo[1].text = String(result.maxCombo);
      lineUp(combo, style.row.gap);
      for (const { grade, number } of judges) number.text = String(result.counts[grade]);
      badge.show(result);
    },
  };
}

// 達成の印。フルコンボかオールパーフェクトのときだけ、札のいちばん下に出す。
function createBadge() {
  const { badge } = RESULT.parts.card;
  const panel = new Graphics();
  const word = createText(badge.fontSize, RESULT.ink);
  const view = new Container({ children: [panel, word] });
  view.y = badge.y;
  let drawn = "";
  return {
    view,
    show: ({ fc, ap }: PartResult) => {
      view.visible = fc || ap;
      const text = ap ? badge.ap : badge.fc;
      if (!view.visible || text === drawn) return;
      drawn = text;
      word.text = text;
      const width = word.width + badge.paddingX * 2;
      panel
        .clear()
        .roundRect(-width / 2, -badge.height / 2, width, badge.height, badge.height / 2)
        .fill({ color: badge.color });
    },
  };
}
