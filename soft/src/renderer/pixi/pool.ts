import type { Container } from "pixi.js";

/** プールで使い回せるもの。view が画面に出ている部分。 */
export interface IPoolItem {
  readonly view: Container;
}

// 毎フレーム作り直さないよう、一度作ったものを取っておいて使い回す。
// 返す関数は、count 個を見える状態で返し、残りは隠す。足りないぶんは create で作る。
export function createPool<T extends IPoolItem>(create: () => T) {
  const pool: T[] = [];

  return (count: number) => {
    while (pool.length < count) {
      pool.push(create());
    }
    for (const [index, item] of pool.entries()) {
      item.view.visible = index < count;
    }
    return pool.slice(0, count);
  };
}
