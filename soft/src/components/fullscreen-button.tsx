import { useEffect, useState } from "react";
import { FONT_FAMILY } from "#/config";
import { INK, PAPER, SELECTED } from "#/song-select/ui";

export function FullscreenButton({ inToolbar = false }: { inToolbar?: boolean }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    function syncFullscreen() {
      setIsFullscreen(document.fullscreenElement !== null);
    }

    setAvailable(document.fullscreenEnabled === true);
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function toggleFullscreen() {
    setError(false);
    try {
      if (document.fullscreenElement === null) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setError(true);
    }
  }

  if (!available) return null;

  return (
    <div className={`flex flex-col items-end gap-1 ${inToolbar ? "" : "fixed top-3 right-3 z-40"}`}>
      <button
        type="button"
        onClick={toggleFullscreen}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.stopPropagation();
        }}
        className="cursor-pointer rounded-full border-[3px] px-4 py-1.5 text-sm font-bold whitespace-nowrap shadow-[0_3px_0_#3b2a2a] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 active:translate-y-0.5"
        style={{
          borderColor: INK,
          backgroundColor: isFullscreen ? SELECTED : PAPER,
          color: INK,
          fontFamily: FONT_FAMILY,
        }}
      >
        {isFullscreen ? "全画面を解除する" : "全画面にする"}
      </button>
      {error && (
        <span
          role="alert"
          className="rounded-lg px-2 py-1 text-sm"
          style={{ backgroundColor: PAPER, color: INK, fontFamily: FONT_FAMILY }}
        >
          全画面を切り替えられませんでした
        </span>
      )}
    </div>
  );
}
