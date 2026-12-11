import { HOP, type CharacterId } from "#/config";
import type { IReadonlyTimeline } from "#/timeline/timeline";

// そのパートのキャラが now の時点でどれだけ浮いているか。0 が地面、1 がてっぺん。
// 最後に叩かれてからの経過だけで決まる。跳ねている途中で叩かれたら、そこから跳ね直す。
export function hopHeight(
  hits: IReadonlyTimeline<CharacterId>,
  part: CharacterId,
  now: number,
): number {
  const lastHit = hits
    .between(now - HOP.duration, now)
    .filter((hit) => hit.value === part)
    .at(-1);
  if (!lastHit) return 0;

  const progress = (now - lastHit.time) / HOP.duration;
  return 4 * progress * (1 - progress);
}
