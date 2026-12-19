export type TriangleGrade = "perfect" | "good" | "miss";

// ハード側との仕様が確定したら、同じ値を両側で使う。
export const TRIANGLE_HID = {
  usagePage: 0xff00,
  usage: 0x01,
  reportId: 0x10,
  grades: { perfect: 0x01, good: 0x02, miss: 0x03 },
} as const;

// WebHID の型は標準の DOM 型に含まれないため、ここで使う部分だけ定義する。
export type HidDevice = {
  readonly productName: string;
  readonly opened: boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: Uint8Array): Promise<void>;
};

export type HidAccess = EventTarget & {
  requestDevice(options: { filters: { usagePage: number; usage: number }[] }): Promise<HidDevice[]>;
};

export function browserHid(): HidAccess | undefined {
  return (navigator as Navigator & { hid?: HidAccess }).hid;
}

// 機器選択画面を出すため、ボタンを押した処理から直接呼ぶ。
export async function connectTriangle(hid: HidAccess): Promise<HidDevice | undefined> {
  const [device] = await hid.requestDevice({
    filters: [{ usagePage: TRIANGLE_HID.usagePage, usage: TRIANGLE_HID.usage }],
  });
  if (!device) return undefined;
  if (!device.opened) await device.open();
  return device;
}

export async function sendTriangleGrade(device: HidDevice, grade: TriangleGrade): Promise<void> {
  await device.sendReport(TRIANGLE_HID.reportId, new Uint8Array([TRIANGLE_HID.grades[grade]]));
}

// 送信中は最新の判定だけを待たせ、古くなった演出は送らない。
export function createGradeSender(
  device: HidDevice,
  onError: () => void,
  now = () => performance.now(),
) {
  let pending: { grade: TriangleGrade; time: number } | undefined;
  let sending = false;
  let stopped = false;

  const drain = async () => {
    if (sending || stopped) return;
    sending = true;
    try {
      while (!stopped && pending) {
        const next = pending;
        pending = undefined;
        if (now() - next.time > 100) continue;
        await sendTriangleGrade(device, next.grade);
      }
    } catch {
      pending = undefined;
      if (!stopped) {
        stopped = true;
        onError();
      }
    } finally {
      sending = false;
    }
  };

  return {
    send(grade: TriangleGrade) {
      if (stopped) return;
      pending = { grade, time: now() };
      void drain();
    },
    stop() {
      stopped = true;
      pending = undefined;
    },
  };
}
