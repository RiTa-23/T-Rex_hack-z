// じぶんの曲の id。URL の ?song= にそのまま書けるよう、my- のあとに 16 進数を 8 けた続ける。

const PATTERN = /^my-[0-9a-f]{8}$/;

export function newMySongId(): string {
  return `my-${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

/** じぶんの曲の id か。用意してある曲の id とは形で見分ける。 */
export function isMySongId(id: unknown): id is string {
  return typeof id === "string" && PATTERN.test(id);
}
