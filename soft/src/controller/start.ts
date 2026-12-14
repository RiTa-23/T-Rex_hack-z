import { APPROACH_MS, type PartId } from "#/config";
import { phaseAt, type Phase } from "#/controller/phase";
import { createDemoScore } from "#/score/demo";
import type { Timeline } from "#/timeline/timeline";

type StartState = {
  score: Timeline<PartId>;
  notes: Timeline<PartId>;
  phases: Timeline<Phase>;
};

// 時刻 time でゲームを始める。time は、全パートの準備をそろえた打鍵の時刻。
// 始まるのを待っているときだけ始め、それ以外は何もしない。
// 時計は止めずに 1 本のまま使い、譜面のほうを time からずらして置く。
// 最初のノーツもレーンの上端から落ちてくるよう、曲の頭は time から APPROACH_MS だけ後ろにする。
export function startGame({ score, notes, phases }: StartState, time: number): void {
  if (phaseAt(phases, time) !== "waiting") return;

  // score と notes には同じ要素を入れる。判定は notes から参照で抜くので、参照をそろえておく。
  const entries = [...createDemoScore(time + APPROACH_MS).entries];
  score.add(entries);
  notes.add(entries);
  phases.add({ time, value: "playing" });
}
