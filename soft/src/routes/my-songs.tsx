import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { SettingsButton } from "#/components/settings-button";
import { HazeBackground } from "#/components/haze-background";
import { FONT_FAMILY } from "#/config";
import { playSe, soundOf } from "#/renderer/sound/se";
import { initialPick, nextPick, press, type PickResult, type PickState } from "#/my-songs/cd-pick";
import { CdPicker } from "#/my-songs/cd-picker";
import { folderOfDrop, folderOfInput, type Folder } from "#/my-songs/folder";
import { toPreviewSong, type MySongRecord } from "#/my-songs/store";
import type { PreviewTarget } from "#/song-select/preview";
import { useMySongs, type Running } from "#/my-songs/use-my-songs";
import { nextSelect, type SelectInput, type SelectState } from "#/song-select/song-select";
import { BlankBook, Book, ShelfBoard, SmallGuide } from "#/song-select/book";
import { Confirm, PRIMARY } from "#/song-select/ui";
import { useSelectKeys } from "#/song-select/use-select-keys";
import { previewOfSong, useSongPreview } from "#/song-select/use-song-preview";
import { readUltrasonic } from "#/ultrasonic/mode";

export const Route = createFileRoute("/my-songs")({
  component: MySongs,
  // ?room= と ?ultrasonic= と ?qr= は、そのまま /play と / に引き継ぐ。
  validateSearch: (search) => ({
    ...readRoom(search),
    ...readUltrasonic(search),
    ...readQr(search),
  }),
});

// じぶんの曲の画面。端末に保存した曲を、曲を選ぶ画面 (/songs) と同じ本棚に並べ、右の「きょくを ふやす」で曲を足す。
// いちばん右の「CD から いれる」で CD (曲の入ったフォルダ) を選ぶと、どの曲を入れるか聞く (CdPicker)。
// 楽器での選び方は曲を選ぶ画面 (/songs) と同じで、「もどる」の楽器か右下のボタンで /songs に戻る。
// 選んでいる曲は、棚の下のボタンで譜面を書き出したり消したりできる。
// 曲を消すのはマウスかキーボード (Delete) だけ。演奏中にうっかり消さないよう、楽器では消せない。
function MySongs() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const mine = useMySongs();
  const songs = mine.songs ?? [];
  const addIndex = songs.length;
  const cdIndex = addIndex + 1;
  const [select, setSelect] = useState<SelectState>({ index: 0, confirming: false });
  const [deleting, setDeleting] = useState<MySongRecord | undefined>(undefined);
  /** CD を選んで、どの曲を入れるか聞いているあいだ。 */
  const [picking, setPicking] = useState<{ folder: Folder; state: PickState } | undefined>(
    undefined,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  // 曲を消して数が減ったら、選んでいる札がはみ出さないようにする。
  const index = Math.min(select.index, cdIndex);

  // フォルダを選ぶ input にする。React の型に webkitdirectory がないので、ここで付ける。
  useEffect(() => {
    if (folderRef.current) folderRef.current.webkitdirectory = true;
  }, []);

  const openFolder = (folder: Folder) => {
    if (folder.files.length === 0) {
      mine.report(`「${folder.name || "えらんだ ところ"}」には きょくが ありませんでした`);
      return;
    }
    mine.clearError();
    setPicking({ folder, state: initialPick(folder.files.length) });
  };

  const closePick = () => {
    playSe("cancel");
    setPicking(undefined);
  };

  const applyPick = (result: PickResult) => {
    if (!picking) return;
    if (result.close) return closePick();
    if (result.import) {
      playSe("decide");
      mine.add(result.import.map((at) => picking.folder.files[at]));
      setPicking(undefined);
      return;
    }
    // 何も起きない入力では鳴らさない。
    const { cursor, selected } = picking.state;
    const changed =
      result.state.cursor !== cursor || result.state.selected.some((on, at) => on !== selected[at]);
    if (changed) playSe("select");
    setPicking({ ...picking, state: result.state });
  };

  const askDelete = (song: MySongRecord) => {
    playSe("decide");
    setDeleting(song);
  };
  const cancelDelete = () => {
    playSe("cancel");
    setDeleting(undefined);
  };

  const openSongs = () => {
    playSe("cancel");
    void navigate({ to: "/songs", search });
  };
  const apply = (input: SelectInput) => {
    if (picking) return applyPick(nextPick(picking.state, input));
    // 消すかどうかを聞いているあいだに楽器を叩いたら、消さずに閉じる。
    if (deleting) return cancelDelete();
    if (!select.confirming && input === "cancel") return openSongs();
    const next = nextSelect({ ...select, index }, input, cdIndex + 1);
    // 「きょくを ふやす」「CD から いれる」で決めたら、「これで あそぶ?」の代わりにファイルを選ぶ。
    if (next.state.confirming && !select.confirming && next.state.index >= addIndex) {
      playSe("decide");
      (next.state.index === addIndex ? inputRef : folderRef).current?.click();
      return;
    }
    const changed = next.state.index !== index || next.state.confirming !== select.confirming;
    if (changed || next.start !== undefined) playSe(soundOf(input));
    setSelect(next.state);
    if (next.start !== undefined) {
      void navigate({ to: "/play", search: { ...search, song: songs[next.start].id } });
    }
  };
  useSelectKeys(apply);

  // 選んでいる本が見えるように、本の列を横に送る。
  useEffect(() => {
    cardRefs.current[index]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [index, cdIndex]);

  // キーボードの Delete (または Backspace) で、選んでいる曲を消すか聞く。
  const selectedSong = index < addIndex ? songs[index] : undefined;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Delete" && event.code !== "Backspace") return;
      if (selectedSong && !select.confirming && !picking) askDelete(selectedSong);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSong, select.confirming, picking]);

  // 選んでいる曲の聞きどころを流す。CD から選んでいるあいだは、そちらの邪魔をしないよう止める。
  const previewSong = picking ? undefined : selectedSong;
  useSongPreview(useMemo(() => previewSong && previewOfMySong(previewSong), [previewSong]));

  const message =
    mine.error ??
    (mine.songs === undefined
      ? "よみこみちゅう…"
      : mine.songs.length === 0 && mine.tasks.length === 0
        ? "「きょくを ふやす」か「CD から いれる」から、すきな きょくを いれてね"
        : "");

  return (
    <div
      className="flex min-h-dvh items-center justify-center overflow-hidden select-none text-ink"
      style={{ fontFamily: FONT_FAMILY }}
      // 曲のファイルは、画面のどこにドラッグしても受け取る。まとめて入れてもよい。
      // CD (フォルダ) をドラッグしたら、「CD から いれる」と同じく、どの曲を入れるか聞く。
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const folder = folderOfDrop(event.dataTransfer);
        if (folder) {
          folder.then(openFolder, (reason: unknown) =>
            mine.report(`CD を よみこめませんでした (${String(reason)})`),
          );
          return;
        }
        mine.add(event.dataTransfer.files);
      }}
    >
      <HazeBackground />
      <SettingsButton />

      {/* 16:9 の台。中のものは cqw で大きさを決める。 */}
      <div className="relative flex aspect-video w-[min(100vw,177.78dvh)] flex-col items-center [container-type:inline-size]">
        <h1 className="mt-[3.4cqw] text-[4.6cqw] leading-none font-bold">じぶんの きょく</h1>
        <p className="mt-[1.2cqw] min-h-[1.5em] text-center text-[1.6cqw] leading-[1.5] font-bold">
          {message}
        </p>
        {/* 本が棚に収まらないときは横に送る。上の余白は、選んで大きくなった本が切れないようにするため。 */}
        <ul className="mt-auto flex max-w-[84cqw] items-end justify-center-safe gap-[2.6cqw] overflow-x-auto px-[3cqw] pt-[4cqw] [scrollbar-width:none]">
          {songs.map((record, at) => (
            <li
              key={record.id}
              ref={(element) => {
                cardRefs.current[at] = element;
              }}
              className="flex"
            >
              <Book
                song={toPreviewSong(record)}
                selected={at === index}
                disabled={select.confirming}
                // クリックした曲に決めて、「これで あそぶ?」を聞く。
                onClick={() => {
                  playSe("decide");
                  setSelect({ index: at, confirming: true });
                }}
              />
            </li>
          ))}
          {mine.songs !== undefined && (
            <li
              ref={(element) => {
                cardRefs.current[addIndex] = element;
              }}
              className="flex"
            >
              <BlankBook
                selected={index === addIndex}
                disabled={select.confirming}
                onClick={() => {
                  playSe("decide");
                  setSelect({ index: addIndex, confirming: false });
                  inputRef.current?.click();
                }}
              >
                <AddBookBody running={mine.running} waiting={Math.max(0, mine.tasks.length - 1)} />
              </BlankBook>
            </li>
          )}
          {mine.songs !== undefined && (
            <li
              ref={(element) => {
                cardRefs.current[cdIndex] = element;
              }}
              className="flex"
            >
              <BlankBook
                selected={index === cdIndex}
                disabled={select.confirming}
                onClick={() => {
                  playSe("decide");
                  setSelect({ index: cdIndex, confirming: false });
                  folderRef.current?.click();
                }}
              >
                <CdBookBody />
              </BlankBook>
            </li>
          )}
        </ul>
        <ShelfBoard />
        <div className="flex h-[8.4cqw] items-start gap-[1cqw] pt-[1.3cqw] text-[1.15cqw] font-bold">
          {selectedSong && (
            <>
              <SmallButton
                onClick={() => {
                  playSe("decide");
                  mine.download(selectedSong);
                }}
              >
                ふめんを かきだす
              </SmallButton>
              <SmallButton onClick={() => askDelete(selectedSong)}>けす</SmallButton>
            </>
          )}
        </div>
        <div className="absolute right-[2cqw] bottom-[1.4cqw]">
          <SmallGuide move={{ label: "もどる", onClick: openSongs }} />
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        // Chrome は .aiff を audio/* に入れないことがあるので、拡張子でも挙げる (Mac の音楽 CD の曲)。
        accept="audio/*,.aif,.aiff,.aifc"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files) mine.add(event.target.files);
          // 同じファイルをもう一度選んでも onChange が来るように、空にしておく。
          event.target.value = "";
        }}
      />
      <input
        ref={folderRef}
        type="file"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) openFolder(folderOfInput(event.target.files));
          event.target.value = "";
        }}
      />

      {select.confirming && selectedSong && (
        <Confirm title={selectedSong.title} onInput={(input) => apply(input)} />
      )}
      {picking && (
        <CdPicker
          folder={picking.folder}
          state={picking.state}
          onPress={(cursor) => applyPick(press(picking.state, cursor))}
          onClose={closePick}
        />
      )}
      {deleting && (
        <DeleteConfirm
          title={deleting.title}
          onDelete={() => {
            playSe("decide");
            const id = deleting.id;
            setDeleting(undefined);
            void mine.remove(id);
          }}
          onCancel={cancelDelete}
        />
      )}
    </div>
  );
}

// 「きょくを ふやす」の札。解析中は、いま調べている曲の進み具合と、待っている曲の数を出す。
function AddBookBody({ running, waiting }: { running: Running | undefined; waiting: number }) {
  return (
    <>
      <span className={BLANK_TITLE}>
        ＋ きょくを
        <br />
        ふやす
      </span>
      {running ? (
        <>
          <span>
            {running.phase === "read" ? "よみこみちゅう…" : "しらべちゅう…"}{" "}
            {Math.floor(running.progress * 100)}%
            {waiting > 0 && (
              <>
                <br />
                あと {waiting} きょく
              </>
            )}
          </span>
          <span className="h-[1cqw] w-4/5 overflow-hidden rounded-full border-[0.2cqw] border-ink">
            <span
              className="block h-full bg-ink"
              style={{ width: `${Math.floor(running.progress * 100)}%` }}
            />
          </span>
        </>
      ) : (
        <span>
          きょくの ファイルを
          <br />
          えらぶか ドラッグしてね
        </span>
      )}
      {/* 曲の権利のため、持ち込んだ曲はどこにも送らない。それを伝える。 */}
      <span className={BLANK_NOTE}>
        この たんまつの
        <br />
        なかだけに のこすよ
      </span>
    </>
  );
}

// 「CD から いれる」の札。Mac に入れた音楽 CD は、Finder でフォルダのように選べる。
function CdBookBody() {
  return (
    <>
      <span className={BLANK_TITLE}>
        💿 CD から
        <br />
        いれる
      </span>
      <span>
        CD を えらんで
        <br />
        いれる きょくを きめてね
      </span>
      <span className={BLANK_NOTE}>Mac に いれた おんがく CD</span>
    </>
  );
}

const BLANK_TITLE = "text-[2.2cqw] leading-[1.15] font-bold";
const BLANK_NOTE = "text-[0.95cqw] opacity-75";

// 棚の下に置く小さなボタン。マウスで押すためのもの。
function SmallButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border-[0.3cqw] border-ink bg-paper px-[1.2cqw] py-[0.3cqw] whitespace-nowrap"
    >
      {children}
    </button>
  );
}

// 曲を消すか聞く。マウスで押すボタンだけで答える (楽器を叩くと、消さずに閉じる)。
function DeleteConfirm({
  title,
  onDelete,
  onCancel,
}: {
  title: string;
  onDelete: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`「${title}」を けす?`}
      className="fixed inset-0 z-30 flex items-center justify-center bg-ink/40"
    >
      <div className="flex flex-col items-center gap-[4vh] rounded-[3vw] border-[6px] px-[5vw] py-[5vh] border-ink bg-paper">
        <p className="text-[min(6vh,3.4vw)] font-bold whitespace-nowrap">「{title}」を けす?</p>
        <div className="flex gap-[4vw] text-[min(4.5vh,2.6vw)] font-bold">
          <button
            type="button"
            onClick={onDelete}
            className={`rounded-full border-[5px] px-[3vw] py-[1.5vh] ${PRIMARY}`}
          >
            けす
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border-[5px] px-[3vw] py-[1.5vh] border-ink"
          >
            やめる
          </button>
        </div>
      </div>
    </div>
  );
}

/** じぶんの曲を流すとき。曲のファイルは、保存してあるものを読む。 */
function previewOfMySong(record: MySongRecord): PreviewTarget {
  return { ...previewOfSong(toPreviewSong(record)), load: () => record.file.arrayBuffer() };
}
