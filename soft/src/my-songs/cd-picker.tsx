import { useEffect, useRef } from "react";
import { SONG_SELECT } from "#/config";
import { titleOf } from "#/autochart/title";
import { rowOf, selectedIndices, type PickState } from "#/my-songs/cd-pick";
import { trackMetaOf, type DiscInfo } from "#/my-songs/disc-info";
import { estimateLengthMs, trackNumberOf, type Folder } from "#/my-songs/folder";
import { lengthLabel } from "#/song-select/song-select";
import { Character, CoverImage, INK, PAPER, partOf, SELECTED } from "#/song-select/ui";

// CD を選んだあとに出す「どの きょくを いれる?」。状態の動き方は cd-pick.ts。
// 楽器・キーボードの入力は画面 (/mine) が受けて nextPick に渡す。ここはマウスのクリックを onPress で返す。
// info はその CD を MusicBrainz で調べた答え。見つかったら、アルバムの名前・ジャケット・曲の名前に差しかえる。

export function CdPicker({
  folder,
  info,
  state,
  onPress,
  onClose,
}: {
  folder: Folder;
  info?: DiscInfo;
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="どの きょくを いれる?"
      className="fixed inset-0 flex items-center justify-center"
      style={{ backgroundColor: `${INK}66` }}
    >
      <div
        className="flex max-h-[92vh] w-[min(70vw,1000px)] flex-col items-center gap-[2vh] rounded-[3vw] border-[6px] px-[3vw] py-[3vh]"
        style={{ borderColor: INK, backgroundColor: PAPER }}
      >
        <p className="text-[min(5.5vh,3vw)] font-bold">どの きょくを いれる?</p>
        <div className="flex max-w-full items-center gap-[1.5vw]">
          {info?.cover && <CoverImage cover={info.cover} className="h-[10vh]" />}
          <p className="min-w-0 truncate text-[min(3vh,1.6vw)]">
            「{info?.album || folder.name || "CD"}」の {count}きょく
            {info?.artist && (
              <>
                <br />
                {info.artist}
              </>
            )}
          </p>
        </div>

        <div className="flex w-full flex-col gap-[1vh] text-[min(3.4vh,1.8vw)] font-bold">
          <button
            ref={ref(0)}
            type="button"
            onClick={() => onPress(0)}
            className="flex items-center gap-[1.5vw] rounded-full border-[4px] px-[2vw] py-[0.8vh]"
            style={rowStyle(0)}
          >
            <Check on={all} />
            ぜんぶ
          </button>
          <ul className="flex max-h-[45vh] flex-col gap-[1vh] overflow-y-auto px-[0.5vw] py-[0.5vh]">
            {folder.files.map((file, index) => {
              const cursor = index + 1;
              const length = estimateLengthMs(file);
              return (
                <li key={file.name} ref={ref(cursor)}>
                  <button
                    type="button"
                    onClick={() => onPress(cursor)}
                    className="flex w-full items-center gap-[1.5vw] rounded-[2vw] border-[4px] px-[2vw] py-[0.8vh] text-left"
                    style={rowStyle(cursor)}
                  >
                    <Check on={state.selected[index]} />
                    <span className="w-[3ch] text-right tabular-nums">
                      {trackNumberOf(file.name) ?? index + 1}
                    </span>
                    <span className="flex-1 truncate">
                      {(info && trackMetaOf(info, folder, index)?.title) || titleOf(file.name)}
                    </span>
                    {length !== undefined && (
                      <span className="font-normal whitespace-nowrap">{lengthLabel(length)}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex items-center gap-[3vw] text-[min(4.2vh,2.4vw)] font-bold">
          <button
            ref={ref(count + 1)}
            type="button"
            onClick={() => onPress(count + 1)}
            disabled={chosen === 0}
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[0.8vh] disabled:opacity-40"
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
            className="flex items-center gap-[1vw] rounded-full border-[5px] px-[2vw] py-[0.8vh]"
            style={{ borderColor: INK }}
          >
            <Small part={SONG_SELECT.cancel} />
            やめる
          </button>
        </div>
        <p className="flex items-center gap-[1vw] text-[min(2.6vh,1.4vw)]">
          <Small part={SONG_SELECT.prev} />↑
          <Small part={SONG_SELECT.next} />↓ で えらんで、
          <Small part={SONG_SELECT.decide} />で きめてね
        </p>
      </div>
    </div>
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
    <span className="inline-block h-[6vh] w-[6vh] [&>img]:h-full [&>img]:w-full">
      <Character part={partOf(part)} />
    </span>
  );
}
