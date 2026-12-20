import type { Clock } from "#/clock/clock";
import { PARTS, type PartId } from "#/config";
import { partIndexAt } from "#/renderer/pixi/part-place";
import { placeOnScreen } from "#/renderer/pixi/screen-place";
import { Timeline } from "#/timeline/timeline";

export type HitListener = (part: PartId, time: number) => void;

export type Input = {
  /** これまでに叩かれたパートの記録。time は Clock の経過ミリ秒。 */
  timeline: Timeline<PartId>;
  onHit: (listener: HitListener) => void;
  stop: () => void;
};

type ScreenSize = { width: number; height: number };

// キーとタップを聞き、叩かれたパートを Timeline に記録し続ける。
// ハードは HID のキーボードとして認識されるので、ハードからの入力も PC のキーボードもここに来る。
// タップは、触れたところのレーンのパートを叩いたことにする。screen は画面の大きさを返す。
export function createInput(
  clock: Clock,
  target: EventTarget = window,
  screen: () => ScreenSize = () => ({ width: window.innerWidth, height: window.innerHeight }),
): Input {
  const timeline = new Timeline<PartId>();
  let listener: HitListener | undefined;

  const hit = (part: PartId) => {
    const time = clock.elapsed();
    timeline.add({ time, value: part });
    listener?.(part, time);
  };

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    const part = PARTS.find((part) => part.key === code)?.id;
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (!part || repeat) return;
    hit(part);
  };

  const onPointerDown = (event: Event) => {
    const { scale, x } = placeOnScreen(screen());
    hit(PARTS[partIndexAt(((event as PointerEvent).clientX - x) / scale)].id);
  };

  target.addEventListener("keydown", onKeyDown);
  target.addEventListener("pointerdown", onPointerDown);

  return {
    timeline,
    onHit: (next) => {
      listener = next;
    },
    stop: () => {
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("pointerdown", onPointerDown);
    },
  };
}
