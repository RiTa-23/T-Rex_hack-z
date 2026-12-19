import { useEffect, useRef } from "react";
import { PARTS, type PartId } from "#/config";
import { inputOf, type SelectInput } from "#/song-select/song-select";

// 曲を選ぶ画面で、楽器 (とキーボード) の入力を受ける。叩いた楽器の音も鳴らす。
// apply には、いまの状態で動く関数を毎回渡してよい。キーを聞く処理は 1 度だけ登録し、最新の apply を呼ぶ。

/** 楽器がないときに、キーボードで選ぶ。KeyboardEvent.code ごとの入力。 */
const KEYBOARD: Partial<Record<string, SelectInput>> = {
  ArrowLeft: "prev",
  ArrowRight: "next",
  Enter: "decide",
  Escape: "cancel",
};

export function useSelectKeys(apply: (input: SelectInput) => void): void {
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    let disposed = false;
    let sound: { play: (part: PartId) => void; destroy: () => void } | undefined;
    // 叩くと楽器の音が鳴る。Tone.js はブラウザ専用なので、SSR で読まれないようにここで読み込む。
    void import("#/renderer/sound/sound").then(({ createSound }) => {
      if (disposed) return;
      sound = createSound();
    });
    void import("#/renderer/pixi/font").then(({ loadFont }) => loadFont());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part) sound?.play(part);
      const input = part ? inputOf(part) : KEYBOARD[event.code];
      if (input) applyRef.current(input);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKeyDown);
      sound?.destroy();
    };
  }, []);
}
