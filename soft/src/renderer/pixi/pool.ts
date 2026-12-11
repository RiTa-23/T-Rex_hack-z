// 毎フレーム作り直さないよう、一度作ったものを取っておいて使い回す。
// 返す関数は、count 個を見える状態で返し、残りは隠す。足りないぶんは create で作る。
// viewOf は、作ったものから画面に出ている部分を取り出す。
export function createPool<T>(create: () => T, viewOf: (item: T) => { visible: boolean }) {
  const pool: T[] = [];

  return (count: number) => {
    while (pool.length < count) {
      pool.push(create());
    }
    for (const [index, item] of pool.entries()) {
      viewOf(item).visible = index < count;
    }
    return pool.slice(0, count);
  };
}
