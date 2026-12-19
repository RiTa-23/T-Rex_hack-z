import { useEffect, useRef } from "react";
import { SONG_PREVIEW } from "#/config";
import type { Song } from "#/score/chart";
import type { Preview, PreviewTarget } from "#/song-select/preview";

// 曲を選ぶ画面で、選んでいる曲の聞きどころを流す。曲ではない札 (「じぶんの きょく」など) では undefined を渡して止める。
// 札を動かすとすぐに前の曲を消し、少し止まってから次の曲を流す。画面を離れたら止める。

export function useSongPreview(target: PreviewTarget | undefined): void {
  const previewRef = useRef<Preview | undefined>(undefined);
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    let disposed = false;
    // Web Audio はブラウザ専用なので、SSR で読まれないようにここで読み込む。
    void import("#/song-select/preview").then(({ createPreview }) => {
      if (disposed) return;
      previewRef.current = createPreview();
      previewRef.current.play(targetRef.current);
    });
    return () => {
      disposed = true;
      previewRef.current?.destroy();
      previewRef.current = undefined;
    };
  }, []);

  const id = target?.id;
  useEffect(() => {
    // 前の曲は、待たずに消す。
    previewRef.current?.play(undefined);
    if (id === undefined) return;
    const timer = setTimeout(
      () => previewRef.current?.play(targetRef.current),
      SONG_PREVIEW.delayMs,
    );
    return () => clearTimeout(timer);
  }, [id]);
}

/** 用意してある曲を流すとき。曲のファイルは URL から読む。 */
export function previewOfSong(song: Song): PreviewTarget {
  return {
    id: song.id,
    load: async () => {
      const response = await fetch(song.music);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    },
    gain: song.gain,
    bpm: song.bpm,
    firstBarMs: song.firstBarMs,
  };
}
