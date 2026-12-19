import { describe, expect, it, vi } from "vite-plus/test";
import { connectTriangle, sendTriangleGrade, type HidDevice } from "#/triangle-hid/triangle-hid";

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
});
