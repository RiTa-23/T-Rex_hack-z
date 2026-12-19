import { useEffect, useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import {
  isQrShown,
  keepQr,
  readQr,
  toggledQr,
  type JoinCodeSwitch,
  type QrSearch,
} from "#/cheer/qr-mode";
import { createRoomName, readRoom, type RoomSearch } from "#/cheer/room-name";
import { FullscreenButton } from "#/components/fullscreen-button";
import { setResultSession } from "#/controller/result-session";
import { JOIN_CODE } from "#/config";
import type { Controller } from "#/controller/controller";
import { isMySongId } from "#/my-songs/id";
import type { Song } from "#/score/chart";
import { findSong, readSong, type SongSearch } from "#/score/songs";
import {
  browserHid,
  connectTriangle,
  createGradeSender,
  type HidDevice,
} from "#/triangle-hid/triangle-hid";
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
  // ?qr=0 で参加用の QR を出さない。書かなければ出す。
  validateSearch: (search): RoomSearch & SongSearch & UltrasonicSearch & QrSearch => ({
    ...readRoom(search),
    ...readSong(search),
    ...readUltrasonic(search),
    ...readQr(search),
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
  const triangle = useRef<HidDevice | undefined>(undefined);
  const sender = useRef<ReturnType<typeof createGradeSender> | undefined>(undefined);
  const [triangleStatus, setTriangleStatus] = useState("未接続");
  const [connecting, setConnecting] = useState(false);
  const triangleActive = useRef(false);

  useEffect(() => {
    triangleActive.current = true;
    const hid = browserHid();
    const onDisconnect = (event: Event) => {
      const disconnected = (event as Event & { device: HidDevice }).device;
      if (triangle.current !== disconnected) return;
      sender.current?.stop();
      sender.current = undefined;
      triangle.current = undefined;
      setTriangleStatus("切断されました");
    };
    hid?.addEventListener("disconnect", onDisconnect);
    return () => {
      triangleActive.current = false;
      sender.current?.stop();
      sender.current = undefined;
      hid?.removeEventListener("disconnect", onDisconnect);
      const device = triangle.current;
      triangle.current = undefined;
      if (device) void device.close().catch(() => {});
    };
  }, []);

  const connectLed = async () => {
    const hid = browserHid();
    if (!hid) {
      setTriangleStatus("このブラウザは非対応です");
      return;
    }
    setConnecting(true);
    try {
      const device = await connectTriangle(hid);
      if (!triangleActive.current) {
        if (device) await device.close();
        return;
      }
      if (device) {
        triangle.current = device;
        sender.current = createGradeSender(device, () => {
          if (triangle.current !== device) return;
          triangle.current = undefined;
          sender.current = undefined;
          void device.close().catch(() => {});
          setTriangleStatus("送信できませんでした");
        });
        setTriangleStatus("接続中");
      } else {
        setTriangleStatus("機器が選ばれませんでした");
      }
    } catch {
      if (triangleActive.current) setTriangleStatus("接続できませんでした");
    } finally {
      if (triangleActive.current) setConnecting(false);
    }
  };
  const qrShown = isQrShown(search);
  const qrKeep = keepQr(search).qr;
  // QR を出すかどうか。描画側が毎フレーム読む。切り替えても遊び直さないよう、下の effect の依存には入れない。
  // 戻るときに引き継ぐ ?qr= も、遊び始めてから切り替えたぶんを使うので、ここに置いて読む。
  const qrRef = useRef<JoinCodeSwitch & QrSearch>({ shown: qrShown, qr: qrKeep });

  useEffect(() => {
    qrRef.current.shown = qrShown;
    qrRef.current.qr = qrKeep;
  }, [qrShown, qrKeep]);

  // キーで QR を出す・出さないを切り替える。URL (?qr=) を書き換え、上の effect で描画に伝える。
  // 履歴を増やさないよう replace で書き換える。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== JOIN_CODE.toggleKey || event.repeat) return;
      void navigate({
        to: "/play",
        search: (prev) => ({ ...prev, ...toggledQr(prev) }),
        replace: true,
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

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
      // 超音波モードと QR の切り替えも引き継ぐ。じぶんの曲で遊んだあとは、じぶんの曲の画面 (/mine) に戻る。
      const to = isMySongId(songId) ? "/mine" : "/";
      const back = () =>
        void navigate({
          to,
          search: {
            room,
            ...(keep !== undefined && { ultrasonic: keep }),
            ...keepQr(qrRef.current),
          },
        });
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
        qrRef.current,
        (result, cheer, stage) => {
          setResultSession({ result, cheer, stage, room, keep, mySong: isMySongId(songId) });
          void navigate({
            to: "/result",
            search: {
              room,
              ...(keep !== undefined && { ultrasonic: keep }),
              mySong: isMySongId(songId),
              ...keepQr(qrRef.current),
            },
          });
        },
        (grade) => {
          sender.current?.send(grade);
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
        <button
          type="button"
          className="mr-3 rounded border border-current px-3 py-1 disabled:opacity-50"
          disabled={connecting || triangleStatus === "接続中"}
          onClick={() => void connectLed()}
        >
          LED 接続: {triangleStatus}
        </button>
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
