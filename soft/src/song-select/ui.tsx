import { SwapFrames } from "#/components/swap-frames";
import { PARTS, SONG_SELECT, type PartId } from "#/config";
import type { SelectInput } from "#/song-select/song-select";

// 曲を選ぶ画面で使う部品。「これで あそぶ?」など。

export const partOf = (id: PartId) => PARTS.find((part) => part.id === id)!;

/** 選べる行やボタンの色。選んでいるものは色を塗らず、白い紙にしてこげ茶の影で浮かせる。 */
export function selectable(selected: boolean) {
  return selected ? "border-ink bg-white shadow-[0_6px_0_var(--color-ink)]" : "border-ink bg-paper";
}

/** 押してほしいボタンの色。朱色の地に、紙色の字。 */
export const PRIMARY = "border-ink bg-accent text-paper";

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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-ink/40">
      <div className="flex flex-col items-center gap-[4vh] rounded-[3vw] border-[6px] px-[5vw] py-[5vh] border-ink bg-paper">
        <p className="text-[min(7vh,3.4vw)] font-bold whitespace-nowrap">
          「{title}」{SONG_SELECT.confirm}
        </p>
        <div className="flex gap-[4vw] text-[min(4.5vh,2.6vw)] font-bold">
          <button
            type="button"
            onClick={() => onInput("decide")}
            className={`flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[1vh] ${PRIMARY}`}
          >
            <Character part={decide} />
            スタート!
          </button>
          <button
            type="button"
            onClick={() => onInput("cancel")}
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[1vh] border-ink"
          >
            <Character part={cancel} />
            もどる
          </button>
        </div>
      </div>
    </div>
  );
}

export function Character({
  part,
  className = "h-[14vh] w-[14vh]",
}: {
  part: (typeof PARTS)[number];
  className?: string;
}) {
  return <SwapFrames frames={part.frames} alt={part.name} className={className} />;
}
