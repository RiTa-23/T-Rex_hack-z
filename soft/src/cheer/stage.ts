import { cheerGauge, currentPower, type CheerState } from "#/cheer/gauge";
import type { CheerStage } from "#/cheer/protocol";
import { CHEER, ULTRASONIC } from "#/config";
import type { Judge } from "#/controller/judge";
import { phaseAt } from "#/controller/phase";
import { teamPoints } from "#/controller/points";
import { beatMs, type Song } from "#/score/chart";
import type { IReadonlyTimeline } from "#/timeline/timeline";

type StageState = CheerState & { readonly judges: IReadonlyTimeline<Judge> };

// 曲 song を遊んでいるゲーム画面の、now の時点の進み具合。スマホに送る形にする。
export function stageOf(state: StageState, song: Song): CheerStage {
  const { now, phases } = state;
  // 演奏が始まる時刻は、カウントダウンを始めたときに先の時刻として記録されている。
  const playing = phases.entries.filter((entry) => entry.value === "playing").at(-1);
  const power = currentPower(state);
  return {
    phase: phaseAt(phases, now),
    beatMs: beatMs(song),
    firstBarMs: song.firstBarMs,
    playInMs: playing ? playing.time - now : null,
    gauge: Math.min(1, Math.max(0, cheerGauge(state))),
    powerLeftMs: power ? power.until - now : null,
    points: teamPoints(state),
  };
}

// いまの進み具合を送る必要があるか。sent は最後に送ったものと、送った時刻。
// 段階が変わったときと、おうえんパワーが出た・終わったときはすぐ送る。スマホの演出をそろえるため。
// ゲージと点数は少しずつ変わるので、CHEER.sync.stageEveryMs ごとにまとめて送る。
// 演奏が始まる時刻などは一度送れば、スマホの時計で進められるので送り直さない。
export function shouldSendStage(
  sent: { stage: CheerStage; at: number } | undefined,
  next: CheerStage,
  now: number,
): boolean {
  if (!sent) return true;
  const { stage } = sent;
  if (stage.phase !== next.phase) return true;
  if ((stage.powerLeftMs === null) !== (next.powerLeftMs === null)) return true;
  if ((stage.beacon === undefined) !== (next.beacon === undefined)) return true;
  if (now - sent.at < CHEER.sync.stageEveryMs) return false;
  // 超音波の音の区切りは、音の時計と画面の時計が少しずつずれるので、たまに送り直す。
  if (next.beacon && now - sent.at >= ULTRASONIC.delay.resendMs) return true;
  return stage.gauge !== next.gauge || stage.points !== next.points;
}
