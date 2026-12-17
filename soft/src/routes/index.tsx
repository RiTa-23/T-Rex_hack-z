import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readRoom } from "#/cheer/room-name";
import { COLORS, FONT_FAMILY, PARTS, SONG_SELECT, type PartId } from "#/config";
import { SONGS } from "#/score/songs";
import { actionOf, lengthLabel, playLengthMs, speedLabel } from "#/song-select/song-select";

export const Route = createFileRoute("/")({
  component: SongSelect,
  // ?room= は、そのまま /play に引き継ぐ。
  validateSearch: readRoom,
});

const INK = cssColor(COLORS.ink);
const PAPER = cssColor(COLORS.paper);
const SELECTED = cssColor(SONG_SELECT.selectedColor);

const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

// 曲を選ぶ画面。楽器を叩いて選び、決めたら /play で遊ぶ。
function SongSelect() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  // キーを聞く処理は 1 度だけ登録するので、いま選んでいる曲はここから読む。
  const indexRef = useRef(index);
  indexRef.current = index;

  const decide = (at: number) =>
    void navigate({ to: "/play", search: { ...search, song: SONGS[at].id } });
  const decideRef = useRef(decide);
  decideRef.current = decide;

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
      const action = part
        ? actionOf(part, indexRef.current, SONGS.length)
        : keyboardAction(event.code, indexRef.current);
      if (!action) return;
      if (action.type === "move") setIndex(action.index);
      else decideRef.current(action.index);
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
          const selected = at === index;
          return (
            <li key={song.id} className="flex flex-1">
              <button
                type="button"
                onClick={() => decide(at)}
                onMouseEnter={() => setIndex(at)}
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
    </div>
  );
}

// 叩き方の案内。キャラの絵と、そのキャラを叩くとどうなるかを並べる。
function Guide() {
  const prev = partOf(SONG_SELECT.prev);
  const next = partOf(SONG_SELECT.next);
  const decide = SONG_SELECT.decide.map(partOf);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-[4vw] gap-y-[2vh] text-[min(4vh,2.4vw)] font-bold">
      <span className="flex items-center gap-[1vw]">
        <Character part={prev} />← ひだり
      </span>
      <span className="flex items-center gap-[1vw]">
        {decide.map((part) => (
          <Character key={part.id} part={part} />
        ))}
        で けってい!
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

// 楽器がないときに、キーボードで選ぶ。
function keyboardAction(code: string, index: number) {
  if (code === "ArrowLeft") return actionOf(SONG_SELECT.prev, index, SONGS.length);
  if (code === "ArrowRight") return actionOf(SONG_SELECT.next, index, SONGS.length);
  if (code === "Enter") return actionOf(SONG_SELECT.decide[0], index, SONGS.length);
  return undefined;
}

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
