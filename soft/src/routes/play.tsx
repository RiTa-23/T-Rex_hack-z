import { useEffect, useRef } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { createRoomName, readRoom, type RoomSearch } from "#/cheer/room-name";
import type { Controller } from "#/controller/controller";
import { findSong, readSong, type SongSearch } from "#/score/songs";

export const Route = createFileRoute("/play")({
  component: Play,
  // ?song= で遊ぶ曲を選ぶ。曲を選ぶ画面 (/) から来るときに付く。
  validateSearch: (search): RoomSearch & SongSearch => ({
    ...readRoom(search),
    ...readSong(search),
  }),
  // 部屋を指定せずに開いたら、新しい部屋を作って URL に入れる。選んだ曲はそのまま残す。
  // URL に残すので、読み込み直しても同じ部屋のままで、つながっているスマホも離れない。
  beforeLoad: ({ search }) => {
    if (!search.room) {
      throw redirect({ to: "/play", search: { ...search, room: createRoomName() }, replace: true });
    }
    return { room: search.room };
  },
});

function Play() {
  const { room } = Route.useRouteContext();
  const song = findSong(Route.useSearch());
  const navigate = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      // 曲を選ぶ画面へは、同じ部屋のまま戻る。応援しているスマホがつながったままになる。
      const back = () => void navigate({ to: "/", search: { room } });
      const created = await createController(host, room, song, back);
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
  }, [room, song, navigate]);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden" />;
}
