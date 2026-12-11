import type { CharacterId } from "#/assets/characters";
import type { Clock } from "#/clock/clock";
import { PARTS } from "#/config";
import { Timeline } from "#/timeline/timeline";

export type HitListener = (part: CharacterId, time: number) => void;

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<CharacterId>;
  /** 叩かれた瞬間に知らせてもらう。戻り値を呼ぶとやめる。 */
  subscribe: (listener: HitListener) => () => void;
  destroy: () => void;
};

// 入力の入口。キーを聞き、叩かれたパートを Timeline に記録してから、聞いている相手に知らせる。
// ハードは HID のキーボードとして認識されるので、ハードからの入力も PC のキーボードもここに来る。
// キーとパートの対応は config の PARTS。
export function createInput(
  clock: Clock,
  target: Pick<EventTarget, "addEventListener" | "removeEventListener"> = window,
): Input {
  const timeline = new Timeline<CharacterId>();
  const listeners = new Set<HitListener>();
  const partByKey = new Map(PARTS.map((part) => [part.key, part.character]));

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    const part = partByKey.get(code);
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (!part || repeat) return;
    const time = clock.elapsed();
    timeline.add({ time, value: part });
    for (const listener of listeners) listener(part, time);
  };

  target.addEventListener("keydown", onKeyDown);

  return {
    timeline,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => target.removeEventListener("keydown", onKeyDown),
  };
}
