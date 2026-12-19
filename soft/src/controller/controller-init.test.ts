import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  destroy: vi.fn(),
  createMusic: vi.fn(),
  musicDestroy: vi.fn(),
}));

vi.mock("pixi.js", () => ({
  Application: class {
    init = mocks.init;
    destroy = mocks.destroy;
  },
}));
vi.mock("#/renderer/sound/music", () => ({ createMusic: mocks.createMusic }));
vi.mock("#/renderer/pixi/scene", () => ({ createScene: vi.fn() }));
vi.mock("#/renderer/sound/sound", () => ({ createSound: vi.fn() }));

import { createController } from "#/controller/controller";
import { SONGS } from "#/score/songs";

describe("画面と音楽の準備", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", { devicePixelRatio: 1 });
  });

  it("音楽の準備が失敗したら、準備済みの画面を破棄する", async () => {
    const error = new Error("音声の準備に失敗");
    mocks.init.mockResolvedValue(undefined);
    mocks.createMusic.mockRejectedValue(error);

    await expect(createController({} as HTMLElement, "room", SONGS[0], () => {})).rejects.toBe(
      error,
    );
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });

  it("画面の準備が失敗したら、準備済みの音楽を破棄する", async () => {
    const error = new Error("画面の準備に失敗");
    mocks.init.mockRejectedValue(error);
    mocks.createMusic.mockResolvedValue({ destroy: mocks.musicDestroy });

    await expect(createController({} as HTMLElement, "room", SONGS[0], () => {})).rejects.toBe(
      error,
    );
    expect(mocks.musicDestroy).toHaveBeenCalledOnce();
  });
});
