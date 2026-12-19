import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { FullscreenButton } from "#/components/fullscreen-button";
import { HazeBackground } from "#/components/haze-background";
import { Logo } from "#/components/logo";
import { readUltrasonic } from "#/ultrasonic/mode";
import { FONT_FAMILY, SONG_SELECT } from "#/config";
import { SONGS } from "#/score/songs";
import { nextSelect, type SelectInput, type SelectState } from "#/song-select/song-select";
import { Card, CARD_TEXT, Confirm, Guide, SongCardBody } from "#/song-select/ui";
import { useSelectKeys } from "#/song-select/use-select-keys";
import { previewOfSong, useSongPreview } from "#/song-select/use-song-preview";

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= と ?ultrasonic= と ?qr= は、そのまま /play と /my-songs に引き継ぐ。
  validateSearch: (search) => ({
    ...readRoom(search),
    ...readUltrasonic(search),
    ...readQr(search),
  }),
});

/** 「じぶんの きょく」の札の番号。用意してある曲のうしろ (いちばん右) に置く。 */
const MINE_INDEX = SONGS.length;

// 曲を選ぶ画面。楽器を叩いて選び、決めて「これで あそぶ?」にもう一度こたえたら /play で遊ぶ。
// いちばん右の「じぶんの きょく」で決めると、保存した曲が並ぶ画面 (/my-songs) に移る。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });
  const count = useMySongCount();

  const openMine = () => void navigate({ to: "/my-songs", search });
  const apply = (input: SelectInput) => {
    const next = nextSelect(select, input, SONGS.length + 1);
    // 「じぶんの きょく」は、「これで あそぶ?」を聞かずにそのまま /my-songs に移る。
    if (next.state.confirming && !select.confirming && next.state.index === MINE_INDEX) {
      openMine();
      return;
    }
    setSelect(next.state);
    if (next.start !== undefined) {
      void navigate({ to: "/play", search: { ...search, song: SONGS[next.start].id } });
    }
  };
  useSelectKeys(apply);
  // 選んでいる曲の聞きどころを流す。「これで あそぶ?」のあいだも流し、始めて /play に移ったら止まる。
  const selected = select.index < MINE_INDEX ? SONGS[select.index] : undefined;
  useSongPreview(useMemo(() => selected && previewOfSong(selected), [selected]));

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-[3vh] overflow-hidden px-[4vw] pt-[3vh] pb-[3vh] select-none text-ink"
      style={{ fontFamily: FONT_FAMILY }}
    >
      <HazeBackground />
      <FullscreenButton />

      <h1>
        <Logo className="h-[min(30vh,26vw)]" />
      </h1>
      <p className="text-[min(6vh,4.6vw)] font-bold">{SONG_SELECT.title}</p>

      {/* 札が 5 枚あるので、すき間をつめ、文字を少し小さくして 1 行に収める。 */}
      <ul className="flex w-full max-w-[1800px] items-stretch justify-center gap-[1.2vw] [--card-text:0.82]">
        {SONGS.map((song, at) => (
          <li key={song.id} className="flex flex-1">
            <Card
              selected={at === select.index}
              disabled={select.confirming}
              // クリックした曲に決めて、「これで あそぶ?」を聞く。
              onClick={() => setSelect({ index: at, confirming: true })}
            >
              <SongCardBody song={song} />
            </Card>
          </li>
        ))}
        <li className="flex flex-1">
          <Card
            selected={select.index === MINE_INDEX}
            disabled={select.confirming}
            dashed
            onClick={openMine}
          >
            <span className={`${CARD_TEXT.title} whitespace-nowrap`}>じぶんの きょく</span>
            <span className={`${CARD_TEXT.body} text-center`}>
              {count === undefined || count === 0 ? (
                <>
                  すきな きょくで
                  <br />
                  あそべるよ
                </>
              ) : (
                `${count} きょく ほぞんしてあるよ`
              )}
            </span>
          </Card>
        </li>
      </ul>

      <Guide />
      {select.confirming && select.index < MINE_INDEX && (
        <Confirm title={SONGS[select.index].title} onInput={(input) => apply(input)} />
      )}
    </div>
  );
}

/** 保存してある曲の数。札に出すだけなので、読めなければ undefined のまま。 */
function useMySongCount(): number | undefined {
  const [count, setCount] = useState<number | undefined>(undefined);
  useEffect(() => {
    let active = true;
    // IndexedDB を使うのはこの札だけなので、ここで遅れて読み込む。
    import("#/my-songs/store")
      .then(({ listMySongs }) => listMySongs())
      .then((songs) => {
        if (active) setCount(songs.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return count;
}
