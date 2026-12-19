import { expect, it, vi } from "vite-plus/test";

import { DEFAULT_SONG } from "#/score/songs";
import { CUSTOM_SONG_ID, getCustomSong, setCustomSong } from "#/score/custom-song";

it("新しい曲を置くと、前の曲のファイルの URL を手放す", () => {
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const first = { ...DEFAULT_SONG, id: CUSTOM_SONG_ID, music: "blob:first" };
  const second = { ...DEFAULT_SONG, id: CUSTOM_SONG_ID, music: "blob:second" };
  setCustomSong(first);
  expect(revoke).not.toHaveBeenCalled();
  setCustomSong(second);
  expect(revoke).toHaveBeenCalledWith("blob:first");
  expect(getCustomSong()).toBe(second);
  revoke.mockRestore();
});
