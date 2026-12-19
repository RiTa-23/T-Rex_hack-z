import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { FullscreenButton } from "#/components/fullscreen-button";
import { FONT_FAMILY } from "#/config";
import { initialPick, nextPick, press, type PickResult, type PickState } from "#/my-songs/cd-pick";
import { CdPicker } from "#/my-songs/cd-picker";
import { lookupDisc, trackMetaOf, type DiscInfo } from "#/my-songs/disc-info";
import { folderOfDrop, folderOfInput, type Folder } from "#/my-songs/folder";
import { toPreviewSong, type MySongRecord } from "#/my-songs/store";
import type { PreviewTarget } from "#/song-select/preview";
import { useMySongs, type Running } from "#/my-songs/use-my-songs";
import { nextSelect, type SelectInput, type SelectState } from "#/song-select/song-select";
import {
  Card,
  CARD_TEXT,
  Confirm,
  Guide,
  INK,
  PAPER,
  ProgressBar,
  SELECTED,
  SmallButton,
  SongCardBody,
} from "#/song-select/ui";
import { useSelectKeys } from "#/song-select/use-select-keys";
import { previewOfSong, useSongPreview } from "#/song-select/use-song-preview";
import { readUltrasonic } from "#/ultrasonic/mode";

export const Route = createFileRoute("/mine")({
  component: MySongs,
  // ?room= と ?ultrasonic= と ?qr= は、そのまま /play と / に引き継ぐ。
  validateSearch: (search) => ({
    ...readRoom(search),
    ...readUltrasonic(search),
    ...readQr(search),
  }),
});

// じぶんの曲の画面。端末に保存した曲を並べ、右の「きょくを ふやす」で曲を足す。
// いちばん右の「CD から いれる」で CD (曲の入ったフォルダ) を選ぶと、どの曲を入れるか聞く (CdPicker)。
// 楽器での選び方は曲を選ぶ画面 (/) と同じで、「もどる」の楽器で / に戻る。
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
  /**
   * CD を選んで、どの曲を入れるか聞いているあいだ。
   * disc はその CD を MusicBrainz で調べた答え (待つもの)、info は調べ終わった答え (出すもの)。
   */
  const [picking, setPicking] = useState<
    | { folder: Folder; state: PickState; disc: Promise<DiscInfo | undefined>; info?: DiscInfo }
    | undefined
  >(undefined);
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
    // どの曲を入れるか選んでいるあいだに、CD のアルバムの名前やジャケットを調べておく。
    const disc = lookupDisc(folder);
    setPicking({ folder, state: initialPick(folder.files.length), disc });
    void disc.then((info) => {
      if (info) setPicking((current) => (current?.disc === disc ? { ...current, info } : current));
    });
  };

  const applyPick = (result: PickResult) => {
    if (!picking) return;
    if (result.close) return setPicking(undefined);
    if (result.import) {
      const { folder, disc } = picking;
      mine.add(
        result.import.map((at) => folder.files[at]),
        result.import.map((at) => disc.then((info) => info && trackMetaOf(info, folder, at))),
      );
      setPicking(undefined);
      return;
    }
    // 調べ終わった CD の情報 (info) が、まだ描き直す前に届いていても消さないよう、いまの状態に足す。
    setPicking((current) => current && { ...current, state: result.state });
  };

  const apply = (input: SelectInput) => {
    if (picking) return applyPick(nextPick(picking.state, input));
    // 消すかどうかを聞いているあいだに楽器を叩いたら、消さずに閉じる。
    if (deleting) {
      setDeleting(undefined);
      return;
    }
    if (!select.confirming && input === "cancel") {
      void navigate({ to: "/", search });
      return;
    }
    const next = nextSelect({ ...select, index }, input, cdIndex + 1);
    // 「きょくを ふやす」「CD から いれる」で決めたら、「これで あそぶ?」の代わりにファイルを選ぶ。
    if (next.state.confirming && !select.confirming && next.state.index >= addIndex) {
      (next.state.index === addIndex ? inputRef : folderRef).current?.click();
      return;
    }
    setSelect(next.state);
    if (next.start !== undefined) {
      void navigate({ to: "/play", search: { ...search, song: songs[next.start].id } });
    }
  };
  useSelectKeys(apply);

  // 選んでいる札が見えるように、札の列を横に送る。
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
      if (selectedSong && !select.confirming && !picking) setDeleting(selectedSong);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSong, select.confirming, picking]);

  // 選んでいる曲の聞きどころを流す。CD から選んでいるあいだは、そちらの邪魔をしないよう止める。
  const previewSong = picking ? undefined : selectedSong;
  useSongPreview(useMemo(() => previewSong && previewOfMySong(previewSong), [previewSong]));

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-[3vh] overflow-hidden px-[4vw] py-[4vh] select-none"
      style={{ backgroundColor: PAPER, color: INK, fontFamily: FONT_FAMILY }}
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
      <FullscreenButton />
      <h1 className="text-[min(9vh,7vw)] font-bold">じぶんの きょく</h1>
      <p className={`${CARD_TEXT.body} min-h-[1.6em] text-center font-bold`}>
        {mine.error ??
          (mine.songs?.length === 0 && mine.tasks.length === 0
            ? "「きょくを ふやす」か「CD から いれる」から、すきな きょくを いれてね"
            : "")}
      </p>

      <ul className="flex w-full max-w-[1600px] items-stretch justify-center-safe gap-[2vw] overflow-x-auto px-[2vw] py-[3vh] [scrollbar-width:none]">
        {mine.songs === undefined && (
          <li className={`${CARD_TEXT.body} w-full text-center`}>よみこみちゅう…</li>
        )}
        {songs.map((record, at) => (
          <li
            key={record.id}
            ref={(element) => {
              cardRefs.current[at] = element;
            }}
            className="flex w-[22vw] flex-none flex-col gap-[1.5vh]"
          >
            <Card
              selected={at === index}
              disabled={select.confirming}
              // クリックした曲に決めて、「これで あそぶ?」を聞く。
              onClick={() => setSelect({ index: at, confirming: true })}
            >
              <SongCardBody song={toPreviewSong(record)} cover={record.cover} />
            </Card>
            <div className={`flex justify-center gap-[1vw] font-bold ${CARD_TEXT.note}`}>
              <SmallButton onClick={() => mine.download(record)}>ふめんを かきだす</SmallButton>
              <SmallButton onClick={() => setDeleting(record)}>けす</SmallButton>
            </div>
          </li>
        ))}
        {mine.songs !== undefined && (
          <li
            ref={(element) => {
              cardRefs.current[addIndex] = element;
            }}
            className="flex w-[22vw] flex-none flex-col"
          >
            <Card
              selected={index === addIndex}
              disabled={select.confirming}
              dashed
              onClick={() => {
                setSelect({ index: addIndex, confirming: false });
                inputRef.current?.click();
              }}
            >
              <AddCardBody running={mine.running} waiting={Math.max(0, mine.tasks.length - 1)} />
            </Card>
          </li>
        )}
        {mine.songs !== undefined && (
          <li
            ref={(element) => {
              cardRefs.current[cdIndex] = element;
            }}
            className="flex w-[22vw] flex-none flex-col"
          >
            <Card
              selected={index === cdIndex}
              disabled={select.confirming}
              dashed
              onClick={() => {
                setSelect({ index: cdIndex, confirming: false });
                folderRef.current?.click();
              }}
            >
              <CdCardBody />
            </Card>
          </li>
        )}
      </ul>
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

      <Guide back />
      {select.confirming && selectedSong && (
        <Confirm title={selectedSong.title} onInput={(input) => apply(input)} />
      )}
      {picking && (
        <CdPicker
          folder={picking.folder}
          info={picking.info}
          state={picking.state}
          onPress={(cursor) => applyPick(press(picking.state, cursor))}
          onClose={() => setPicking(undefined)}
        />
      )}
      {deleting && (
        <DeleteConfirm
          title={deleting.title}
          onDelete={() => {
            const id = deleting.id;
            setDeleting(undefined);
            void mine.remove(id);
          }}
          onCancel={() => setDeleting(undefined)}
        />
      )}
    </div>
  );
}

// 「きょくを ふやす」の札。解析中は、いま調べている曲の進み具合と、待っている曲の数を出す。
function AddCardBody({ running, waiting }: { running: Running | undefined; waiting: number }) {
  const text = `${CARD_TEXT.body} text-center`;
  return (
    <>
      <span className={`${CARD_TEXT.title} whitespace-nowrap`}>＋ きょくを ふやす</span>
      {running ? (
        <>
          <span className={text}>
            {running.phase === "read" ? "よみこみちゅう…" : "しらべちゅう…"}{" "}
            {Math.floor(running.progress * 100)}%
            {waiting > 0 && (
              <>
                <br />
                あと {waiting} きょく
              </>
            )}
          </span>
          <ProgressBar ratio={running.progress} />
        </>
      ) : (
        <span className={text}>
          きょくの ファイルを
          <br />
          えらぶか ドラッグしてね
        </span>
      )}
      {/* 曲の権利のため、持ち込んだ曲はどこにも送らない。それを伝える。 */}
      <span className="text-[min(2vh,1vw)]">この たんまつの なかだけに のこすよ</span>
    </>
  );
}

// 「CD から いれる」の札。Mac に入れた音楽 CD は、Finder でフォルダのように選べる。
function CdCardBody() {
  return (
    <>
      <span className={`${CARD_TEXT.title} whitespace-nowrap`}>💿 CD から いれる</span>
      <span className={`${CARD_TEXT.body} text-center`}>
        CD を えらんで
        <br />
        いれる きょくを きめてね
      </span>
      <span className="text-[min(2vh,1vw)]">Mac に いれた おんがく CD</span>
    </>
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
      className="fixed inset-0 flex items-center justify-center"
      style={{ backgroundColor: `${INK}66` }}
    >
      <div
        className="flex flex-col items-center gap-[4vh] rounded-[3vw] border-[6px] px-[5vw] py-[5vh]"
        style={{ borderColor: INK, backgroundColor: PAPER }}
      >
        <p className="text-[min(6vh,3.4vw)] font-bold whitespace-nowrap">「{title}」を けす?</p>
        <div className="flex gap-[4vw] text-[min(4.5vh,2.6vw)] font-bold">
          <button
            type="button"
            onClick={onDelete}
            className="rounded-full border-[5px] px-[3vw] py-[1.5vh]"
            style={{ borderColor: INK, backgroundColor: SELECTED }}
          >
            けす
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border-[5px] px-[3vw] py-[1.5vh]"
            style={{ borderColor: INK }}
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
