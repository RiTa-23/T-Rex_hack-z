import type { Clock } from "#/clock/clock";
import { PARTS, type PartId } from "#/config";
import { Timeline } from "#/timeline/timeline";

export type HitListener = (part: PartId, time: number) => void;

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<PartId>;
  /**
   * 叩かれた瞬間に呼ぶ関数を決める。聞けるのは 1 つだけ。
   * 音のように次の描画を待てないもののための口で、待てるものは timeline を読む。
   */
  onHit: (listener: HitListener) => void;
  stop: () => void;
};

// キーを聞き、叩かれたパートを Timeline に記録し続ける。
// ハードは HID のキーボードとして認識されるので、ハードからの入力も PC のキーボードもここに来る。
export function createInput(clock: Clock, target: EventTarget = window): Input {
  const timeline = new Timeline<PartId>();
  let listener: HitListener | undefined;

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    const part = PARTS.find((part) => part.key === code)?.id;
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (!part || repeat) return;
    const time = clock.elapsed();
    timeline.add({ time, value: part });
    listener?.(part, time);
  };

  target.addEventListener("keydown", onKeyDown);

  return {
    timeline,
    onHit: (next) => {
      listener = next;
    },
    stop: () => target.removeEventListener("keydown", onKeyDown),
  };
}
