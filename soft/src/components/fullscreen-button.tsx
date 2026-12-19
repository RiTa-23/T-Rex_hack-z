import { useEffect, useState } from "react";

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
        className="rounded-full border-2 border-current bg-white px-4 py-2 text-sm font-bold text-black shadow"
      >
        {isFullscreen ? "全画面を解除する" : "全画面にする"}
      </button>
      {error && (
        <span role="alert" className="rounded bg-white px-2 py-1 text-sm text-black">
          全画面を切り替えられませんでした
        </span>
      )}
    </div>
  );
}
