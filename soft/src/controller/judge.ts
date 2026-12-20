import { JUDGE_WINDOW_MS, type PartId } from "#/config";
import type { IReadonlyTimeline, ITimelineEntry, Timeline } from "#/timeline/timeline";

/** 叩いて取ったノーツの判定。 */
export type HitGrade = "perfect" | "good" | "miss";

/** ノーツの判定。pass は、叩かれないまま通り過ぎたノーツ。 */
export type Grade = HitGrade | "pass";

/** ノーツ 1 つぶんの判定。 */
export type Judge = { part: PartId; grade: Grade };

// 点数やコンボで Miss として扱う判定か。
export function isMissed(grade: Grade): grade is "miss" | "pass" {
  return grade === "miss" || grade === "pass";
}

type JudgeState = { notes: Timeline<PartId>; judges: Timeline<Judge> };

// 打鍵 1 つを判定する。
// 同じパートのまだ判定されていないノーツのうち、叩いた時刻に一番近いものを notes から抜いて、
// ずれに応じた判定を judges に記録する。抜いてしまうので、1 つのノーツが 2 回判定されることはない。
// 探すのは前後 JUDGE_WINDOW_MS.miss まで。その中にノーツがなければ何も記録しない (空打ちは Miss にしない)。
export function judgeHit(
  { notes, judges }: JudgeState,
  part: PartId,
  time: number,
): HitGrade | undefined {
  const nearest = nearestNote(notes, part, time);
  if (!nearest) return;

  notes.remove(nearest);
  const grade = gradeOf(Math.abs(nearest.time - time));
  judges.add({ time, value: { part, grade } });
  return grade;
}

// 時刻 time の打鍵が取るノーツ。同じパートの notes のうち、前後 JUDGE_WINDOW_MS.miss までで一番近いもの。なければ undefined。
export function nearestNote(
  notes: IReadonlyTimeline<PartId>,
  part: PartId,
  time: number,
): ITimelineEntry<PartId> | undefined {
  const distance = (note: ITimelineEntry<PartId>) => Math.abs(note.time - time);
  return (
    notes
      .between(time - JUDGE_WINDOW_MS.miss, time + JUDGE_WINDOW_MS.miss)
      .filter((note) => note.value === part)
      // 同じ近さなら、先に来たほうを取る。
      .reduce<ITimelineEntry<PartId> | undefined>(
        (best, note) => (best && distance(best) <= distance(note) ? best : note),
        undefined,
      )
  );
}

/** ノーツから distance ミリ秒ずれた打鍵の判定。 */
export function gradeOf(distance: number): HitGrade {
  if (distance <= JUDGE_WINDOW_MS.perfect) return "perfect";
  if (distance <= JUDGE_WINDOW_MS.good) return "good";
  return "miss";
}

// 叩かれないまま、now の時点でもう叩けなくなったノーツを Pass にする。
// notes から抜いて、叩けなくなった時刻 (ノーツの時刻 + JUDGE_WINDOW_MS.miss) で judges に記録する。
// 呼ぶ間隔が空いても、記録される時刻は変わらない。
export function judgePassed({ notes, judges }: JudgeState, now: number): void {
  const passed = notes.between(-Infinity, now - JUDGE_WINDOW_MS.miss);
  notes.remove(passed);
  judges.add(
    passed.map((note) => ({
      time: note.time + JUDGE_WINDOW_MS.miss,
      value: { part: note.value, grade: "pass" },
    })),
  );
}
