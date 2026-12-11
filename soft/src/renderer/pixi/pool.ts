import type { Container } from "pixi.js";

// 毎フレーム作り直さないよう、一度作ったものを取っておいて使い回す。
// 返す関数は、count 個を見える状態で返し、残りは隠す。足りないぶんは create で作る。
//
// 入れるものにメソッドを持たせたいときは、Container を継いだ class にする (Note や Effect)。
// { view, apply } のような組を入れられるようにすると型パズルになりそうだったので、おとなしく class 拡張にした。
export function createPool<T extends Container>(create: () => T) {
  const pool: T[] = [];

  return (count: number) => {
    while (pool.length < count) {
      pool.push(create());
    }
    for (const [index, item] of pool.entries()) {
      item.visible = index < count;
    }
    return pool.slice(0, count);
  };
}
