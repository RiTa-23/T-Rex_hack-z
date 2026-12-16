import { COUNTDOWN } from "#/config";
import type { Phase } from "#/controller/phase";
import type { IReadonlyTimeline, ITimelineEntry } from "#/timeline/timeline";

/** 効果音を鳴らすきっかけ。count は「3、2、1」の 1 つずつ、ほかは「スタート!」「おしまい!」とリザルト。 */
export type Cue = "count" | "start" | "finish" | "result";

// 段階の記録から求めた、from より後ろで to までのきっかけ。time はことばや札が画面に出る時刻。
// 毎フレーム、前のフレームの時刻から今の時刻までを渡せば、どれもちょうど 1 回ずつ返る。
export function cuesBetween(
  phases: IReadonlyTimeline<Phase>,
  from: number,
  to: number,
): ITimelineEntry<Cue>[] {
  return phases.entries.flatMap(toCues).filter(({ time }) => from < time && time <= to);
}

function toCues({ time, value }: ITimelineEntry<Phase>): ITimelineEntry<Cue>[] {
  switch (value) {
    case "countdown":
      // 最後のことばは演奏が始まる瞬間に出るので、playing のほうで鳴らす。
      return COUNTDOWN.words
        .slice(0, -1)
        .map((_, index) => ({ time: time + COUNTDOWN.stepMs * index, value: "count" }));
    case "playing":
      return [{ time, value: "start" }];
    case "finished":
      return [{ time, value: "finish" }];
    case "result":
      return [{ time, value: "result" }];
  }
}
