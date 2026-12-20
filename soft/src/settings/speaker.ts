import type { VolumeChannel } from "#/config";

type Tap = (channel: VolumeChannel, node: AudioNode) => void;

let tap: Tap | undefined;

/** 開発用のサウンドテスト (/sound-test) が、スピーカーに出る音を測るために入れる。 */
export function setSpeakerTap(next: Tap | undefined): void {
  tap = next;
}

/** node をスピーカーにつなぐ。 */
export function toSpeaker(channel: VolumeChannel, node: AudioNode): void {
  node.connect(node.context.destination);
  if (import.meta.env.DEV) tap?.(channel, node);
}
