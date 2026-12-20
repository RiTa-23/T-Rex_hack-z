import type { PartId } from "#/config";
import {
  browserHid,
  connectStamp,
  createGradeSender,
  restoreStamp,
  type HidDevice,
  type LedGrade,
} from "#/triangle-hid/triangle-hid";

export type LedStatus = "idle" | "connected" | "failed";

// Stamp との接続。画面を移っても切れないよう、画面の外で持つ。
let device: HidDevice | undefined;
let sender: ReturnType<typeof createGradeSender> | undefined;
let status: LedStatus = "idle";
let busy = false;
let started = false;
const listeners = new Set<() => void>();

function setStatus(next: LedStatus) {
  status = next;
  for (const listener of listeners) listener();
}

function detach() {
  sender?.stop();
  sender = undefined;
  device = undefined;
}

function attach(next: HidDevice) {
  device = next;
  sender = createGradeSender(next, () => {
    if (device !== next) return;
    detach();
    void next.close().catch(() => {});
    setStatus("failed");
  });
  setStatus("connected");
}

async function restore() {
  const hid = browserHid();
  if (!hid || device || busy) return;
  busy = true;
  try {
    const next = await restoreStamp(hid);
    if (next) attach(next);
  } catch {
    // 許可済みの機器を開けなくても、設定から選び直せる。
  } finally {
    busy = false;
  }
}

/** 許可済みの Stamp につなぎ、抜き差しを見張る。何度呼んでも 1 回だけ動く。 */
export function startLed() {
  const hid = browserHid();
  if (started || !hid) return;
  started = true;
  hid.addEventListener("connect", () => void restore());
  hid.addEventListener("disconnect", (event) => {
    if ((event as Event & { device: HidDevice }).device !== device) return;
    detach();
    setStatus("idle");
  });
  void restore();
}

/** 機器選択画面を出して Stamp につなぐ。ボタンを押した処理から直接呼ぶ。 */
export async function connectLed() {
  const hid = browserHid();
  if (!hid || device || busy) return;
  busy = true;
  try {
    const next = await connectStamp(hid);
    if (next) attach(next);
  } catch {
    setStatus("failed");
  } finally {
    busy = false;
  }
}

export function sendLedGrade(part: PartId, grade: LedGrade) {
  sender?.send(part, grade);
}

export function ledSupported() {
  return browserHid() !== undefined;
}

export function getLedStatus() {
  return status;
}

export function subscribeLed(listener: () => void) {
  startLed();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
