import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readRoom } from "#/cheer/room-name";
import { readUltrasonic } from "#/ultrasonic/mode";
import { FONT_FAMILY, SONG_SELECT } from "#/config";
import { SONGS } from "#/score/songs";
import { nextSelect, type SelectInput, type SelectState } from "#/song-select/song-select";
import { Card, CARD_TEXT, Confirm, Guide, INK, PAPER, SongCardBody } from "#/song-select/ui";
import { useSelectKeys } from "#/song-select/use-select-keys";

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= と ?ultrasonic= は、そのまま /play と /mine に引き継ぐ。
  validateSearch: (search) => ({ ...readRoom(search), ...readUltrasonic(search) }),
});

/** 「じぶんの きょく」の札の番号。用意してある曲のうしろ (いちばん右) に置く。 */
const MINE_INDEX = SONGS.length;

// 曲を選ぶ画面。楽器を叩いて選び、決めて「これで あそぶ?」にもう一度こたえたら /play で遊ぶ。
// いちばん右の「じぶんの きょく」で決めると、保存した曲が並ぶ画面 (/mine) に移る。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });
  const count = useMySongCount();

  const openMine = () => void navigate({ to: "/mine", search });
  const apply = (input: SelectInput) => {
    const next = nextSelect(select, input, SONGS.length + 1);
    // 「じぶんの きょく」は、「これで あそぶ?」を聞かずにそのまま /mine に移る。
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

  const [isFullscreen, setIsFullscreen] = useState(false);

  function syncFullscreen() {
    setIsFullscreen(document.fullscreenElement !== null);
  }

  async function toggleFullscreen() {
    try {
      if(document.fullscreenElement === null) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
      
    } catch (error) {
      console.error("全画面表示にできませんでした", error);
    }
  }

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-[4vh] overflow-hidden px-[4vw] py-[4vh] select-none"
      style={{ backgroundColor: PAPER, color: INK, fontFamily: FONT_FAMILY }}
    >
      <button type="button" onClick={toggleFullscreen}>
        {isFullscreen ? "全画面を解除する" : "全画面にする"}
      </button>

      <h1 className="text-[min(9vh,7vw)] font-bold">{SONG_SELECT.title}</h1>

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
