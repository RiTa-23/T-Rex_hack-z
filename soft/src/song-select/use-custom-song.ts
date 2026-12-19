import { useEffect, useRef, useState } from "react";
import { toSongSource } from "#/autochart/export";
import type { ChartJob } from "#/autochart/load";
import type { Song } from "#/score/chart";
import { getCustomSong, setCustomSong } from "#/score/custom-song";

// 曲を選ぶ画面の「じぶんの きょく」。ファイルを受け取り、譜面を作り終わるまでの様子を持つ。

export type CustomSongState =
  | { status: "empty" }
  | { status: "analyzing"; fileName: string; progress: number }
  | { status: "ready"; song: Song }
  | { status: "error"; message: string };

export function useCustomSong() {
  // 一度作っていれば、/play から戻ってきたときもそのまま遊べる。
  const [state, setState] = useState<CustomSongState>(() => {
    const song = getCustomSong();
    return song ? { status: "ready", song } : { status: "empty" };
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const jobRef = useRef<ChartJob | undefined>(undefined);
  // 新しいファイルを受け取るたびに増やす。前のファイルの結果が遅れて届いても、使わないため。
  const tokenRef = useRef(0);

  useEffect(
    () => () => {
      tokenRef.current++;
      jobRef.current?.cancel();
    },
    [],
  );

  const load = (file: File) => {
    const token = ++tokenRef.current;
    jobRef.current?.cancel();
    jobRef.current = undefined;
    setState({ status: "analyzing", fileName: file.name, progress: 0 });
    // 解析は Web Worker と Web Audio を使うブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
    void import("#/autochart/load").then(({ chartFromFile }) => {
      if (token !== tokenRef.current) return;
      const job = chartFromFile(file, (progress) => {
        if (token !== tokenRef.current) return;
        setState((current) =>
          current.status === "analyzing" ? { ...current, progress } : current,
        );
      });
      jobRef.current = job;
      job.song.then(
        (song) => {
          if (token !== tokenRef.current) return URL.revokeObjectURL(song.music);
          setCustomSong(song);
          setState({ status: "ready", song });
        },
        (error: Error) => {
          if (token !== tokenRef.current) return;
          setState({ status: "error", message: error.message });
        },
      );
    });
  };

  return {
    state,
    song: state.status === "ready" ? state.song : undefined,
    inputRef,
    /** ファイルを選ぶ画面を開く。ブラウザは、キーを押したりクリックしたりしたときにしか開かない。 */
    open: () => inputRef.current?.click(),
    load,
    /** 作った譜面を、src/score/ の曲と同じ形の .ts でダウンロードする。 */
    download: () => {
      if (state.status !== "ready") return;
      const url = URL.createObjectURL(
        new Blob([toSongSource(state.song)], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${state.song.id}.ts`;
      link.click();
      URL.revokeObjectURL(url);
    },
  };
}
