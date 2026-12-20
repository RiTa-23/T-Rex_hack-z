import type { PartId } from "#/config";
export type LedGrade = "perfect" | "good" | "miss";

// 上位4ビットは楽器ID。既存のトライアングルだけは従来どおり0を使う。
const prefix: Record<PartId, number> = {
  taiko: 0x10,
  castanets: 0x20,
  triangle: 0,
  handbell: 0x40,
};
export const JUDGE_HID = {
  vendorId: 0x303a,
  productId: 0x1001,
  usagePage: 0xff00,
  usage: 0x01,
  reportId: 0x10,
  grades: { perfect: 0x01, good: 0x02, miss: 0x03 },
} as const;

// WebHID の型は標準の DOM 型に含まれないため、ここで使う部分だけ定義する。
export type HidDevice = {
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly opened: boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: Uint8Array): Promise<void>;
};

export type HidAccess = EventTarget & {
  requestDevice(options: {
    filters: { vendorId: number; productId: number; usagePage: number; usage: number }[];
  }): Promise<HidDevice[]>;
  getDevices(): Promise<HidDevice[]>;
};

export function browserHid(): HidAccess | undefined {
  return (navigator as Navigator & { hid?: HidAccess }).hid;
}

// 機器選択画面を出すため、ボタンを押した処理から直接呼ぶ。
export async function connectStamp(
  hid: Pick<HidAccess, "requestDevice">,
): Promise<HidDevice | undefined> {
  // 用途番号だけでは内蔵タッチパッドも候補に入るため、USBの機器IDも照合する。
  const { vendorId, productId, usagePage, usage } = JUDGE_HID;
  const [device] = await hid.requestDevice({
    filters: [{ vendorId, productId, usagePage, usage }],
  });
  if (!device) return undefined;
  if (!device.opened) await device.open();
  return device;
}

// 一度許可した Stamp は、機器選択画面を出さずにつなぎ直せる。
export async function restoreStamp(
  hid: Pick<HidAccess, "getDevices">,
): Promise<HidDevice | undefined> {
  const devices = await hid.getDevices();
  const device = devices.find(
    ({ vendorId, productId }) =>
      vendorId === JUDGE_HID.vendorId && productId === JUDGE_HID.productId,
  );
  if (!device) return undefined;
  if (!device.opened) await device.open();
  return device;
}

export async function sendGrade(device: HidDevice, part: PartId, grade: LedGrade): Promise<void> {
  await device.sendReport(
    JUDGE_HID.reportId,
    new Uint8Array([prefix[part] | JUDGE_HID.grades[grade]]),
  );
}

// 送信中は楽器ごとに最新の判定だけを待たせ、古くなった演出は送らない。
export function createGradeSender(
  device: HidDevice,
  onError: () => void,
  now = () => performance.now(),
) {
  const pending = new Map<PartId, { grade: LedGrade; time: number }>();
  let sending = false;
  let stopped = false;

  const drain = async () => {
    if (sending || stopped) return;
    sending = true;
    try {
      for (const [part, next] of pending) {
        pending.delete(part);
        if (now() - next.time > 100) continue;
        await sendGrade(device, part, next.grade);
      }
    } catch {
      pending.clear();
      if (!stopped) {
        stopped = true;
        onError();
      }
    } finally {
      sending = false;
    }
  };

  return {
    send(part: PartId, grade: LedGrade) {
      if (stopped) return;
      pending.set(part, { grade, time: now() });
      void drain();
    },
    stop() {
      stopped = true;
      pending.clear();
    },
  };
}
