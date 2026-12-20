import { Container, Sprite } from "pixi.js";
import { DANCE, JUDGE_EFFECT, READY_MARK, RESULT, type Part } from "#/config";
import { backTimes } from "#/controller/back";
import type { ResultSummary } from "#/controller/result";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { frameNow, loadTexture } from "#/renderer/pixi/character";
import { countRatio, dancePose } from "#/renderer/pixi/dance";
import { pop } from "#/renderer/pixi/easing";
import { createMark } from "#/renderer/pixi/ready-mark";
import { createOutlinedText, createText } from "#/renderer/pixi/text";
import type { Song } from "#/score/chart";

const STATS = ["combo", "perfect", "good", "miss"] as const;

type PartResult = ResultSummary["parts"][number];

// リザルトの 1 パートぶん。キャラと、その頭の上の点・さいこうコンボ・判定の割合と、戻るために叩いた印。
// 原点はキャラの足元の中央。キャラの絵は、プレイ中と同じく拍ごとに 2 コマを入れ替える。
export async function createResultPart(part: Part, state: ReadonlyPlayState, song: Song) {
  const { size } = RESULT.character;
  const [frames, hitFrames] = await Promise.all(
    [part.frames, part.hitFrames].map((urls) => Promise.all(urls.map(loadTexture))),
  );

  // figure は足元を軸に跳ねて傾き、中の character は体の中心でまわる。
  const character = new Sprite(frames[0]);
  character.anchor.set(0.5);
  character.y = -size / 2;
  character.setSize(size);
  const figure = new Container({ children: [character] });

  const points = createOutlinedText(RESULT.partPoints);
  points.anchor.set(0, 0.5);
  points.x = RESULT.partStats.left;
  const pointsY = -size - RESULT.partPoints.gap;
  const climb = RESULT.partPoints.rise / DANCE.zoom;

  const stats = RESULT.partStats;
  const pitch = (climb - stats.margin) / STATS.length;
  const lines = STATS.map((kind, index) => {
    const fontSize = kind === "combo" ? stats.fontSize : stats.judgeFontSize;
    const name = createText(fontSize, RESULT.ink);
    name.anchor.set(0, 0.5);
    name.x = stats.left;
    name.text = kind === "combo" ? stats.combo : JUDGE_EFFECT.grades[kind].word;
    const value = createText(fontSize, RESULT.ink);
    value.anchor.set(0, 0.5);
    value.x = stats.valueLeft;
    const line = new Container({ children: [name, value] });
    line.y = pointsY - climb + pitch * (index + 1);
    return { kind, line, value };
  });

  const ready = createMark(part.color);
  ready.position.set(RESULT.ready.x, RESULT.ready.y);

  const view = new Container({
    children: [points, ...lines.map(({ line }) => line), figure, ready],
  });
  return {
    view,
    /** このパートの結果を書く。beat はリザルトが出てからの拍、rate はチームのたたけた率 (0 から 1)。 */
    show: (result: PartResult, beat: number, rate: number) => {
      const pose = dancePose(beat, rate, result.ap ? "ap" : result.fc ? "fc" : "none");
      figure.y = -pose.y;
      figure.angle = pose.tilt;
      figure.scale.set(pose.scaleX, pose.scaleY);
      character.angle = pose.spin;
      character.texture = (pose.jumping ? hitFrames : frames)[frameNow(state, song)];

      const counted = countRatio(beat, result.percentage / 100);
      points.text = Math.round(result.points * counted).toLocaleString();
      points.y = pointsY - climb * counted;

      const { counts } = result;
      const judged = counts.perfect + counts.good + counts.miss;
      for (const { kind, line, value } of lines) {
        line.visible = points.y <= line.y - pitch;
        if (kind === "combo") {
          value.text = String(result.maxCombo);
        } else {
          value.text = `${judged > 0 ? Math.round((counts[kind] / judged) * 100) : 0}%`;
        }
      }

      const readyAt = backTimes(state, state.now).get(part.id);
      ready.visible = readyAt !== undefined;
      if (readyAt !== undefined) {
        const { from, popMs } = READY_MARK.pop;
        ready.scale.set(RESULT.ready.scale * pop((state.now - readyAt) / popMs, from, 1));
      }
    },
  };
}
