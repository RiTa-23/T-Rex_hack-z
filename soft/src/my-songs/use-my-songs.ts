import { useEffect, useRef, useState } from "react";
import { toSongSource } from "#/autochart/export";
import { ANALYSIS_VERSION, type Analysis } from "#/autochart/build";
import type { AnalysisJob } from "#/autochart/load";
import { aiffToWav, isAiff } from "#/my-songs/aiff";
import { newMySongId } from "#/my-songs/id";
import {
  deleteMySong,
  getMySong,
  isOutdated,
  listMySongs,
  putMySong,
  toPreviewSong,
  type MySongRecord,
} from "#/my-songs/store";
import { createScore } from "#/score/chart";

// じぶんの曲の画面 (/mine) で使う。保存してある曲の一覧と、曲を足したり解析し直したりする順番待ちを持つ。
// 解析は重いので 1 曲ずつ順に行う。

/** 順番待ちの 1 件。足すファイルか、解析のしくみが変わって解析し直す曲。 */
export type Task =
  | { key: number; kind: "add"; file: File }
  | { key: number; kind: "reanalyze"; record: MySongRecord };

export type Running = { title: string; progress: number };

export function useMySongs() {
  /** 読み込み終わるまでは undefined。 */
  const [songs, setSongs] = useState<MySongRecord[] | undefined>(undefined);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [running, setRunning] = useState<Running | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const nextKey = useRef(0);

  const refresh = async () => {
    const list = await listMySongs();
    setSongs(list);
    return list;
  };

  // 開いたら一覧を読み、解析のしくみが変わった曲は解析し直す。
  useEffect(() => {
    let active = true;
    refresh()
      .then((list) => {
        const outdated = list.filter(isOutdated);
        if (outdated.length === 0 || !active) return;
        setTasks((current) => [
          ...current,
          ...outdated.map((record) => ({
            key: nextKey.current++,
            kind: "reanalyze" as const,
            record,
          })),
        ]);
      })
      .catch((reason: unknown) => {
        setSongs([]);
        setError(`ほぞんした きょくを よみこめませんでした (${String(reason)})`);
      });
    return () => {
      active = false;
    };
  }, []);

  // 順番待ちの先頭を 1 件ずつ解析する。先頭が変わったときだけ動かす (後ろに足しても、いまの解析は止めない)。
  const head = tasks[0];
  useEffect(() => {
    if (!head) return;
    let active = true;
    let job: AnalysisJob | undefined;
    const original = head.kind === "add" ? head.file : head.record.file;
    const name = head.kind === "add" ? head.file.name : head.record.fileName;
    const finish = (message?: string) => {
      if (!active) return;
      if (message) setError(message);
      setRunning(undefined);
      setTasks((list) => list.filter(({ key }) => key !== head.key));
    };

    setRunning({ title: name, progress: 0 });
    // 解析は Web Worker と Web Audio を使うブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
    void import("#/autochart/load").then(async ({ analyzeFile, titleOf }) => {
      if (!active) return;
      // Mac の音楽 CD の曲 (.aiff) は、Safari でしか読めないので WAV にしてから解析・保存する。
      // CD から読むのは遅いので、読むのに進み具合の前半を、解析に後半を使う。
      let file = original;
      let from = 0;
      if (await isAiff(original)) {
        try {
          file = await aiffToWav(original, (ratio) => {
            if (active) setRunning({ title: name, progress: ratio / 2 });
          });
        } catch {
          return finish(`「${titleOf(name)}」を よみこめませんでした`);
        }
        if (!active) return;
        from = 0.5;
      }
      job = analyzeFile(file, (progress) => {
        if (active) setRunning({ title: name, progress: from + progress * (1 - from) });
      });
      let analysis: Analysis;
      try {
        analysis = await job.analysis;
      } catch {
        return finish(`「${titleOf(name)}」を よみこめませんでした`);
      }
      if (!active) return;
      const record: MySongRecord =
        head.kind === "add"
          ? {
              id: newMySongId(),
              title: titleOf(name),
              fileName: name,
              addedAt: Date.now(),
              file,
              analysis,
              version: ANALYSIS_VERSION,
            }
          : { ...head.record, analysis, version: ANALYSIS_VERSION };
      if (createScore(toPreviewSong(record)).entries.length === 0) {
        return finish(`「${record.title}」は みじかすぎて、ふめんを つくれませんでした`);
      }
      try {
        // 解析し直しているあいだに消された曲は、保存し直さない。
        if (head.kind === "reanalyze" && !(await getMySong(record.id))) return finish();
        await putMySong(record);
        await refresh();
        finish();
      } catch (reason) {
        finish(`「${record.title}」を ほぞんできませんでした (${String(reason)})`);
      }
    });
    // 画面を離れたら解析をやめる。順番待ちは残るので、もう一度動かすと先頭からやり直す。
    return () => {
      active = false;
      job?.cancel();
    };
  }, [head]);

  return {
    songs,
    tasks,
    running,
    error,
    clearError: () => setError(undefined),
    /** 画面のほうで起きた失敗 (CD に曲がなかったなど) を、同じ場所に出す。 */
    report: (message: string) => setError(message),
    /** ファイルを順番待ちに足す。音のファイルでなければ、解析のときに「よみこめませんでした」になる。 */
    add: (files: Iterable<File>) => {
      const added = [...files].map((file) => ({
        key: nextKey.current++,
        kind: "add" as const,
        file,
      }));
      if (added.length === 0) return;
      setError(undefined);
      setTasks((current) => [...current, ...added]);
    },
    remove: async (id: string) => {
      await deleteMySong(id);
      await refresh();
    },
    /** 作った譜面を、src/score/ の曲と同じ形の .ts でダウンロードする。 */
    download: (record: MySongRecord) => {
      const url = URL.createObjectURL(
        new Blob([toSongSource(toPreviewSong(record))], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${record.id}.ts`;
      link.click();
      URL.revokeObjectURL(url);
    },
  };
}
