import { GOOD_WINDOW_MS, PERFECT_WINDOW_MS, type PartId } from "#/config";
import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

/** 判定の良し悪し。Miss は、叩かれないまま取れなくなったノーツにつく。 */
export type Grade = "perfect" | "good" | "miss";

/** ノーツ 1 つぶんの判定。 */
export type Judge = { part: PartId; grade: Grade };

type JudgeState = { notes: Timeline<PartId>; judges: Timeline<Judge> };

// 打鍵 1 つを判定する。
// 同じパートのまだ判定されていないノーツのうち、叩いた時刻に一番近いものが GOOD_WINDOW_MS の中にあれば、
// notes から抜いて judges に Perfect か Good を記録する。抜いてしまうので、1 つのノーツが 2 回判定されることはない。
// 幅の中にノーツがなければ何も記録しない (空打ちは Miss にしない)。
export function judge({ notes, judges }: JudgeState, part: PartId, time: number): void {
  const distance = (note: ITimelineEntry<PartId>) => Math.abs(note.time - time);

  const nearest = notes
    .between(time - GOOD_WINDOW_MS, time + GOOD_WINDOW_MS)
    .filter((note) => note.value === part)
    // 同じ近さなら、先に来たほうを取る。
    .reduce<ITimelineEntry<PartId> | undefined>(
      (best, note) => (best && distance(best) <= distance(note) ? best : note),
      undefined,
    );
  if (!nearest) return;

  notes.remove(nearest);
  const grade = distance(nearest) <= PERFECT_WINDOW_MS ? "perfect" : "good";
  judges.add({ time, value: { part, grade } });
}

// 叩かれないまま、now の時点でもう取れなくなったノーツを Miss にする。
// notes から抜いて、取れなくなった時刻 (ノーツの時刻 + GOOD_WINDOW_MS) で judges に記録する。
// 呼ぶ間隔が空いても、記録される時刻は変わらない。
export function judgeMisses({ notes, judges }: JudgeState, now: number): void {
  const missed = notes.between(-Infinity, now - GOOD_WINDOW_MS);
  notes.remove(missed);
  judges.add(
    missed.map((note) => ({
      time: note.time + GOOD_WINDOW_MS,
      value: { part: note.value, grade: "miss" },
    })),
  );
}
