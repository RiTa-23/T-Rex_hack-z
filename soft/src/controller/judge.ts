import { GOOD_WINDOW_MS, type PartId } from "#/config";
import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

// 打鍵 1 つを判定する。notes はまだ取られていないノーツ。
// 同じパートで叩いた時刻に一番近いノーツが GOOD_WINDOW_MS の中にあれば、取ったことにして notes から抜く。
// 抜いてしまうので、1 つのノーツが 2 回取られることはない。
export function judge(notes: Timeline<PartId>, part: PartId, time: number): void {
  const distance = (note: ITimelineEntry<PartId>) => Math.abs(note.time - time);

  const nearest = notes
    .between(time - GOOD_WINDOW_MS, time + GOOD_WINDOW_MS)
    .filter((note) => note.value === part)
    // 同じ近さなら、先に来たほうを取る。
    .reduce<ITimelineEntry<PartId> | undefined>(
      (best, note) => (best && distance(best) <= distance(note) ? best : note),
      undefined,
    );

  if (nearest) notes.remove(nearest);
}
