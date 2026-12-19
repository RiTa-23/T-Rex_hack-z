import { useState } from "react";
import { playUiSound } from "#/renderer/sound/ui-sound";
import { SettingsDialog } from "#/settings/settings-dialog";

/** 歯車の外の形。24 × 24 の中に、歯を 8 枚並べる。 */
const GEAR =
  "M10.34 5.10 L10.72 2.49 L13.28 2.49 L13.66 5.10 L15.71 5.95 L17.82 4.37 L19.63 6.18 L18.05 8.29 L18.90 10.34 L21.51 10.72 L21.51 13.28 L18.90 13.66 L18.05 15.71 L19.63 17.82 L17.82 19.63 L15.71 18.05 L13.66 18.90 L13.28 21.51 L10.72 21.51 L10.34 18.90 L8.29 18.05 L6.18 19.63 L4.37 17.82 L5.95 15.71 L5.10 13.66 L2.49 13.28 L2.49 10.72 L5.10 10.34 L5.95 8.29 L4.37 6.18 L6.18 4.37 L8.29 5.95 Z";

/** 画面の右上に置く、設定のポップアップを開く歯車のボタン。 */
export function SettingsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="せってい"
        onClick={() => {
          playUiSound("decide");
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.stopPropagation();
        }}
        className="group fixed top-3 right-3 z-40 flex size-12 cursor-pointer items-center justify-center rounded-full border-[3px] border-ink bg-paper text-ink shadow-[0_3px_0_var(--color-ink)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 active:translate-y-0.5"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-8 transition-transform duration-300 group-hover:rotate-45"
          fill="var(--color-white)"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        >
          <path d={GEAR} />
          <circle cx="12" cy="12" r="2.9" fill="var(--color-paper)" />
        </svg>
      </button>
      {open && (
        <SettingsDialog
          onClose={() => {
            playUiSound("cancel");
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
