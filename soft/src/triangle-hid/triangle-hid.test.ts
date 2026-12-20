import { describe, expect, it, vi } from "vite-plus/test";
import {
  connectStamp,
  createGradeSender,
  restoreStamp,
  sendGrade,
  type HidDevice,
} from "#/triangle-hid/triangle-hid";

describe("楽器の USB HID", () => {
  it("指定の通信口を選択し、開く", async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const device = {
      opened: false,
      open,
    } as unknown as HidDevice;
    const requestDevice = vi.fn().mockResolvedValue([device]);
    expect(await connectStamp(Object.assign(new EventTarget(), { requestDevice }))).toBe(device);
    expect(requestDevice).toHaveBeenCalledWith({
      filters: [{ vendorId: 0x303a, productId: 0x1001, usagePage: 0xff00, usage: 1 }],
    });
    expect(open).toHaveBeenCalledOnce();
  });

  it("選択を取り消したら接続しない", async () => {
    expect(
      await connectStamp(Object.assign(new EventTarget(), { requestDevice: async () => [] })),
    ).toBeUndefined();
  });

  it("許可済みの Stamp を選び、開く", async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const other = { vendorId: 1, productId: 2 } as unknown as HidDevice;
    const stamp = {
      vendorId: 0x303a,
      productId: 0x1001,
      opened: false,
      open,
    } as unknown as HidDevice;
    expect(await restoreStamp({ getDevices: async () => [other, stamp] })).toBe(stamp);
    expect(open).toHaveBeenCalledOnce();
  });

  it("許可済みの Stamp がなければつながない", async () => {
    expect(await restoreStamp({ getDevices: async () => [] })).toBeUndefined();
  });

  it.each([
    ["perfect", 1],
    ["good", 2],
    ["miss", 3],
  ] as const)("%s を値 %i で送る", async (grade, value) => {
    const sendReport = vi.fn().mockResolvedValue(undefined);
    await sendGrade({ sendReport } as unknown as HidDevice, "triangle", grade);
    expect(sendReport).toHaveBeenCalledWith(0x10, new Uint8Array([value]));
  });

  it("送信が遅いときは最新の判定だけを送り、古い判定は送らない", async () => {
    let finish = () => {};
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sendReport = vi.fn().mockReturnValueOnce(first).mockResolvedValue(undefined);
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn(), () => 0);
    sender.send("triangle", "perfect");
    sender.send("triangle", "good");
    sender.send("triangle", "miss");
    finish();
    await vi.waitFor(() => expect(sendReport).toHaveBeenCalledTimes(2));
    expect(sendReport).toHaveBeenLastCalledWith(0x10, new Uint8Array([3]));
  });

  it("同時に届いた別の楽器の判定を上書きしない", async () => {
    const sendReport = vi.fn().mockResolvedValue(undefined);
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn(), () => 0);
    sender.send("taiko", "perfect");
    sender.send("castanets", "good");
    sender.send("handbell", "miss");
    sender.send("triangle", "perfect");
    await vi.waitFor(() => expect(sendReport).toHaveBeenCalledTimes(4));
    expect(sendReport.mock.calls.map(([, data]) => data[0])).toEqual([0x11, 0x22, 0x43, 1]);
  });

  it("送信待ちが古ければ破棄する", async () => {
    let finish = () => {};
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sendReport = vi.fn().mockReturnValueOnce(first);
    let time = 0;
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn(), () => time);
    sender.send("triangle", "perfect");
    sender.send("triangle", "good");
    time = 101;
    finish();
    await vi.waitFor(() => expect(sendReport).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(sendReport).toHaveBeenCalledTimes(1);
  });

  it("切断したら送信待ちを破棄する", async () => {
    let finish = () => {};
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sendReport = vi.fn().mockReturnValueOnce(first);
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn());
    sender.send("triangle", "perfect");
    sender.send("triangle", "good");
    sender.stop();
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(sendReport).toHaveBeenCalledTimes(1);
  });
});
