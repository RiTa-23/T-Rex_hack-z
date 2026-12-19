import { toSong, type Analysis } from "#/autochart/build";
import type { Audio } from "#/autochart/onset";
import type { WorkerMessage } from "#/autochart/worker";
import { createScore, type Song } from "#/score/chart";
import { CUSTOM_SONG_ID } from "#/score/custom-song";

// 選んだ曲のファイルから、ブラウザの中だけで譜面を作る。ブラウザ専用なので、画面から import() で読み込む。
// ファイルはサーバーに送らない。波形にするのは decodeAudioData、解析は Web Worker (worker.ts)。

export type ChartJob = {
  /** 作った曲。曲のファイルは blob: の URL で持つ。 */
  song: Promise<Song>;
  /** 途中でやめる。song は「とりやめました」のエラーで終わる。 */
  cancel: () => void;
};

/** 作った曲の作者の欄に書くことば。 */
const ARTIST = "じぶんで いれた きょく";
/** 曲の名前は、ファイルの名前から拡張子を除いたもの。長すぎると札からはみ出すので切る。 */
const MAX_TITLE_LENGTH = 16;

/** onProgress には、0 から 1 までの進み具合を渡す。 */
export function chartFromFile(file: File, onProgress: (ratio: number) => void): ChartJob {
  let worker: Worker | undefined;
  let cancelled = false;
  let reject: (reason: Error) => void = () => {};

  const song = new Promise<Song>((resolve, rejectSong) => {
    reject = rejectSong;
    void (async () => {
      const audio = await decode(file);
      if (cancelled) return;
      // new URL の中では #/ のエイリアスを使えないので、ここだけ相対パスで書く。
      worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      worker.addEventListener("message", ({ data }: MessageEvent<WorkerMessage>) => {
        if (data.type === "progress") {
          onProgress(data.ratio);
          return;
        }
        worker?.terminate();
        if (data.type === "error") {
          rejectSong(new Error(data.message));
          return;
        }
        try {
          resolve(finish(data.analysis, file));
        } catch (error) {
          rejectSong(error instanceof Error ? error : new Error(String(error)));
        }
      });
      worker.addEventListener("error", (event) => {
        rejectSong(new Error(event.message || "解析に失敗しました"));
        worker?.terminate();
      });
      worker.postMessage(
        audio,
        audio.channels.map((channel) => channel.buffer as ArrayBuffer),
      );
    })().catch((error: unknown) => {
      rejectSong(error instanceof Error ? error : new Error(String(error)));
    });
  });

  return {
    song,
    cancel: () => {
      cancelled = true;
      worker?.terminate();
      reject(new Error("とりやめました"));
    },
  };
}

// 曲のファイルを波形にする。音は鳴らさないので、OfflineAudioContext で足りる。
async function decode(file: File): Promise<Audio> {
  const context = new OfflineAudioContext(1, 1, 44_100);
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  // Worker に渡すとき中身を移すので、AudioBuffer から写しておく。
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) =>
    buffer.getChannelData(index).slice(),
  );
  return { channels, sampleRate: buffer.sampleRate };
}

function finish(analysis: Analysis, file: File): Song {
  const song = toSong(analysis, {
    id: CUSTOM_SONG_ID,
    title: titleOf(file.name),
    artist: ARTIST,
    music: URL.createObjectURL(file),
    gain: 1,
  });
  if (createScore(song).entries.length === 0) {
    URL.revokeObjectURL(song.music);
    throw new Error("きょくが みじかすぎて、ふめんを つくれませんでした");
  }
  return song;
}

/** "my song.mp3" → "my song"。 */
export function titleOf(fileName: string): string {
  const title = fileName.replace(/\.[^.]+$/, "").trim() || "じぶんの きょく";
  return title.length > MAX_TITLE_LENGTH ? `${title.slice(0, MAX_TITLE_LENGTH)}…` : title;
}
