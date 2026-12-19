import { afterEach, expect, it, vi } from "vite-plus/test";
import { createMusic } from "#/renderer/sound/music";
import { SONGS } from "#/score/songs";

afterEach(() => vi.unstubAllGlobals());

it("音声ノードの準備が失敗したら AudioContext を閉じる", async () => {
  const close = vi.fn().mockResolvedValue(undefined);
  const error = new Error("音声ノードの準備に失敗");
  vi.stubGlobal(
    "AudioContext",
    class {
      close = close;
    },
  );
  vi.stubGlobal(
    "GainNode",
    class {
      constructor() {
        throw error;
      }
    },
  );

  await expect(createMusic(SONGS[0])).rejects.toBe(error);
  expect(close).toHaveBeenCalledOnce();
});
