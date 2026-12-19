import { useEffect, useState, type ReactNode } from "react";
import { COLORS, PARTS, SONG_SELECT, type PartId } from "#/config";
import { showsArtist, type Song } from "#/score/chart";
import {
  bpmLabel,
  lengthLabel,
  playLengthMs,
  speedLabel,
  type SelectInput,
} from "#/song-select/song-select";

// 曲を選ぶ画面で使う部品。札、「これで あそぶ?」、叩き方の案内など。

export const INK = cssColor(COLORS.ink);
export const PAPER = cssColor(COLORS.paper);
export const SELECTED = cssColor(SONG_SELECT.selectedColor);

export const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

// 札の文字の大きさ。札を 4 枚並べても 1 行に収まる大きさにしている。
// もっと並べる画面では、並べる側で --card-text に 1 より小さい倍率を入れて縮める。
export const CARD_TEXT = {
  title: "text-[length:calc(min(4.6vh,1.9vw)*var(--card-text,1))] leading-tight font-bold",
  body: "text-[length:calc(min(3vh,1.35vw)*var(--card-text,1))] leading-relaxed",
  note: "text-[length:calc(min(2.2vh,1.1vw)*var(--card-text,1))]",
} as const;

/** 曲の札。選んでいる札は大きく、色を付けて出す。dashed なら枠を点線にする (曲ではない札に使う)。 */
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
      className={`flex flex-1 flex-col items-center justify-center gap-[2vh] rounded-[3vw] border-[6px] px-[1.2vw] py-[4vh] transition-transform duration-200 ${dashed ? "border-dashed" : ""}`}
      style={{
        borderColor: INK,
        backgroundColor: selected ? SELECTED : PAPER,
        transform: selected ? "scale(1.06)" : "scale(0.94)",
        opacity: selected ? 1 : 0.7,
      }}
    >
      {children}
    </button>
  );
}

/**
 * 札に書く、曲の名前・はやさ (BPM も)・ながさ・作者。じぶんで入れた曲は作者を出さない
 * (CD から入れて、アーティスト名が分かったときは出す)。cover があれば、上にジャケットの画像を出す。
 */
export function SongCardBody({ song, cover }: { song: Song; cover?: Blob | string }) {
  return (
    <>
      {cover && <CoverImage cover={cover} className="w-[min(18vh,70%)]" />}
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

/** ジャケットの画像。保存した画像 (Blob) か、その URL。正方形で出す。 */
export function CoverImage({
  cover,
  className = "",
}: {
  cover: Blob | string;
  className?: string;
}) {
  const src = useObjectUrl(cover);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={`aspect-square flex-none rounded-[1vw] border-[4px] object-cover ${className}`}
      style={{ borderColor: INK }}
    />
  );
}

// Blob を <img> で出せる URL にする。出し終えたら URL を捨てる。文字列ならそのまま使う。
function useObjectUrl(source: Blob | string): string | undefined {
  const [url, setUrl] = useState(typeof source === "string" ? source : undefined);
  useEffect(() => {
    if (typeof source === "string") {
      setUrl(source);
      return;
    }
    const created = URL.createObjectURL(source);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [source]);
  return url;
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
        けってい!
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

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
