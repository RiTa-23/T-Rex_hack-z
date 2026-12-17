import { COUNTDOWN_MS, FINISH, JUDGE_WINDOW_MS, type PartId } from "#/config";
import { phaseAt, type Phase } from "#/controller/phase";
import { createScore, type Song } from "#/score/chart";
import type { Timeline } from "#/timeline/timeline";

type StartState = {
  score: Timeline<PartId>;
  notes: Timeline<PartId>;
  phases: Timeline<Phase>;
};

// 時刻 time で、曲 song のゲームを始める。time は、全パートの準備をそろえた打鍵の時刻。
// 始まるのを待っているときだけ始め、それ以外は何もしない。
// time からカウントダウンを出し、COUNTDOWN_MS 後に演奏を始める。
// 時計は止めずに 1 本のまま使い、譜面のほうを演奏を始める時刻からずらして置く。
// 曲は演奏を始める時刻に頭から流すので、譜面もそこを曲の頭として置く。
// 曲の終わりも、譜面を置いたこの時点で決まるので一緒に記録する。
// 最後のノーツが叩けなくなってから FINISH.delayMs 後を、曲が終わった時刻とし、
// そこからさらに FINISH.holdMs 後にリザルトへ進む。
export function startGame({ score, notes, phases }: StartState, time: number, song: Song): void {
  if (phaseAt(phases, time) !== "waiting") return;
  const playAt = time + COUNTDOWN_MS;

  // score と notes には同じ要素を入れる。判定は notes から参照で抜くので、参照をそろえておく。
  const entries = [...createScore(song, playAt).entries];
  score.add(entries);
  notes.add(entries);
  const lastNote = entries.at(-1)?.time ?? playAt;
  const finishedAt = lastNote + JUDGE_WINDOW_MS.miss + FINISH.delayMs;
  phases.add([
    { time, value: "countdown" },
    { time: playAt, value: "playing" },
    { time: finishedAt, value: "finished" },
    { time: finishedAt + FINISH.holdMs, value: "result" },
  ]);
}
