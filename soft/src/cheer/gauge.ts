import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE } from "#/config";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

type GaugeState = {
  readonly now: number;
  readonly phases: IReadonlyTimeline<Phase>;
  readonly cheers: IReadonlyTimeline<CheerTally>;
};

// now の時点までにたまった応援のゲージ。0 が空で 1 が満タン。
// 演奏が始まったときに空から始まり、曲が終わるまで、誰かが振っているあいだたまり続ける。減らない。
// 集計の記録から毎回数え直し、別には覚えない。
export function cheerGauge({ now, phases, cheers }: GaugeState): number {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return 0;
  const until = latestPhaseOf(phases, "finished", now)?.time ?? now;

  const { entries } = cheers;
  let filledMs = 0;
  for (const [index, { time, value }] of entries.entries()) {
    const from = Math.max(time, playing.time);
    // 次の集計が届くまで、同じようすが続いたとみなす。通信が切れたら、いつまでもは続けない。
    const to = Math.min(entries[index + 1]?.time ?? now, time + CHEER_GAUGE.holdMs, until);
    if (to > from) filledMs += (to - from) * fillRate(value);
  }
  return Math.min(1, filledMs / CHEER_GAUGE.fullMs);
}

// たまる速さ。振っている人が全員テンポに合っていれば 1。
// 人数の合計ではなく、振っている人の平均にする。3 人でも 300 人でも、同じくらいの時間でたまる。
function fillRate({ swinging, inRhythm }: CheerTally): number {
  if (swinging === 0) return 0;
  return (inRhythm + (swinging - inRhythm) * CHEER_GAUGE.offbeatRate) / swinging;
}
