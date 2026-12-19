import { useEffect, useState } from "react";

/** 全画面のいまの状態と、切り替え。available は、ブラウザが全画面にできるか。 */
export function useFullscreen() {
  // ポップアップはブラウザでしか開かないので、最初からいまの状態を読む (開いた瞬間に表示がちらつかない)。
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== "undefined" && document.fullscreenElement !== null,
  );
  const [available] = useState(
    () => typeof document !== "undefined" && document.fullscreenEnabled === true,
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    function syncFullscreen() {
      setIsFullscreen(document.fullscreenElement !== null);
    }

    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function toggle() {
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

  return { isFullscreen, available, error, toggle };
}
