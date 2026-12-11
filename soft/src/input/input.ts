import type { Clock } from "#/clock/clock";
import { PARTS, type PartId } from "#/config";
import { Timeline } from "#/timeline/timeline";

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<PartId>;
  stop: () => void;
};

// キーを聞き、叩かれたパートを Timeline に記録し続ける。
// ハードは HID のキーボードとして認識されるので、ハードからの入力も PC のキーボードもここに来る。
export function createInput(clock: Clock, target: EventTarget = window): Input {
  const timeline = new Timeline<PartId>();

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    const part = PARTS.find((part) => part.key === code)?.id;
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (!part || repeat) return;
    timeline.add({ time: clock.elapsed(), value: part });
  };

  target.addEventListener("keydown", onKeyDown);

  return {
    timeline,
    stop: () => target.removeEventListener("keydown", onKeyDown),
  };
}
