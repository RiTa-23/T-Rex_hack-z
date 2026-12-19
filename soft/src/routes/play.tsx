import { useEffect, useRef } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { createRoomName, readRoom, type RoomSearch } from "#/cheer/room-name";
import { FullscreenButton } from "#/components/fullscreen-button";
import { setResultSession } from "#/controller/result-session";
import type { Controller } from "#/controller/controller";
import { isMySongId } from "#/my-songs/id";
import type { Song } from "#/score/chart";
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
  const songId = search.song;
  const ultrasonic = isUltrasonicOn(search);
  const keep = keepUltrasonic(search).ultrasonic;
  const navigate = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let controller: Controller | undefined;
    let release: (() => void) | undefined;

    void (async () => {
      // pixi.js に依存するブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
      const { createController } = await import("#/controller/controller");
      // 曲を選ぶ画面へは、同じ部屋のまま戻る。応援しているスマホがつながったままになる。
      // 超音波モードの切り替えも引き継ぐ。じぶんの曲で遊んだあとは、じぶんの曲の画面 (/mine) に戻る。
      const to = isMySongId(songId) ? "/mine" : "/";
      const back = () =>
        void navigate({ to, search: { room, ...(keep !== undefined && { ultrasonic: keep }) } });
      const loaded = await loadSong(songId);
      if (disposed) {
        loaded?.release();
        return;
      }
      // じぶんの曲が見つからなければ (消したあとなど)、じぶんの曲の画面に戻る。
      if (!loaded) {
        back();
        return;
      }
      release = loaded.release;
      const created = await createController(
        host,
        room,
        loaded.song,
        back,
        ultrasonic,
        (result, cheer, stage) => {
          setResultSession({ result, cheer, stage, room, keep, mySong: isMySongId(songId) });
          void navigate({
            to: "/result",
            search: {
              room,
              ...(keep !== undefined && { ultrasonic: keep }),
              mySong: isMySongId(songId),
            },
          });
        },
      );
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
      release?.();
    };
  }, [room, songId, navigate, ultrasonic, keep]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden">
      <div className="flex shrink-0 justify-end bg-[#e6f2ef] px-3 py-2">
        <FullscreenButton inToolbar />
      </div>
      <div ref={hostRef} className="min-h-0 w-full flex-1 overflow-hidden" />
    </div>
  );
}

// 遊ぶ曲。用意してある曲はそのまま、じぶんの曲は端末 (IndexedDB) から読み込む。
// じぶんの曲の音は blob: の URL で渡すので、遊び終わったら release で手放す。見つからなければ undefined。
async function loadSong(
  id: string | undefined,
): Promise<{ song: Song; release: () => void } | undefined> {
  if (!isMySongId(id)) return { song: findSong({ song: id }), release: () => {} };
  const { getMySong, toPlayableSong } = await import("#/my-songs/store");
  const record = await getMySong(id);
  return record && toPlayableSong(record);
}
