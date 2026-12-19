import { PARTS, type PartId } from "#/config";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  browserHid,
  connectStamp,
  sendGrade,
  type HidDevice,
  type LedGrade,
} from "#/triangle-hid/triangle-hid";

export const Route = createFileRoute("/hid-test")({ component: HidTest });

function HidTest() {
  const [part, setPart] = useState<PartId>("triangle");
  const device = useRef<HidDevice | undefined>(undefined);
  const [message, setMessage] = useState("まだ接続していません。");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    const hid = browserHid();
    const onDisconnect = (event: Event) => {
      if ((event as Event & { device: HidDevice }).device !== device.current) return;
      device.current = undefined;
      setConnected(false);
      setMessage("機器が切断されました。");
    };
    hid?.addEventListener("disconnect", onDisconnect);
    return () => {
      active.current = false;
      hid?.removeEventListener("disconnect", onDisconnect);
      const opened = device.current;
      device.current = undefined;
      if (opened) void opened.close().catch(() => {});
    };
  }, []);

  const connect = async () => {
    const hid = browserHid();
    if (!hid) {
      setMessage("このブラウザでは USB HID を使えません。");
      return;
    }
    setBusy(true);
    try {
      const selected = await connectStamp(hid);
      if (!active.current) {
        if (selected) void selected.close().catch(() => {});
        return;
      }
      if (!selected) {
        setMessage("機器が選ばれませんでした。");
        return;
      }
      device.current = selected;
      setConnected(true);
      setMessage(`${selected.productName || "機器"} に接続しました。`);
    } catch {
      if (active.current) setMessage("接続できませんでした。機器とブラウザを確認してください。");
    } finally {
      if (active.current) setBusy(false);
    }
  };

  const send = async (grade: LedGrade, label: string) => {
    const current = device.current;
    if (!current) return;
    setBusy(true);
    try {
      await sendGrade(current, part, grade);
      if (active.current && device.current === current) setMessage(`「${label}」を送信しました。`);
    } catch {
      if (device.current !== current) return;
      setConnected(false);
      device.current = undefined;
      void current.close().catch(() => {});
      setMessage("送信できませんでした。接続を確認してください。");
    } finally {
      if (active.current) setBusy(false);
    }
  };

  const button = "rounded border border-stone-600 bg-white px-4 py-2 disabled:opacity-50";
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 p-6 text-stone-800">
      <h1 className="text-2xl font-bold">楽器のLED接続テスト</h1>
      <p>Stamp を USB でつなぎ、接続してから判定を送ります。</p>
      <p>この画面は検証用です。対応する受信側のプログラムが必要です。</p>
      <button className={button} disabled={busy || connected} onClick={() => void connect()}>
        接続する
      </button>
      <p role="status">{message}</p>
      <div className="flex flex-wrap gap-3">
        {PARTS.map(({ id, name }) => (
          <button
            key={id}
            className={button + " aria-pressed:bg-amber-200"}
            aria-pressed={part === id}
            disabled={busy}
            onClick={() => setPart(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {(
          [
            ["perfect", "ぴったり"],
            ["good", "いいね"],
            ["miss", "おしい"],
          ] as const
        ).map(([grade, label]) => (
          <button
            key={grade}
            className={button}
            disabled={!connected || busy}
            onClick={() => void send(grade, label)}
          >
            {label}
          </button>
        ))}
      </div>
    </main>
  );
}
