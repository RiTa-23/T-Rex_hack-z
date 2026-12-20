import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { SettingsButton } from "#/components/settings-button";
import { HazeBackground } from "#/components/haze-background";
import { playSe, soundOf } from "#/renderer/sound/se";
import { readUltrasonic } from "#/ultrasonic/mode";
import { FONT_FAMILY, SONG_SELECT } from "#/config";
import { SONGS } from "#/score/songs";
import { nextSelect, type SelectInput, type SelectState } from "#/song-select/song-select";
import { Book, ShelfBoard, SmallGuide } from "#/song-select/book";
import { Confirm } from "#/song-select/ui";
import { useSelectKeys } from "#/song-select/use-select-keys";
import { previewOfSong, useSongPreview } from "#/song-select/use-song-preview";

export const Route = createFileRoute("/songs")({
  component: SongSelect,
  // ?room= と ?ultrasonic= と ?qr= は、そのまま /play と /my-songs に引き継ぐ。
  validateSearch: (search) => ({
    ...readRoom(search),
    ...readUltrasonic(search),
    ...readQr(search),
  }),
});

// 曲を選ぶ画面。楽器を叩いて選び、決めて「これで あそぶ?」にもう一度こたえたら /play で遊ぶ。
// cancel の楽器か右下のボタンで、じぶんの曲の画面 (/my-songs) に移る。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });

  const openMySongs = () => {
    playSe("decide");
    void navigate({ to: "/my-songs", search });
  };
  const apply = (input: SelectInput) => {
    if (!select.confirming && input === "cancel") return openMySongs();
    const next = nextSelect(select, input, SONGS.length);
    // 何も起きない入力では鳴らさない。
    if (next.state !== select || next.start !== undefined) playSe(soundOf(input));
    setSelect(next.state);
    if (next.start !== undefined) {
      void navigate({ to: "/play", search: { ...search, song: SONGS[next.start].id } });
    }
  };
  useSelectKeys(apply);
  // 選んでいる曲の聞きどころを流す。「これで あそぶ?」のあいだも流し、始めて /play に移ったら止まる。
  const selected = SONGS[select.index];
  useSongPreview(useMemo(() => previewOfSong(selected), [selected]));

  return (
    <div
      className="flex min-h-dvh items-center justify-center overflow-hidden select-none text-ink"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <HazeBackground />
      <SettingsButton />

      {/* 16:9 の台。中のものは cqw で大きさを決める。 */}
      <div className="relative flex aspect-video w-[min(100vw,177.78dvh)] flex-col items-center [container-type:inline-size]">
        <h1 className="mt-[3.4cqw] text-[4.6cqw] leading-none font-bold">{SONG_SELECT.title}</h1>
        <ul className="mt-auto flex items-end justify-center gap-[2.6cqw]">
          {SONGS.map((song, at) => (
            <li key={song.id} className="flex">
              <Book
                song={song}
                selected={at === select.index}
                disabled={select.confirming}
                // クリックした曲に決めて、「これで あそぶ?」を聞く。
                onClick={() => {
                  playSe("decide");
                  setSelect({ index: at, confirming: true });
                }}
              />
            </li>
          ))}
        </ul>
        <div className="mb-[8.4cqw]">
          <ShelfBoard />
        </div>
        <div className="absolute right-[2cqw] bottom-[1.4cqw]">
          <SmallGuide move={{ label: "じぶんの きょく", onClick: openMySongs }} />
        </div>
      </div>

      {select.confirming && <Confirm title={selected.title} onInput={(input) => apply(input)} />}
    </div>
  );
}
