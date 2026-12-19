import { useEffect, useRef, useState } from "react";
import { toSongSource } from "#/autochart/export";
import { ANALYSIS_VERSION, type Analysis } from "#/autochart/build";
import type { AnalysisJob } from "#/autochart/load";
import { clipTitle } from "#/autochart/title";
import { aiffToWav, isAiff } from "#/my-songs/aiff";
import type { TrackMeta } from "#/my-songs/disc-info";
import { newMySongId } from "#/my-songs/id";
import { createPrefetcher } from "#/my-songs/prefetch";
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
// 曲のファイルを読む (AIFF なら WAV にする) のは先読みする。いまの曲を解析しているあいだに、
// 次の曲を CD から読んでおく (prefetch.ts)。CD から読むのは遅いので、解析の時間がそこに隠れる。

/**
 * 順番待ちの 1 件。足すファイルか、解析のしくみが変わって解析し直す曲。
 * 足すファイルの meta は、CD から入れたときに調べている曲の名前やジャケット (disc-info.ts)。解析が終わってから待つ。
 */
export type Task =
  | { key: number; kind: "add"; file: File; meta?: Promise<TrackMeta | undefined> }
  | { key: number; kind: "reanalyze"; record: MySongRecord };

/** いま扱っている曲。phase は、ファイルを読んでいる (read) か、解析している (analyze) か。 */
export type Running = { title: string; phase: "read" | "analyze"; progress: number };

/** 解析できる形にする。Mac の音楽 CD の曲 (.aiff) は Safari でしか読めないので WAV にする。 */
async function prepare(
  task: Task,
  onProgress: (ratio: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (task.kind === "reanalyze") return task.record.file;
  if (!(await isAiff(task.file))) return task.file;
  return aiffToWav(task.file, onProgress, signal);
}

export function useMySongs() {
  /** 読み込み終わるまでは undefined。 */
  const [songs, setSongs] = useState<MySongRecord[] | undefined>(undefined);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [running, setRunning] = useState<Running | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const nextKey = useRef(0);
  const prefetcher = useRef<ReturnType<typeof createPrefetcher<number, Task>> | undefined>(
    undefined,
  );

  // 先読みのしくみ。画面を離れたら、読んでいる途中の曲も捨てる。
  // 解析の effect より前に置き、先に作られるようにする。
  useEffect(() => {
    const created = createPrefetcher<number, Task>(prepare);
    prefetcher.current = created;
    return () => {
      created.dispose();
      prefetcher.current = undefined;
    };
  }, []);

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

  // 先読みするのは、いまの曲と次の曲だけ。読んだ曲はメモリに載るので、それより先は読まない。
  const head = tasks[0];
  const second = tasks[1];
  useEffect(() => {
    const current = prefetcher.current;
    if (!current) return;
    const ahead = [head, second].filter((task): task is Task => task !== undefined);
    current.keep(ahead.map(({ key }) => key));
    for (const task of ahead) current.prepare(task.key, task);
  }, [head, second]);

  // 順番待ちの先頭を 1 件ずつ解析する。先頭が変わったときだけ動かす (後ろに足しても、いまの解析は止めない)。
  useEffect(() => {
    if (!head || !prefetcher.current) return;
    let active = true;
    let job: AnalysisJob | undefined;
    const prepared = prefetcher.current.prepare(head.key, head);
    const name = head.kind === "add" ? head.file.name : head.record.fileName;
    const finish = (message?: string) => {
      if (!active) return;
      if (message) setError(message);
      setRunning(undefined);
      setTasks((list) => list.filter(({ key }) => key !== head.key));
    };

    // 先読みで読み終えていれば、すぐに解析に進む。
    setRunning({ title: name, phase: "read", progress: prepared.progress() });
    const unsubscribe = prepared.subscribe((progress) => {
      if (active) setRunning({ title: name, phase: "read", progress });
    });
    // 解析は Web Worker と Web Audio を使うブラウザ専用のモジュールなので、SSR で読まれないようにここで読み込む。
    void import("#/autochart/load").then(async ({ analyzeFile, titleOf }) => {
      if (!active) return;
      let file: Blob;
      try {
        file = await prepared.blob;
      } catch {
        return finish(`「${titleOf(name)}」を よみこめませんでした`);
      } finally {
        unsubscribe();
      }
      if (!active) return;
      setRunning({ title: name, phase: "analyze", progress: 0 });
      job = analyzeFile(file, (progress) => {
        if (active) setRunning({ title: name, phase: "analyze", progress });
      });
      let analysis: Analysis;
      try {
        analysis = await job.analysis;
      } catch {
        return finish(`「${titleOf(name)}」を よみこめませんでした`);
      }
      // CD を調べ終わるのを待つ。たいていは解析のあいだに終わっている。失敗してもエラーにはしない。
      const meta = head.kind === "add" ? await head.meta?.catch(() => undefined) : undefined;
      if (!active) return;
      const record: MySongRecord =
        head.kind === "add"
          ? {
              id: newMySongId(),
              title: meta?.title ? clipTitle(meta.title) : titleOf(name),
              fileName: name,
              addedAt: Date.now(),
              file,
              analysis,
              version: ANALYSIS_VERSION,
              ...(meta && { artist: meta.artist, album: meta.album, cover: meta.cover }),
            }
          : { ...head.record, analysis, version: ANALYSIS_VERSION };
      if (createScore(toPreviewSong(record)).entries.length === 0) {
        return finish(`「${record.title}」は みじかすぎて、ふめんを つくれませんでした`);
      }
      try {
        // 解析し直しているあいだに消された曲は、保存し直さない。
        if (head.kind === "reanalyze" && !(await getMySong(record.id))) return finish();
        await putMySong(record).catch((reason: unknown) => {
          // ジャケットの画像のぶん保存場所が足りなかったときは、画像なしで曲だけ保存する。
          if (!(record.cover instanceof Blob)) throw reason;
          return putMySong({ ...record, cover: undefined });
        });
        await refresh();
        finish();
      } catch (reason) {
        finish(`「${record.title}」を ほぞんできませんでした (${String(reason)})`);
      }
    });
    // 画面を離れたら解析をやめる。順番待ちは残るので、もう一度動かすと先頭からやり直す。
    return () => {
      active = false;
      unsubscribe();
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
    /**
     * ファイルを順番待ちに足す。音のファイルでなければ、解析のときに「よみこめませんでした」になる。
     * metas は CD から入れるときの、各ファイルの曲の名前やジャケット (files と同じ順)。
     */
    add: (files: Iterable<File>, metas: (Promise<TrackMeta | undefined> | undefined)[] = []) => {
      const added = [...files].map((file, at) => ({
        key: nextKey.current++,
        kind: "add" as const,
        file,
        meta: metas[at],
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
