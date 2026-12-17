import { SONG_SELECT, type PartId } from "#/config";
import { createScore, type Song } from "#/score/chart";

/** 叩いたパートでどうするか。move は選んでいる曲を index に動かす。decide は index の曲に決める。 */
export type SelectAction = { type: "move"; index: number } | { type: "decide"; index: number };

// いま index の曲を選んでいるときに、part が叩かれたらどうするか。count は曲の数。
// 端まで来たら反対の端に回る。何もしないパートなら undefined。
export function actionOf(part: PartId, index: number, count: number): SelectAction | undefined {
  if (part === SONG_SELECT.prev) return { type: "move", index: (index - 1 + count) % count };
  if (part === SONG_SELECT.next) return { type: "move", index: (index + 1) % count };
  if ((SONG_SELECT.decide as readonly PartId[]).includes(part)) return { type: "decide", index };
  return undefined;
}

/** 曲の速さを、ことばで書く。 */
export function speedLabel({ bpm }: Song): string {
  return SONG_SELECT.speeds.find(({ upTo }) => bpm < upTo)?.label ?? "";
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
