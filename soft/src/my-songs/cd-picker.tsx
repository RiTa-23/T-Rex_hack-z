import { useEffect, useRef } from "react";
import { ScreenCover } from "#/components/screen-stage";
import { SONG_SELECT } from "#/config";
import { titleOf } from "#/autochart/title";
import { rowOf, selectedIndices, type PickState } from "#/my-songs/cd-pick";
import { estimateLengthMs, trackNumberOf, type Folder } from "#/my-songs/folder";
import { lengthLabel } from "#/song-select/song-select";
import { Character, INK, PAPER, partOf, SELECTED } from "#/song-select/ui";

// CD を選んだあとに出す「どの きょくを いれる?」。状態の動き方は cd-pick.ts。
// 楽器・キーボードの入力は画面 (/mine) が受けて nextPick に渡す。ここはマウスのクリックを onPress で返す。

export function CdPicker({
  folder,
  state,
  onPress,
  onClose,
}: {
  folder: Folder;
  state: PickState;
  /** 並びの cursor 番目を押した。 */
  onPress: (cursor: number) => void;
  onClose: () => void;
}) {
  const count = folder.files.length;
  const chosen = selectedIndices(state).length;
  const all = state.selected.every(Boolean);
  const rowRefs = useRef<(HTMLElement | null)[]>([]);

  // 選んでいるところが見えるように、曲の並びを送る。
  useEffect(() => {
    rowRefs.current[state.cursor]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state.cursor]);

  const rowStyle = (cursor: number) => ({
    borderColor: INK,
    backgroundColor: state.cursor === cursor ? SELECTED : PAPER,
  });
  const ref = (cursor: number) => (element: HTMLElement | null) => {
    rowRefs.current[cursor] = element;
  };

  return (
    <ScreenCover
      role="dialog"
      aria-modal="true"
      aria-label="どの きょくを いれる?"
      style={{ backgroundColor: `${INK}66` }}
    >
      <div
        className="flex max-h-[994px] w-[1000px] flex-col items-center gap-[22px] rounded-[58px] border-[6px] px-[58px] py-[32px]"
        style={{ borderColor: INK, backgroundColor: PAPER }}
      >
        <p className="text-[58px] font-bold">どの きょくを いれる?</p>
        <p className="max-w-full truncate text-[31px]">
          「{folder.name || "CD"}」の {count}きょく
        </p>

        <div className="flex w-full flex-col gap-[11px] text-[35px] font-bold">
          <button
            ref={ref(0)}
            type="button"
            onClick={() => onPress(0)}
            className="flex items-center gap-[29px] rounded-full border-[4px] px-[38px] py-[9px]"
            style={rowStyle(0)}
          >
            <Check on={all} />
            ぜんぶ
          </button>
          <ul className="flex max-h-[486px] flex-col gap-[11px] overflow-y-auto px-[10px] py-[5px]">
            {folder.files.map((file, index) => {
              const cursor = index + 1;
              const length = estimateLengthMs(file);
              return (
                <li key={file.name} ref={ref(cursor)}>
                  <button
                    type="button"
                    onClick={() => onPress(cursor)}
                    className="flex w-full items-center gap-[29px] rounded-[38px] border-[4px] px-[38px] py-[9px] text-left"
                    style={rowStyle(cursor)}
                  >
                    <Check on={state.selected[index]} />
                    <span className="w-[3ch] text-right tabular-nums">
                      {trackNumberOf(file.name) ?? index + 1}
                    </span>
                    <span className="flex-1 truncate">{titleOf(file.name)}</span>
                    {length !== undefined && (
                      <span className="font-normal whitespace-nowrap">{lengthLabel(length)}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex items-center gap-[58px] text-[45px] font-bold">
          <button
            ref={ref(count + 1)}
            type="button"
            onClick={() => onPress(count + 1)}
            disabled={chosen === 0}
            className="flex items-center gap-[19px] rounded-full border-[5px] px-[38px] py-[9px] disabled:opacity-40"
            style={{
              borderColor: INK,
              backgroundColor: rowOf(state.cursor, count) === "import" ? SELECTED : PAPER,
            }}
          >
            <Small part={SONG_SELECT.decide} />
            {chosen === count ? "ぜんぶ いれる" : `${chosen}きょく いれる`}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-[19px] rounded-full border-[5px] px-[38px] py-[9px]"
            style={{ borderColor: INK }}
          >
            <Small part={SONG_SELECT.cancel} />
            やめる
          </button>
        </div>
        <p className="flex items-center gap-[19px] text-[27px]">
          <Small part={SONG_SELECT.prev} />↑
          <Small part={SONG_SELECT.next} />↓ で えらんで、
          <Small part={SONG_SELECT.decide} />で きめてね
        </p>
      </div>
    </ScreenCover>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className="flex h-[1.2em] w-[1.2em] flex-none items-center justify-center rounded-[0.25em] border-[3px] leading-none"
      style={{ borderColor: INK, backgroundColor: on ? INK : "transparent", color: PAPER }}
    >
      {on ? "✓" : ""}
    </span>
  );
}

// 案内に出す、小さな楽器の絵。
function Small({ part }: { part: Parameters<typeof partOf>[0] }) {
  return (
    <span className="inline-block h-[65px] w-[65px] [&>img]:h-full [&>img]:w-full">
      <Character part={partOf(part)} />
    </span>
  );
}
