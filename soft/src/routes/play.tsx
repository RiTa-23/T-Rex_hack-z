import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readRoom, roomName, type RoomSearch } from "#/cheer/room-name";
import type { Controller } from "#/controller/controller";
import { findSong, readSong, type SongSearch } from "#/score/songs";

export const Route = createFileRoute("/play")({
  component: Play,
  // ?song= で遊ぶ曲を選ぶ。曲を選ぶ画面 (/) から来るときに付く。
  validateSearch: (search): RoomSearch & SongSearch => ({
    ...readRoom(search),
    ...readSong(search),
  }),
});

function Play() {
  const search = Route.useSearch();
  const room = roomName(search);
  const song = findSong(search);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      const created = await createController(host, room, song);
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
  }, [room, song]);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden" />;
}
