import { GOOD_WINDOW_MS, type PartId } from "#/config";
import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

/** 判定の良し悪し。いま judge が出すのは good だけ。 */
export type Grade = "perfect" | "good" | "miss";

/** 取れたノーツ 1 つぶんの判定。 */
export type Judge = { part: PartId; grade: Grade };

// 打鍵 1 つを判定する。
// 同じパートのまだ取られていないノーツのうち、叩いた時刻に一番近いものが GOOD_WINDOW_MS の中にあれば、
// notes から抜いて judges に Good を記録する。抜いてしまうので、1 つのノーツが 2 回取られることはない。
export function judge(
  { notes, judges }: { notes: Timeline<PartId>; judges: Timeline<Judge> },
  part: PartId,
  time: number,
): void {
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
  judges.add({ time, value: { part, grade: "good" } });
}
