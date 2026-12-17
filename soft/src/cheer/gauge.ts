import type { CheerTally } from "#/cheer/protocol";
import { CHEER_GAUGE, CHEER_POWER } from "#/config";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import type { IReadonlyTimeline } from "#/timeline/timeline";

export type CheerState = {
  readonly now: number;
  readonly phases: IReadonlyTimeline<Phase>;
  readonly cheers: IReadonlyTimeline<CheerTally>;
};

/** おうえんパワーが出ていた時間。from ちょうどは含み、until ちょうどは含まない。 */
export type CheerPower = { from: number; until: number };

/** now の時点のゲージ。0 が空で 1 が満タン。おうえんパワーが出ているあいだは、残り時間として減っていく。 */
export function cheerGauge(state: CheerState): number {
  const power = currentPower(state);
  if (power) return (power.until - state.now) / (power.until - power.from);
  return runGauge(state).filledMs / CHEER_GAUGE.fullMs;
}

/** now の時点で出ているおうえんパワー。出ていなければ undefined。 */
export function currentPower(state: CheerState): CheerPower | undefined {
  return cheerPowers(state).find(({ until }) => state.now < until);
}

/** now の時点までに出たおうえんパワーを、古い順に並べたもの。 */
export function cheerPowers(state: CheerState): CheerPower[] {
  return runGauge(state).powers;
}

// 集計の記録をはじめからたどり、ゲージのたまり具合とおうえんパワーを求める。別には覚えない。
// あとから届く集計は、届いた時刻より前を変えない。だから一度出たパワーも、それで増えた点数も、あとから消えない。
//
// 演奏が始まったときに空から始まり、誰かが振っているあいだたまる。振るのをやめても減らない。
// 満タンになるとパワーが出てゲージを使いきり、パワーが終わってから、また空からたまる。
function runGauge({ now, phases, cheers }: CheerState) {
  const powers: CheerPower[] = [];
  let filledMs = 0;
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return { filledMs, powers };
  const finishedAt = latestPhaseOf(phases, "finished", now)?.time ?? Infinity;

  const { entries } = cheers;
  for (const [index, { time, value }] of entries.entries()) {
    const rate = fillRate(value);
    if (rate === 0) continue;
    // 次の集計が届くまで、同じようすが続いたとみなす。通信が切れたら、いつまでもは続けない。
    const next = entries[index + 1]?.time ?? now;
    const to = Math.min(next, time + CHEER_GAUGE.holdMs, now, finishedAt);
    let from = Math.max(time, playing.time, powers.at(-1)?.until ?? 0);
    while (from < to) {
      const fullAt = from + (CHEER_GAUGE.fullMs - filledMs) / rate;
      if (fullAt > to) {
        filledMs += (to - from) * rate;
        break;
      }
      const until = Math.min(fullAt + CHEER_POWER.durationMs, finishedAt);
      powers.push({ from: fullAt, until });
      filledMs = 0;
      from = until;
    }
  }
  return { filledMs, powers };
}

// たまる速さ。振っている人が全員テンポに合っていれば 1。
// 人数の合計ではなく、振っている人の平均にする。3 人でも 300 人でも、同じくらいの時間でたまる。
function fillRate({ swinging, inRhythm }: CheerTally): number {
  if (swinging === 0) return 0;
  return (inRhythm + (swinging - inRhythm) * CHEER_GAUGE.offbeatRate) / swinging;
}
