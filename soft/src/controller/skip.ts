import { COUNTDOWN_MS, FINISH, JUDGE_WINDOW_MS, type PartId } from "#/config";
import type { Grade, Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { createScore, type Song } from "#/score/chart";
import type { Timeline } from "#/timeline/timeline";

/** リザルトへ飛ぶときの出来。ap は全員オールパーフェクト、fc は全員フルコンボ、mixed は 8 割ほど叩けた出来。 */
export type ResultSkip = "ap" | "fc" | "mixed";

/** URL の ?result=。付けると、演奏を飛ばしてリザルトから始める。ap・fc のほかの値は mixed になる。 */
export type ResultSearch = { result?: ResultSkip };

export function readResultSkip(search: Record<string, unknown>): ResultSearch {
  const value = search.result;
  if (value === undefined) return {};
  return { result: value === "ap" || value === "fc" ? value : "mixed" };
}

const GRADES: Record<ResultSkip, readonly Grade[]> = {
  ap: ["perfect"],
  fc: ["perfect", "good"],
  mixed: ["perfect", "perfect", "good", "good", "miss"],
};

type SkipState = {
  score: Timeline<PartId>;
  judges: Timeline<Judge>;
  phases: Timeline<Phase>;
};

// 曲 song を遊びおえたことにして、時刻 time にリザルトを出す。
// 譜面を time より前に置き、ノーツをすべて判定済みにする。
export function skipToResult(
  { score, judges, phases }: SkipState,
  time: number,
  song: Song,
  skip: ResultSkip,
): void {
  const finishedAt = time - FINISH.holdMs;
  const lastNote = createScore(song, 0).entries.at(-1)?.time ?? 0;
  const playAt = finishedAt - FINISH.delayMs - JUDGE_WINDOW_MS.miss - lastNote;
  const entries = [...createScore(song, playAt).entries];
  const counts = new Map<PartId, number>();

  score.add(entries);
  judges.add(
    entries.map(({ time, value: part }) => {
      const index = counts.get(part) ?? 0;
      counts.set(part, index + 1);
      return { time, value: { part, grade: GRADES[skip][index % GRADES[skip].length] } };
    }),
  );
  phases.add([
    { time: playAt - COUNTDOWN_MS, value: "countdown" },
    { time: playAt, value: "playing" },
    { time: finishedAt, value: "finished" },
    { time, value: "result" },
  ]);
}
