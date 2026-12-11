import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { PolySynth } from "tone";

export const Route = createFileRoute("/play")({ component: Play });

const PADS = [
  { key: "a", note: "C4" },
  { key: "s", note: "E4" },
  { key: "d", note: "G4" },
  { key: "f", note: "C5" },
] as const;

type PadKey = (typeof PADS)[number]["key"];

const NOTE_BY_KEY = new Map<string, string>(PADS.map((pad) => [pad.key, pad.note]));

function Play() {
  const [pressed, setPressed] = useState<ReadonlySet<PadKey>>(new Set());
  const synthRef = useRef<Promise<PolySynth> | null>(null);

  const play = useCallback((note: string) => {
    // tone はブラウザ専用で、音を出すにはユーザー操作が要る。最初の入力で読み込んで初期化する。
    synthRef.current ??= (async () => {
      const Tone = await import("tone");
      await Tone.start();
      return new Tone.PolySynth(Tone.Synth).toDestination();
    })();
    void synthRef.current.then((synth) => synth.triggerAttackRelease(note, "8n"));
  }, []);

  const press = useCallback(
    (key: PadKey) => {
      setPressed((current) => new Set(current).add(key));
      const note = NOTE_BY_KEY.get(key);
      if (note) play(note);
    },
    [play],
  );

  const release = useCallback((key: PadKey) => {
    setPressed((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  }, []);

  useEffect(() => {
    const toPadKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      return NOTE_BY_KEY.has(key) ? (key as PadKey) : null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const key = toPadKey(event);
      if (key) press(key);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = toPadKey(event);
      if (key) release(key);
    };
    // ウィンドウからフォーカスが外れると keyup が届かないので、光ったままにしない。
    const onBlur = () => setPressed(new Set());

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [press, release]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-neutral-950 text-neutral-100">
      <p className="text-neutral-400">A / S / D / F を押すと音が鳴る</p>
      <div className="flex gap-4">
        {PADS.map((pad) => {
          const active = pressed.has(pad.key);
          return (
            <button
              key={pad.key}
              type="button"
              onPointerDown={() => press(pad.key)}
              onPointerUp={() => release(pad.key)}
              onPointerLeave={() => release(pad.key)}
              className={`flex size-24 items-center justify-center rounded-2xl border-2 text-5xl font-bold uppercase transition duration-75 select-none ${
                active
                  ? "scale-110 border-emerald-300 bg-emerald-400 text-neutral-950 shadow-[0_0_40px_var(--color-emerald-400)]"
                  : "border-neutral-700 bg-neutral-900 text-neutral-500"
              }`}
            >
              {pad.key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
