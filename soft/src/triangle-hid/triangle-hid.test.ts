import { describe, expect, it, vi } from "vite-plus/test";
import {
  connectTriangle,
  createGradeSender,
  sendTriangleGrade,
  type HidDevice,
} from "#/triangle-hid/triangle-hid";

describe("トライアングルの USB HID", () => {
  it("指定の通信口を選択し、開く", async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const device = {
      opened: false,
      open,
    } as unknown as HidDevice;
    const requestDevice = vi.fn().mockResolvedValue([device]);
    expect(await connectTriangle(Object.assign(new EventTarget(), { requestDevice }))).toBe(device);
    expect(requestDevice).toHaveBeenCalledWith({ filters: [{ usagePage: 0xff00, usage: 1 }] });
    expect(open).toHaveBeenCalledOnce();
  });

  it("選択を取り消したら接続しない", async () => {
    expect(
      await connectTriangle(Object.assign(new EventTarget(), { requestDevice: async () => [] })),
    ).toBeUndefined();
  });

  it.each([
    ["perfect", 1],
    ["good", 2],
    ["miss", 3],
  ] as const)("%s を値 %i で送る", async (grade, value) => {
    const sendReport = vi.fn().mockResolvedValue(undefined);
    await sendTriangleGrade({ sendReport } as unknown as HidDevice, grade);
    expect(sendReport).toHaveBeenCalledWith(0x10, new Uint8Array([value]));
  });

  it("送信が遅いときは最新の判定だけを送り、古い判定は送らない", async () => {
    let finish = () => {};
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sendReport = vi.fn().mockReturnValueOnce(first).mockResolvedValue(undefined);
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn(), () => 0);
    sender.send("perfect");
    sender.send("good");
    sender.send("miss");
    finish();
    await vi.waitFor(() => expect(sendReport).toHaveBeenCalledTimes(2));
    expect(sendReport).toHaveBeenLastCalledWith(0x10, new Uint8Array([3]));
  });

  it("送信待ちが古ければ破棄する", async () => {
    let finish = () => {};
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sendReport = vi.fn().mockReturnValueOnce(first);
    let time = 0;
    const sender = createGradeSender({ sendReport } as unknown as HidDevice, vi.fn(), () => time);
    sender.send("perfect");
    sender.send("good");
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
    sender.send("perfect");
    sender.send("good");
    sender.stop();
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(sendReport).toHaveBeenCalledTimes(1);
  });
});
