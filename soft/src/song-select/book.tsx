import type { CSSProperties, ReactNode } from "react";
import { DEFAULT_COVER, SONG_COVERS, SONG_SELECT, type CoverMotif } from "#/config";
import { showsArtist, type Song } from "#/score/chart";
import { bpmLabel, lengthLabel, playLengthMs, speedLabel } from "#/song-select/song-select";
import { Character, partOf } from "#/song-select/ui";

// 曲を選ぶ画面 (/songs) の本棚。大きさは cqw で書くので、container-type を持つ親の幅に合わせて伸び縮みする。

/** 棚に立てる絵本。表紙は 1 色で、同じ色を濃くした絵を敷く。選んでいる本は大きく、はっきり見せる。 */
export function Book({
  song,
  selected,
  disabled,
  onClick,
}: {
  song: Song;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const cover = SONG_COVERS[song.id] ?? DEFAULT_COVER;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${BOOK_SHAPE} overflow-hidden rounded-[0.5cqw_0.9cqw_0.9cqw_0.5cqw] bg-(--cover) shadow-[0.5cqw_0_0_-0.05cqw_var(--color-white),0.5cqw_0_0_0.3cqw_var(--color-ink)]`}
      style={{ "--cover": cover.color, ...bookStyle(selected) } as CSSProperties}
    >
      {cover.motif && <Motif motif={cover.motif} />}
      <span className="absolute inset-x-[0.8cqw] top-[0.6cqw] flex h-[7.2cqw] flex-col items-center justify-center text-[2.2cqw] leading-[1.15] font-bold [overflow-wrap:anywhere] [word-break:keep-all]">
        {(cover.lines ?? [song.title]).map((line) => (
          <span key={line} className="line-clamp-3">
            {line}
          </span>
        ))}
      </span>
      <span className="absolute inset-x-0 bottom-[0.9cqw] text-[1.15cqw] leading-[1.4] whitespace-nowrap">
        {speedLabel(song)} ({bpmLabel(song)})
        <br />
        やく {lengthLabel(playLengthMs(song))}
        {showsArtist(song) && (
          <span className="block text-[0.95cqw] opacity-75">音楽：{song.artist}</span>
        )}
      </span>
    </button>
  );
}

const BOOK_SHAPE =
  "relative h-[24.2cqw] w-[17.4cqw] flex-none origin-bottom border-[0.38cqw] border-ink transition-[transform,opacity,margin] duration-200";

function bookStyle(selected: boolean): CSSProperties {
  return {
    transform: selected ? "scale(1.14)" : undefined,
    opacity: selected ? 1 : 0.8,
    margin: selected ? "0 1.2cqw" : undefined,
    zIndex: selected ? 1 : undefined,
  };
}

/** 棚に立てる、曲ではない札 (曲を足すところなど)。本と同じ大きさで、枠を点線にする。 */
export function BlankBook({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${BOOK_SHAPE} flex flex-col items-center justify-center gap-[1.2cqw] rounded-[0.9cqw] border-dashed bg-paper px-[0.8cqw] text-[1.15cqw] leading-[1.4]`}
      style={bookStyle(selected)}
    >
      {children}
    </button>
  );
}

const MOTIFS: Record<CoverMotif, ReactNode> = {
  star: (
    <path d="M85.200,92.300L101.800,113.500L128.600,116.500L113.300,138.700L118.700,165.200L92.900,157.500L69.400,170.800L68.700,143.900L48.800,125.700L74.200,116.700Z" />
  ),
  "shooting-star": (
    <>
      <path d="M114.800,96.800L119.400,110.300L133.500,112.500L123.900,123.100L127.800,136.800L114.800,131L103,138.900L104.500,124.800L93.300,116L107.200,113.100Z" />
      <path d="M36 176q22-26 44-34M56 186q18-18 34-24" fill="none" strokeWidth={7} />
    </>
  ),
  heart: (
    <>
      <path d="M90 186C52 156 44 140 44 124a23 23 0 0 1 46-5 23 23 0 0 1 46 5c0 16-8 32-46 62z" />
      <path d="M78 96c-4-14 8-18 8-32 12 10 18 20 16 32z" strokeWidth={6} />
    </>
  ),
  steps: [0, 1, 2, 3, 4].map((at) => (
    <rect
      key={at}
      x={26 + at * 27}
      y={168 - at * 19}
      width={20}
      height={22 + at * 19}
      rx={3}
      strokeWidth={5}
    />
  )),
};

function Motif({ motif }: { motif: CoverMotif }) {
  const tone = "color-mix(in srgb, var(--cover) 80%, var(--color-ink))";
  return (
    <svg
      viewBox="0 0 180 250"
      className="absolute inset-0 h-full w-full"
      fill={tone}
      stroke={tone}
      strokeWidth={10}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      {MOTIFS[motif]}
    </svg>
  );
}

/** 本をのせる棚板。 */
export function ShelfBoard() {
  return (
    <div className="h-[2.2cqw] w-[84cqw] rounded-[0.6cqw] border-[0.35cqw] border-ink bg-[#e9cf9f] shadow-[0_0.7cqw_0_var(--color-shade)]" />
  );
}

/** 画面のすみに小さく置く、叩き方の案内。move は cancel の楽器で移る先で、押しても移れるボタンにする。 */
export function SmallGuide({ move }: { move: { label: string; onClick: () => void } }) {
  const item = "flex items-center gap-[0.3cqw]";
  const image = "h-[3.2cqw] w-[3.2cqw]";
  return (
    <div className="flex gap-[1.6cqw] text-[1.25cqw] font-bold whitespace-nowrap opacity-85">
      <span className={item}>
        <Character part={partOf(SONG_SELECT.prev)} className={image} />← ひだり
      </span>
      <span className={item}>
        <Character part={partOf(SONG_SELECT.decide)} className={image} />
        けってい!
      </span>
      <span className={item}>
        <Character part={partOf(SONG_SELECT.next)} className={image} />
        みぎ →
      </span>
      <button
        type="button"
        onClick={move.onClick}
        className={`${item} cursor-pointer rounded-full border-[0.3cqw] border-ink bg-paper pr-[1.2cqw] pl-[0.6cqw]`}
      >
        <Character part={partOf(SONG_SELECT.cancel)} className={image} />
        {move.label}
      </button>
    </div>
  );
}
