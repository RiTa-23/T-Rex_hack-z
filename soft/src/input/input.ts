import type { CharacterId } from "#/assets/characters";
import type { Clock } from "#/clock/clock";
import { PARTS } from "#/config";
import { Timeline } from "#/timeline/timeline";

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<CharacterId>;
  destroy: () => void;
};

// キーを聞き、叩かれたパートを Timeline に記録し続ける。
// ハードは HID のキーボードとして認識されるので、ハードからの入力も PC のキーボードもここに来る。
export function createInput(
  clock: Clock,
  target: Pick<EventTarget, "addEventListener" | "removeEventListener"> = window,
): Input {
  const timeline = new Timeline<CharacterId>();
  const partByKey = new Map(PARTS.map((part) => [part.key, part.character]));

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    const part = partByKey.get(code);
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (!part || repeat) return;
    timeline.add({ time: clock.elapsed(), value: part });
  };

  target.addEventListener("keydown", onKeyDown);

  return {
    timeline,
    destroy: () => target.removeEventListener("keydown", onKeyDown),
  };
}
