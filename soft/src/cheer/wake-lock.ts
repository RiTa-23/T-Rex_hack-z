// 画面が自動で消えないようにする。振っているあいだは画面に触らないので、放っておくと消えてしまう。
// 戻り値を呼ぶとやめる。対応していないブラウザでは何も起きない。
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | undefined;
  let stopped = false;

  const request = async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const next = await navigator.wakeLock.request("screen");
      // 前の許可を待つあいだに取り直すと 2 つになるので、古いほうは解除する。
      const unused = stopped ? next : lock;
      if (!stopped) lock = next;
      await unused?.release();
    } catch {
      // 消えてしまうだけで応援はできるので、そのまま続ける。
    }
  };

  // ほかのアプリに切り替えると解除されるので、戻ってきたときに取り直す。
  const onVisibilityChange = () => void request();
  document.addEventListener("visibilitychange", onVisibilityChange);
  void request();

  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    void lock?.release();
  };
}
