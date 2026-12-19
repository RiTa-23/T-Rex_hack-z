import { CLEAR, DANCE } from "#/config";
import { lerp } from "#/renderer/pixi/easing";

/** そのパートの出来。フルコンボとオールパーフェクトは、跳ね方が特別になる。 */
export type DanceGrade = "none" | "fc" | "ap";

/** キャラの姿。y は足元から浮いた高さ、tilt と spin は度。spin は体の中心で、tilt は足元でまわす。 */
export type DancePose = {
  y: number;
  tilt: number;
  spin: number;
  scaleX: number;
  scaleY: number;
  /** 跳ねている最中か。 */
  jumping: boolean;
};

export const REST_POSE: DancePose = {
  y: 0,
  tilt: 0,
  spin: 0,
  scaleX: 1,
  scaleY: 1,
  jumping: false,
};

// 0 が地面、1 がてっぺんの放物線。
const arc = (ratio: number) => 4 * ratio * (1 - ratio);

// すばやく上がり、てっぺんにとどまって、さいごに落ちる。
const hang = (ratio: number, up: number, down: number) => {
  if (ratio < up) return 1 - (1 - ratio / up) ** 2;
  if (ratio > 1 - down) return 1 - ((ratio - (1 - down)) / down) ** 2;
  return 1;
};

const easeInOut = (ratio: number) => (ratio < 0.5 ? 4 * ratio ** 3 : 1 - (-2 * ratio + 2) ** 3 / 2);

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/**
 * リザルトが出てから beat 拍めに、点をどこまで数えたか (0 から 1)。はじめはゆっくりで、だんだん速くなる。
 * rate はたたけた率 (0 から 1) で、高いほど速くなる度合いが強い。
 */
export function countRatio(beat: number, rate: number) {
  const [low, high] = CLEAR.countPower;
  return clamp01(beat / CLEAR.countBeats) ** lerp(low, high, clamp01(rate));
}

/** リザルトが出てから beat 拍めの姿。rate はチームのたたけた率 (0 から 1)。 */
export function dancePose(beat: number, rate: number, grade: DanceGrade): DancePose {
  const { step, crouch, jump, stretch, fc, ap, jumpBeat } = DANCE;
  const phase = beat - Math.floor(beat);
  const side = Math.floor(beat) % 2 === 0 ? 1 : -1;

  let air = arc(phase) * (step.height / jump.height[1]);
  let y = step.height * arc(phase);
  let squash = step.squash * Math.exp(-7 * phase);
  let tilt = step.tilt * side * Math.sin(Math.PI * phase);
  let spin = 0;
  let jumping = false;
  let grow = 1;

  const crouching = (beat - (jumpBeat - crouch.beats)) / crouch.beats;
  if (crouching >= 0 && crouching < 1) {
    y = 0;
    air = 0;
    squash = lerp(crouch.squash[0], crouch.squash[1], rate) * crouching ** 2;
    tilt *= 1 - crouching;
  }

  const beats = grade === "ap" ? ap.beats : 1;
  const ratio = (beat - jumpBeat) / beats;
  if (ratio >= 0 && ratio < 1) {
    jumping = true;
    squash = 0;
    const height = lerp(jump.height[0], jump.height[1], rate);
    if (grade === "none") {
      air = arc(ratio);
      y = height * air;
      tilt = jump.tilt * air;
    } else {
      const special = grade === "ap" ? ap : fc;
      const turning = clamp01((ratio - special.spin[0]) / (special.spin[1] - special.spin[0]));
      air = hang(ratio, special.up, special.down);
      y = (grade === "ap" ? ap.height : height * fc.heightScale) * air;
      tilt = 0;
      if (grade === "ap") {
        // 同じ速さでまわって、ピタッと止まる。
        spin = (360 * ap.turns + ap.stopTilt) * turning;
        grow = lerp(1, ap.grow, turning);
      } else {
        spin = 360 * fc.turns * easeInOut(turning);
      }
    }
  }

  const landed = beat - jumpBeat - beats;
  // 拍の途中で着地したら、次の拍まで地面で待ってから足踏みに戻る。
  if (landed >= 0 && beat < Math.ceil(jumpBeat + beats)) {
    y = 0;
    air = 0;
    tilt = 0;
  }
  if (landed >= 0 && landed < 1) {
    const deep =
      grade === "ap" ? ap.landSquash : lerp(jump.landSquash[0], jump.landSquash[1], rate);
    squash = Math.max(squash, deep * Math.exp(-5 * landed));
  }

  return {
    y,
    tilt,
    spin,
    scaleX: grow * (1 + squash * 0.8 - stretch.thin * air),
    scaleY: grow * (1 - squash + stretch.tall * air),
    jumping,
  };
}
