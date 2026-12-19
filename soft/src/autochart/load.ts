import type { Analysis } from "#/autochart/build";
import type { Audio } from "#/autochart/onset";
import type { WorkerMessage } from "#/autochart/worker";

// 曲のファイルから、ブラウザの中だけで譜面を作る。ブラウザ専用なので、画面から import() で読み込む。
// ファイルはサーバーに送らない。波形にするのは decodeAudioData、解析は Web Worker (worker.ts)。

export type AnalysisJob = {
  analysis: Promise<Analysis>;
  /** 途中でやめる。analysis は「とりやめました」のエラーで終わる。 */
  cancel: () => void;
};

/** 曲の名前は、ファイルの名前から拡張子を除いたもの。長すぎると札からはみ出すので切る。 */
const MAX_TITLE_LENGTH = 16;

/** onProgress には、0 から 1 までの進み具合を渡す。 */
export function analyzeFile(file: Blob, onProgress: (ratio: number) => void): AnalysisJob {
  let worker: Worker | undefined;
  let cancelled = false;
  let reject: (reason: Error) => void = () => {};

  const analysis = new Promise<Analysis>((resolve, rejectAnalysis) => {
    reject = rejectAnalysis;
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
        if (data.type === "error") rejectAnalysis(new Error(data.message));
        else resolve(data.analysis);
      });
      worker.addEventListener("error", (event) => {
        rejectAnalysis(new Error(event.message || "解析に失敗しました"));
        worker?.terminate();
      });
      worker.postMessage(
        audio,
        audio.channels.map((channel) => channel.buffer as ArrayBuffer),
      );
    })().catch((error: unknown) => {
      rejectAnalysis(error instanceof Error ? error : new Error(String(error)));
    });
  });

  return {
    analysis,
    cancel: () => {
      cancelled = true;
      worker?.terminate();
      reject(new Error("とりやめました"));
    },
  };
}

// 曲のファイルを波形にする。音は鳴らさないので、OfflineAudioContext で足りる。
async function decode(file: Blob): Promise<Audio> {
  const context = new OfflineAudioContext(1, 1, 44_100);
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  // Worker に渡すとき中身を移すので、AudioBuffer から写しておく。
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) =>
    buffer.getChannelData(index).slice(),
  );
  return { channels, sampleRate: buffer.sampleRate };
}

/**
 * "my song.mp3" → "my song"。
 * Mac の音楽 CD の曲は "01 曲名.aiff" のようにトラック番号が付くので、AIFF のときだけ先頭の番号を除く。
 */
export function titleOf(fileName: string): string {
  let title = fileName.replace(/\.[^.]+$/, "").trim();
  if (/\.aif[fc]?$/i.test(fileName)) title = title.replace(/^\d{1,2}[\s.\-_]+(?=\S)/, "");
  title ||= "じぶんの きょく";
  return title.length > MAX_TITLE_LENGTH ? `${title.slice(0, MAX_TITLE_LENGTH)}…` : title;
}
