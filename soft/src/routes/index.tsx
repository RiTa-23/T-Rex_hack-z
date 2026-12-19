import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readRoom } from "#/cheer/room-name";
import { readUltrasonic } from "#/ultrasonic/mode";
import { COLORS, FONT_FAMILY, PARTS, SONG_SELECT, type PartId } from "#/config";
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

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= と ?ultrasonic= は、そのまま /play に引き継ぐ。
  validateSearch: (search) => ({ ...readRoom(search), ...readUltrasonic(search) }),
});

const INK = cssColor(COLORS.ink);
const PAPER = cssColor(COLORS.paper);
const SELECTED = cssColor(SONG_SELECT.selectedColor);

const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

// 曲を選ぶ画面。楽器を叩いて選び、決めて「これで あそぶ?」にもう一度こたえたら /play で遊ぶ。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });

  const apply = (input: SelectInput) => {
    const next = nextSelect(select, input, SONGS.length);
    setSelect(next.state);
    if (next.start !== undefined) {
      void navigate({ to: "/play", search: { ...search, song: SONGS[next.start].id } });
    }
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
    >
      <h1 className="text-[min(9vh,7vw)] font-bold">{SONG_SELECT.title}</h1>

      <ul className="flex w-full max-w-[1600px] items-stretch justify-center gap-[3vw]">
        {SONGS.map((song, at) => {
          const selected = at === select.index;
          return (
            <li key={song.id} className="flex flex-1">
              <button
                type="button"
                // クリックした曲に決めて、「これで あそぶ?」を聞く。
                onClick={() => setSelect({ index: at, confirming: true })}
                disabled={select.confirming}
                className="flex flex-1 flex-col items-center justify-center gap-[2vh] rounded-[3vw] border-[6px] px-[2vw] py-[4vh] transition-transform duration-200"
                style={{
                  borderColor: INK,
                  backgroundColor: selected ? SELECTED : PAPER,
                  transform: selected ? "scale(1.06)" : "scale(0.94)",
                  opacity: selected ? 1 : 0.7,
                }}
              >
                <span className="text-[min(5vh,2.3vw)] leading-tight font-bold whitespace-nowrap">
                  {song.title}
                </span>
                <span className="text-[min(3.4vh,1.8vw)] leading-relaxed whitespace-nowrap">
                  はやさ: {speedLabel(song)}
                  <br />
                  ながさ: やく {lengthLabel(playLengthMs(song))}
                </span>
                <span className="text-[min(2.4vh,1.3vw)] whitespace-nowrap">
                  音楽：{song.artist}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Guide />
      {select.confirming && (
        <Confirm title={SONGS[select.index].title} onInput={(input) => apply(input)} />
      )}
    </div>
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
