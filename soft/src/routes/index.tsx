import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readRoom } from "#/cheer/room-name";
import { readUltrasonic } from "#/ultrasonic/mode";
import { COLORS, FONT_FAMILY, PARTS, SONG_SELECT, type PartId } from "#/config";
import { CUSTOM_SONG_ID } from "#/score/custom-song";
import { SONGS } from "#/score/songs";
import {
  inputOf,
  lengthLabel,
  nextSelect,
  playLengthMs,
  speedLabel,
  type SelectInput,
  type SelectState,
} from "#/song-select/song-select";
import { useCustomSong, type CustomSongState } from "#/song-select/use-custom-song";

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= と ?ultrasonic= は、そのまま /play に引き継ぐ。
  validateSearch: (search) => ({ ...readRoom(search), ...readUltrasonic(search) }),
});

const INK = cssColor(COLORS.ink);
const PAPER = cssColor(COLORS.paper);
const SELECTED = cssColor(SONG_SELECT.selectedColor);

const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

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
  // キーを聞く処理は 1 度だけ登録するので、いまの状態で動く apply はここから読む。
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    let disposed = false;
    let sound: { play: (part: PartId) => void; destroy: () => void } | undefined;
    // 叩くと楽器の音が鳴る。Tone.js はブラウザ専用なので、SSR で読まれないようにここで読み込む。
    void import("#/renderer/sound/sound").then(({ createSound }) => {
      if (disposed) return;
      sound = createSound();
    });
    void import("#/renderer/pixi/font").then(({ loadFont }) => loadFont());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part) sound?.play(part);
      const input = part ? inputOf(part) : KEYBOARD[event.code];
      if (input) applyRef.current(input);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKeyDown);
      sound?.destroy();
    };
  }, []);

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
        {SONGS.map((song, at) => {
          const selected = at === select.index;
          return (
            <li key={song.id} className="flex flex-1">
              <button
                type="button"
                // クリックした曲に決めて、「これで あそぶ?」を聞く。
                onClick={() => setSelect({ index: at, confirming: true })}
                disabled={select.confirming}
                className="flex flex-1 flex-col items-center justify-center gap-[2vh] rounded-[3vw] border-[6px] px-[1.2vw] py-[4vh] transition-transform duration-200"
                style={{
                  borderColor: INK,
                  backgroundColor: selected ? SELECTED : PAPER,
                  transform: selected ? "scale(1.06)" : "scale(0.94)",
                  opacity: selected ? 1 : 0.7,
                }}
              >
                <span className="text-[min(4.6vh,1.9vw)] leading-tight font-bold whitespace-nowrap">
                  {song.title}
                </span>
                <span className="text-[min(3vh,1.35vw)] leading-relaxed whitespace-nowrap">
                  はやさ: {speedLabel(song)}
                  <br />
                  ながさ: やく {lengthLabel(playLengthMs(song))}
                </span>
                <span className="text-[min(2.2vh,1.1vw)] whitespace-nowrap">
                  音楽：{song.artist}
                </span>
              </button>
            </li>
          );
        })}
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
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex flex-1 flex-col items-center justify-center gap-[2vh] rounded-[3vw] border-[6px] border-dashed px-[1.2vw] py-[4vh] transition-transform duration-200"
        style={{
          borderColor: INK,
          backgroundColor: selected ? SELECTED : PAPER,
          transform: selected ? "scale(1.06)" : "scale(0.94)",
          opacity: selected ? 1 : 0.7,
        }}
      >
        <span className="text-[min(4.6vh,1.9vw)] leading-tight font-bold whitespace-nowrap">
          {state.status === "ready" ? state.song.title : "じぶんの きょく"}
        </span>
        <CustomCardBody state={state} />
      </button>
      {state.status === "ready" && (
        <div className="flex justify-center gap-[1vw] text-[min(2.2vh,1.1vw)] font-bold">
          <SmallButton onClick={onChoose}>べつの きょく</SmallButton>
          <SmallButton onClick={onDownload}>ふめんを かきだす</SmallButton>
        </div>
      )}
    </li>
  );
}

function CustomCardBody({ state }: { state: CustomSongState }) {
  const text = "text-[min(3vh,1.35vw)] leading-relaxed text-center";
  if (state.status === "analyzing") {
    const percent = Math.floor(state.progress * 100);
    return (
      <>
        <span className={text}>しらべちゅう… {percent}%</span>
        <span
          className="h-[2vh] w-4/5 overflow-hidden rounded-full border-[3px]"
          style={{ borderColor: INK }}
        >
          <span className="block h-full" style={{ width: `${percent}%`, backgroundColor: INK }} />
        </span>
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

function SmallButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border-[4px] px-[1.2vw] py-[0.6vh] whitespace-nowrap"
      style={{ borderColor: INK, backgroundColor: PAPER }}
    >
      {children}
    </button>
  );
}

// 決めたあとに出す「これで あそぶ?」。画面全体を薄く覆い、札の上で聞く。
function Confirm({ title, onInput }: { title: string; onInput: (input: SelectInput) => void }) {
  const decide = partOf(SONG_SELECT.decide);
  const cancel = partOf(SONG_SELECT.cancel);
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ backgroundColor: `${INK}66` }}
    >
      <div
        className="flex flex-col items-center gap-[4vh] rounded-[3vw] border-[6px] px-[5vw] py-[5vh]"
        style={{ borderColor: INK, backgroundColor: PAPER }}
      >
        <p className="text-[min(7vh,4vw)] font-bold whitespace-nowrap">
          「{title}」{SONG_SELECT.confirm}
        </p>
        <div className="flex gap-[4vw] text-[min(4.5vh,2.6vw)] font-bold">
          <button
            type="button"
            onClick={() => onInput("decide")}
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[1vh]"
            style={{ borderColor: INK, backgroundColor: SELECTED }}
          >
            <Character part={decide} />
            スタート!
          </button>
          <button
            type="button"
            onClick={() => onInput("cancel")}
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[1vh]"
            style={{ borderColor: INK }}
          >
            <Character part={cancel} />
            もどる
          </button>
        </div>
      </div>
    </div>
  );
}

// 叩き方の案内。キャラの絵と、そのキャラを叩くとどうなるかを並べる。
function Guide() {
  const prev = partOf(SONG_SELECT.prev);
  const next = partOf(SONG_SELECT.next);
  const decide = partOf(SONG_SELECT.decide);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-[4vw] gap-y-[2vh] text-[min(4vh,2.4vw)] font-bold">
      <span className="flex items-center gap-[1vw]">
        <Character part={prev} />← ひだり
      </span>
      <span className="flex items-center gap-[1vw]">
        <Character part={decide} />
        けってい!
      </span>
      <span className="flex items-center gap-[1vw]">
        みぎ →<Character part={next} />
      </span>
    </div>
  );
}

function Character({ part }: { part: (typeof PARTS)[number] }) {
  return <img src={part.image} alt={part.name} className="h-[14vh] w-[14vh]" draggable={false} />;
}

// 楽器がないときに、キーボードで選ぶ。KeyboardEvent.code ごとの入力。
const KEYBOARD: Partial<Record<string, SelectInput>> = {
  ArrowLeft: "prev",
  ArrowRight: "next",
  Enter: "decide",
  Escape: "cancel",
};

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
