import type { CharacterId } from "#/assets/characters";
import type { Clock } from "#/clock/clock";
import { PARTS } from "#/config";
import { Timeline } from "#/timeline/timeline";

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<CharacterId>;
  /** パートを 1 回叩く。キーボード以外 (タップ、いずれはハード) からの入力もここへ集める。 */
  hit: (part: CharacterId) => void;
  destroy: () => void;
};

// 入力の受け口。どこから来た入力も hit に集め、Timeline に記録してから onHit で知らせる。
// いまはハードの代わりにキーボードを聞く。キーとパートの対応は config の PARTS。
export function createInput(
  clock: Clock,
  onHit: (part: CharacterId, time: number) => void,
  target: Pick<EventTarget, "addEventListener" | "removeEventListener"> = window,
): Input {
  const timeline = new Timeline<CharacterId>();
  const partByKey = new Map(PARTS.map((part) => [part.key, part.character]));

  const hit = (part: CharacterId) => {
    const time = clock.elapsed();
    timeline.add({ time, value: part });
    onHit(part, time);
  };

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (repeat) return;
    const part = partByKey.get(code);
    if (part) hit(part);
  };

  target.addEventListener("keydown", onKeyDown);

  return {
    timeline,
    hit,
    destroy: () => target.removeEventListener("keydown", onKeyDown),
  };
}
