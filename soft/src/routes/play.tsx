import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { Controller } from "#/controller/controller";

export const Route = createFileRoute("/play")({ component: Play });

function Play() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      const created = await createController(host);
      // 読み込み中にアンマウントされていたら (StrictMode の二重実行など) 何も残さない。
      if (disposed) {
        created.destroy();
        return;
      }
      controller = created;
      created.mount(host);
    })();

    return () => {
      disposed = true;
      controller?.destroy();
    };
  }, []);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden bg-[#fbf3df]" />;
}
