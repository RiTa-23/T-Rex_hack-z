import { HOP } from "#/config";

// 叩かれてから elapsed ミリ秒たったキャラが、どれだけ浮いているか。0 が地面、1 がてっぺん。
export function hopHeight(elapsed: number): number {
  const progress = elapsed / HOP.duration;
  return progress >= 0 && progress < 1 ? 4 * progress * (1 - progress) : 0;
}
