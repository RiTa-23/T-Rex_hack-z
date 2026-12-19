import type { ReactNode } from "react";
import { ACCENT, INK, PAPER, WHITE } from "#/colors";
import { PARTS, SONG_SELECT, type PartId } from "#/config";
import { showsArtist, type Song } from "#/score/chart";
import {
  bpmLabel,
  lengthLabel,
  playLengthMs,
  speedLabel,
  type SelectInput,
} from "#/song-select/song-select";

// 曲を選ぶ画面で使う部品。札、「これで あそぶ?」、叩き方の案内など。

export const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

// 札の文字の大きさ。札を 4 枚並べても 1 行に収まる大きさにしている。
// もっと並べる画面では、並べる側で --card-text に 1 より小さい倍率を入れて縮める。
export const CARD_TEXT = {
  // 選んでいる札 (Card) の中では、名前の下に朱色の波線を引く。
  title:
    "text-[length:calc(min(4.6vh,1.9vw)*var(--card-text,1))] leading-tight font-bold decoration-(--accent) decoration-wavy decoration-[0.14em] underline-offset-[0.35em] group-data-selected:underline",
  body: "text-[length:calc(min(3vh,1.35vw)*var(--card-text,1))] leading-relaxed",
  note: "text-[length:calc(min(2.2vh,1.1vw)*var(--card-text,1))]",
} as const;

/** 選べる行やボタンの色。選んでいるものは色を塗らず、白い紙にしてこげ茶の影で浮かせる。 */
export function selectable(selected: boolean) {
  return {
    borderColor: INK,
    backgroundColor: selected ? WHITE : PAPER,
    boxShadow: selected ? `0 0.25em 0 ${INK}` : undefined,
  };
}

/** 押してほしいボタンの色。朱色の地に、紙色の字。 */
export const PRIMARY = { borderColor: INK, backgroundColor: ACCENT, color: PAPER } as const;

/** 画面の題。おしまいの「!」だけ朱色にする。 */
export function Heading({ children }: { children: string }) {
  const mark = children.endsWith("!");
  return (
    <h1 className="text-[min(9vh,7vw)] font-bold">
      {mark ? children.slice(0, -1) : children}
      {mark && <span style={{ color: ACCENT }}>!</span>}
    </h1>
  );
}

/** 曲の札。選んでいる札は大きく、白い紙にして、太い枠と影で浮かせる。dashed なら枠を点線にする (曲ではない札に使う)。 */
export function Card({
  selected,
  disabled,
  dashed = false,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  dashed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-selected={selected || undefined}
      className={`group flex flex-1 flex-col items-center justify-center gap-[2vh] rounded-[3vw] px-[1.2vw] py-[4vh] transition-transform duration-200 ${selected ? "border-[9px]" : "border-[6px]"} ${dashed ? "border-dashed" : ""}`}
      style={{
        borderColor: INK,
        backgroundColor: selected ? WHITE : PAPER,
        boxShadow: selected ? `0 1.5vh 0 ${INK}` : undefined,
        transform: selected ? "scale(1.06) translateY(-1.2vh)" : "scale(0.94)",
        opacity: selected ? 1 : 0.7,
      }}
    >
      {children}
    </button>
  );
}

/** 札に書く、曲の名前・はやさ (BPM も)・ながさ・作者。じぶんで入れた曲は作者を出さない。 */
export function SongCardBody({ song }: { song: Song }) {
  return (
    <>
      {/* 名前が長いときは、空白のところで折り返す。 */}
      <span className={`${CARD_TEXT.title} text-center [word-break:keep-all]`}>{song.title}</span>
      <span className={`${CARD_TEXT.body} whitespace-nowrap`}>
        {speedLabel(song)} ({bpmLabel(song)})
        <br />
        やく {lengthLabel(playLengthMs(song))}
      </span>
      {showsArtist(song) && (
        <span className={`${CARD_TEXT.note} whitespace-nowrap`}>音楽：{song.artist}</span>
      )}
    </>
  );
}

/** 解析の進み具合のバー。ratio は 0〜1。 */
export function ProgressBar({ ratio }: { ratio: number }) {
  return (
    <span
      className="h-[2vh] w-4/5 overflow-hidden rounded-full border-[3px]"
      style={{ borderColor: INK }}
    >
      <span
        className="block h-full"
        style={{ width: `${Math.floor(ratio * 100)}%`, backgroundColor: INK }}
      />
    </span>
  );
}

/** 札の下に置く小さなボタン。マウスで押すためのもの。 */
export function SmallButton({ onClick, children }: { onClick: () => void; children: string }) {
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
export function Confirm({
  title,
  onInput,
}: {
  title: string;
  onInput: (input: SelectInput) => void;
}) {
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
        <p className="text-[min(7vh,3.4vw)] font-bold whitespace-nowrap">
          「{title}」{SONG_SELECT.confirm}
        </p>
        <div className="flex gap-[4vw] text-[min(4.5vh,2.6vw)] font-bold">
          <button
            type="button"
            onClick={() => onInput("decide")}
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[1vh]"
            style={PRIMARY}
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
// back なら、前の画面に戻る楽器 (SONG_SELECT.cancel) も案内する。
export function Guide({ back = false }: { back?: boolean }) {
  const prev = partOf(SONG_SELECT.prev);
  const next = partOf(SONG_SELECT.next);
  const decide = partOf(SONG_SELECT.decide);
  const cancel = partOf(SONG_SELECT.cancel);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-[4vw] gap-y-[2vh] text-[min(4vh,2.4vw)] font-bold">
      <span className="flex items-center gap-[1vw]">
        <Character part={prev} />← ひだり
      </span>
      <span className="flex items-center gap-[1vw]">
        <Character part={decide} />
        <span style={{ color: ACCENT }}>けってい!</span>
      </span>
      <span className="flex items-center gap-[1vw]">
        みぎ →<Character part={next} />
      </span>
      {back && (
        <span className="flex items-center gap-[1vw]">
          <Character part={cancel} />
          もどる
        </span>
      )}
    </div>
  );
}

export function Character({ part }: { part: (typeof PARTS)[number] }) {
  return <img src={part.image} alt={part.name} className="h-[14vh] w-[14vh]" draggable={false} />;
}
