import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { StageRenderer } from "#/renderer";

export const Route = createFileRoute("/play")({ component: Play });

function Play() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let renderer: StageRenderer | undefined;

    void (async () => {
      // 描画は pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createStageRenderer } = await import("#/renderer");
      const created = await createStageRenderer(host);
      // 読み込み中にアンマウントされていたら (StrictMode の二重実行など) 何も残さない。
      if (disposed) {
        created.destroy();
        return;
      }
      renderer = created;
      created.mount(host);
    })();

    return () => {
      disposed = true;
      renderer?.destroy();
    };
  }, []);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden bg-[#fbf3df]" />;
}
