import { SONG_SELECT, type PartId } from "#/config";
import { createScore, type Song } from "#/score/chart";

/** 選ぶ画面への入力。楽器を叩いても、キーボードやクリックでも、このどれかになる。 */
export type SelectInput = "prev" | "next" | "decide" | "cancel";

/** index は選んでいる曲。confirming は、決めたあとの「これで あそぶ?」を聞いているあいだ。 */
export type SelectState = { index: number; confirming: boolean };

/** 叩いたパートが、どの入力になるか。何もしないパートなら undefined。 */
export function inputOf(part: PartId): SelectInput | undefined {
  const inputs = ["prev", "next", "decide", "cancel"] as const;
  return inputs.find((input) => SONG_SELECT[input] === part);
}

// state のときに input が来たら、次はどうなるか。count は曲の数。start は、遊び始める曲の番号。
// 選んでいるあいだは左右に動き、端まで来たら反対の端に回る。decide で聞く段階に進む。
// 聞いているあいだは、decide で始め、cancel で選ぶ段階に戻る。左右には動かない。
export function nextSelect(
  state: SelectState,
  input: SelectInput,
  count: number,
): { state: SelectState; start?: number } {
  const { index, confirming } = state;
  if (confirming) {
    if (input === "decide") return { state, start: index };
    if (input === "cancel") return { state: { index, confirming: false } };
    return { state };
  }
  if (input === "prev") return { state: { index: (index - 1 + count) % count, confirming } };
  if (input === "next") return { state: { index: (index + 1) % count, confirming } };
  if (input === "decide") return { state: { index, confirming: true } };
  return { state };
}

/** 曲の速さを、ことばで書く。 */
export function speedLabel({ bpm }: Song): string {
  return SONG_SELECT.speeds.find(({ upTo }) => bpm < upTo)?.label ?? "";
}

/** 曲のテンポを「BPM 158」のように書く。じぶんの曲の BPM は小数のことがあるので、整数に丸める。 */
export function bpmLabel({ bpm }: Song): string {
  return `BPM ${Math.round(bpm)}`;
}

/** 曲を流し始めてから、最後のノーツを叩くまでのミリ秒。 */
export function playLengthMs(song: Song): number {
  return createScore(song, 0).entries.at(-1)?.time ?? 0;
}

/** 長さを「1ぷん 30びょう」のように書く。10 秒単位に丸める。 */
export function lengthLabel(ms: number): string {
  const seconds = Math.round(ms / 10_000) * 10;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest}びょう`;
  return rest === 0 ? `${minutes}ぷん` : `${minutes}ぷん ${rest}びょう`;
}
