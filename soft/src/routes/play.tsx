import { useEffect, useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { createRoomName, readRoom, type RoomSearch } from "#/cheer/room-name";
import type { Controller } from "#/controller/controller";
import { findSong, readSong, type SongSearch } from "#/score/songs";
import {
  isUltrasonicOn,
  keepUltrasonic,
  readUltrasonic,
  type UltrasonicSearch,
} from "#/ultrasonic/mode";

export const Route = createFileRoute("/play")({
  component: Play,
  // ?song= で遊ぶ曲を選ぶ。曲を選ぶ画面 (/) から来るときに付く。
  // ?ultrasonic=1 で超音波モードを入れ、0 で切る。書かなければ ULTRASONIC.enabled に従う。
  validateSearch: (search): RoomSearch & SongSearch & UltrasonicSearch => ({
    ...readRoom(search),
    ...readSong(search),
    ...readUltrasonic(search),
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
  const search = Route.useSearch();
  const song = findSong(search);
  const ultrasonic = isUltrasonicOn(search);
  const keep = keepUltrasonic(search).ultrasonic;
  const navigate = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);
  const [playAttempt, setPlayAttempt] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      // 曲を選ぶ画面へは、同じ部屋のまま戻る。応援しているスマホがつながったままになる。
      // 超音波モードの切り替えも引き継ぐ。
      const back = () =>
        void navigate({
          to: "/",
          search: { room, ...(keep !== undefined && { ultrasonic: keep }) },
        });
      const created = await createController(host, room, song, {
        onBack: back,
        onReplay: () => setPlayAttempt((attempt) => attempt + 1),
        ultrasonic,
      });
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
  }, [room, song, navigate, ultrasonic, keep, playAttempt]);

  return <div ref={hostRef} className="h-dvh w-full overflow-hidden" />;
}
