import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readRoom } from "#/cheer/room-name";
import { readUltrasonic } from "#/ultrasonic/mode";
import { FONT_FAMILY, SONG_SELECT } from "#/config";
import { CUSTOM_SONG_ID } from "#/score/custom-song";
import { SONGS } from "#/score/songs";
import {
  lengthLabel,
  nextSelect,
  playLengthMs,
  speedLabel,
  type SelectInput,
  type SelectState,
} from "#/song-select/song-select";
import {
  Card,
  CARD_TEXT,
  Confirm,
  Guide,
  INK,
  PAPER,
  ProgressBar,
  SmallButton,
  SongCardBody,
} from "#/song-select/ui";
import { useCustomSong, type CustomSongState } from "#/song-select/use-custom-song";
import { useSelectKeys } from "#/song-select/use-select-keys";

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= と ?ultrasonic= は、そのまま /play に引き継ぐ。
  validateSearch: (search) => ({ ...readRoom(search), ...readUltrasonic(search) }),
});

/** 「じぶんの きょく」の札の番号。用意してある曲のうしろ (いちばん右) に置く。 */
const CUSTOM_INDEX = SONGS.length;

// 曲を選ぶ画面。楽器を叩いて選び、決めて「これで あそぶ?」にもう一度こたえたら /play で遊ぶ。
// いちばん右の「じぶんの きょく」では、持ち込んだ曲のファイルから譜面を作って遊べる。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });
  const custom = useCustomSong();

  const apply = (input: SelectInput) => {
    const next = nextSelect(select, input, SONGS.length + 1);
    // 「じぶんの きょく」をまだ作っていなければ、決めたときに「これで あそぶ?」の代わりにファイルを選ぶ。
    if (
      next.state.confirming &&
      !select.confirming &&
      next.state.index === CUSTOM_INDEX &&
      !custom.song
    ) {
      if (custom.state.status !== "analyzing") custom.open();
      return;
    }
    setSelect(next.state);
    if (next.start !== undefined) {
      const song = next.start === CUSTOM_INDEX ? CUSTOM_SONG_ID : SONGS[next.start].id;
      void navigate({ to: "/play", search: { ...search, song } });
    }
  };
  const loadFile = (file: File | undefined) => {
    if (!file) return;
    custom.load(file);
    setSelect({ index: CUSTOM_INDEX, confirming: false });
  };
  useSelectKeys(apply);

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-[4vh] overflow-hidden px-[4vw] py-[4vh] select-none"
      style={{ backgroundColor: PAPER, color: INK, fontFamily: FONT_FAMILY }}
      // 曲のファイルは、画面のどこにドラッグしても受け取る。
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        loadFile(event.dataTransfer.files[0]);
      }}
    >
      <h1 className="text-[min(9vh,7vw)] font-bold">{SONG_SELECT.title}</h1>

      <ul className="flex w-full max-w-[1600px] items-stretch justify-center gap-[2vw]">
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
        <CustomCard
          state={custom.state}
          selected={select.index === CUSTOM_INDEX}
          disabled={select.confirming}
          onClick={() => {
            if (custom.song) setSelect({ index: CUSTOM_INDEX, confirming: true });
            else {
              setSelect({ index: CUSTOM_INDEX, confirming: false });
              if (custom.state.status !== "analyzing") custom.open();
            }
          }}
          onChoose={custom.open}
          onDownload={custom.download}
        />
      </ul>
      <input
        ref={custom.inputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(event) => {
          loadFile(event.target.files?.[0]);
          // 同じファイルをもう一度選んでも onChange が来るように、空にしておく。
          event.target.value = "";
        }}
      />

      <Guide />
      {select.confirming && (
        <Confirm
          title={
            select.index === CUSTOM_INDEX ? (custom.song?.title ?? "") : SONGS[select.index].title
          }
          onInput={(input) => apply(input)}
        />
      )}
    </div>
  );
}

// 「じぶんの きょく」の札。ファイルを選ぶ前・解析中・遊べる・失敗の 4 つの様子で中身を変える。
// 遊べるときは、別の曲を選び直すボタンと、作った譜面を書き出すボタンを札の下に出す。
function CustomCard({
  state,
  selected,
  disabled,
  onClick,
  onChoose,
  onDownload,
}: {
  state: CustomSongState;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  onChoose: () => void;
  onDownload: () => void;
}) {
  return (
    <li className="flex flex-1 flex-col gap-[1.5vh]">
      <Card selected={selected} disabled={disabled} dashed onClick={onClick}>
        <span className={`${CARD_TEXT.title} whitespace-nowrap`}>
          {state.status === "ready" ? state.song.title : "じぶんの きょく"}
        </span>
        <CustomCardBody state={state} />
      </Card>
      {state.status === "ready" && (
        <div className={`flex justify-center gap-[1vw] font-bold ${CARD_TEXT.note}`}>
          <SmallButton onClick={onChoose}>べつの きょく</SmallButton>
          <SmallButton onClick={onDownload}>ふめんを かきだす</SmallButton>
        </div>
      )}
    </li>
  );
}

function CustomCardBody({ state }: { state: CustomSongState }) {
  const text = `${CARD_TEXT.body} text-center`;
  if (state.status === "analyzing") {
    return (
      <>
        <span className={text}>しらべちゅう… {Math.floor(state.progress * 100)}%</span>
        <ProgressBar ratio={state.progress} />
      </>
    );
  }
  if (state.status === "ready") {
    return (
      <span className={`${text} whitespace-nowrap`}>
        はやさ: {speedLabel(state.song)}
        <br />
        ながさ: やく {lengthLabel(playLengthMs(state.song))}
      </span>
    );
  }
  return (
    <>
      {state.status === "error" && <span className={text}>{state.message}</span>}
      <span className={text}>
        きょくの ファイルを
        <br />
        えらぶか ドラッグしてね
      </span>
      {/* 曲の権利のため、持ち込んだ曲はどこにも送らない。それを伝える。 */}
      <span className="text-[min(2vh,1vw)]">この たんまつの なかだけで つかうよ</span>
    </>
  );
}
