import { analyzeAudio, type Analysis } from "#/autochart/build";
import type { Audio } from "#/autochart/onset";

// 譜面を作る解析を、画面が固まらないよう Web Worker で動かす。load.ts から起こす。
// 受け取るのは波形 (Audio)。返すのは、進み具合 (progress) と、解析の結果 (done) かエラー (error)。

export type WorkerMessage =
  | { type: "progress"; ratio: number }
  | { type: "done"; analysis: Analysis }
  | { type: "error"; message: string };

/** 進み具合は、この割合より進んだときだけ知らせる。細かく送りすぎると、画面のほうが追いつかない。 */
const PROGRESS_STEP = 0.01;

self.addEventListener("message", (event: MessageEvent<Audio>) => {
  const post = (message: WorkerMessage) => self.postMessage(message);
  let sent = -Infinity;
  try {
    const analysis = analyzeAudio(event.data, (ratio) => {
      if (ratio - sent < PROGRESS_STEP) return;
      sent = ratio;
      post({ type: "progress", ratio });
    });
    post({ type: "done", analysis });
  } catch (error) {
    post({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
});
