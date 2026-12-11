import type { CharacterId } from "#/assets/characters";
import { PARTS } from "#/config";

export type KeyTarget = Pick<EventTarget, "addEventListener" | "removeEventListener">;

// ハードの代わりの仮の入力。キーボードを聞いて、対応するパートを hit に渡す。
// キーとパートの対応は config の PARTS。
export function createKeyboard(hit: (part: CharacterId) => void, target: KeyTarget = window) {
  const partByKey = new Map(PARTS.map((part) => [part.key, part.character]));

  const onKeyDown = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    // 押しっぱなしで出る連続入力は、叩いた回数に数えない。
    if (repeat) return;
    const part = partByKey.get(code);
    if (part) hit(part);
  };

  target.addEventListener("keydown", onKeyDown);

  return { destroy: () => target.removeEventListener("keydown", onKeyDown) };
}
