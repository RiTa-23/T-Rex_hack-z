import { CHEER } from "#/config";

export type Latency = {
  /** 測った往復の時間 (ミリ秒) を足す。 */
  add: (roundTripMs: number) => void;
  /** 片道にかかる時間の見積もり。まだ測っていなければ 0。 */
  oneWayMs: () => number;
};

// サーバーとの片道の時間を見積もる。往復の半分を片道とみなす。
// 直近の CHEER.sync.pingSamples 回のうち、いちばん短い往復を使う。
// 電波が揺れて遅れた回は長くなるだけなので、短いほうが本来の通信の時間に近い。
export function createLatency(): Latency {
  let samples: number[] = [];
  return {
    add: (roundTripMs) => {
      if (!(roundTripMs >= 0)) return;
      samples = [...samples, roundTripMs].slice(-CHEER.sync.pingSamples);
    },
    oneWayMs: () => (samples.length === 0 ? 0 : Math.min(...samples) / 2),
  };
}
