import type { CharacterId } from "#/assets/characters";
import type { Clock } from "#/clock/clock";
import { Timeline } from "#/timeline/timeline";
import { createKeyboard, type KeyTarget } from "./keyboard";

export type HitListener = (part: CharacterId, time: number) => void;

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<CharacterId>;
  /** パートを 1 回叩く。どこから来た入力 (キーボード、タップ、いずれはハード) もここへ集める。 */
  hit: (part: CharacterId) => void;
  /**
   * 叩かれた瞬間に知らせてもらう。戻り値を呼ぶとやめる。
   * 音のように、次のフレームを待てないもののための口。待てるものは timeline を読む。
   */
  subscribe: (listener: HitListener) => () => void;
  destroy: () => void;
};

// 入力の入口。どこから来た入力も hit に集め、Timeline に記録してから、聞いている相手に知らせる。
// 入力元 (いまはキーボードだけ) もここで用意する。
export function createInput(clock: Clock, keyTarget?: KeyTarget): Input {
  const timeline = new Timeline<CharacterId>();
  const listeners = new Set<HitListener>();

  const hit = (part: CharacterId) => {
    const time = clock.elapsed();
    timeline.add({ time, value: part });
    for (const listener of listeners) listener(part, time);
  };

  const keyboard = createKeyboard(hit, keyTarget);

  return {
    timeline,
    hit,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => {
      keyboard.destroy();
      listeners.clear();
    },
  };
}
