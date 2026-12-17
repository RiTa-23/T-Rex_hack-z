import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readRoom, roomName } from "#/cheer/room-name";
import type { Controller } from "#/controller/controller";

export const Route = createFileRoute("/play")({
  component: Play,
  validateSearch: readRoom,
});

function Play() {
  const room = roomName(Route.useSearch());
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      const created = await createController(host, room);
      // 読み込み中にアンマウントされていたら (StrictMode の二重実行など) 何も残さない。
      if (disposed) {
        created.unmount();
        return;
      }
      controller = created;
      created.mount(host);
    })();

    return () => {
      disposed = true;
      controller?.unmount();
    };
  }, [room]);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden" />;
}
