import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  browserHid,
  connectTriangle,
  sendTriangleGrade,
  type HidDevice,
  type TriangleGrade,
} from "#/triangle-hid/triangle-hid";

export const Route = createFileRoute("/hid-test")({ component: HidTest });

function HidTest() {
  const device = useRef<HidDevice | undefined>(undefined);
  const [message, setMessage] = useState("まだ接続していません。");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(
    () => () => {
      void device.current?.close().catch(() => {});
    },
    [],
  );

  const connect = async () => {
    const hid = browserHid();
    if (!hid) {
      setMessage("このブラウザでは USB HID を使えません。");
      return;
    }
    setBusy(true);
    try {
      const selected = await connectTriangle(hid);
      if (!selected) {
        setMessage("機器が選ばれませんでした。");
        return;
      }
      device.current = selected;
      setConnected(true);
      setMessage(`${selected.productName || "機器"} に接続しました。`);
    } catch {
      setMessage("接続できませんでした。機器とブラウザを確認してください。");
    } finally {
      setBusy(false);
    }
  };

  const send = async (grade: TriangleGrade, label: string) => {
    if (!device.current) return;
    setBusy(true);
    try {
      await sendTriangleGrade(device.current, grade);
      setMessage(`「${label}」を送信しました。`);
    } catch {
      setConnected(false);
      device.current = undefined;
      setMessage("送信できませんでした。接続を確認してください。");
    } finally {
      setBusy(false);
    }
  };

  const button = "rounded border border-stone-600 bg-white px-4 py-2 disabled:opacity-50";
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 p-6 text-stone-800">
      <h1 className="text-2xl font-bold">トライアングルの接続テスト</h1>
      <p>Stamp を USB でつなぎ、接続してから判定を送ります。</p>
      <p>この画面は検証用です。対応する受信側のプログラムが必要です。</p>
      <button className={button} disabled={busy || connected} onClick={() => void connect()}>
        接続する
      </button>
      <p role="status">{message}</p>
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
