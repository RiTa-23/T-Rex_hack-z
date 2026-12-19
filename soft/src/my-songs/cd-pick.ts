import type { SelectInput } from "#/song-select/song-select";

// CD を選んだあとに出す「どの きょくを いれる?」の状態。楽器でもキーボードでもマウスでも操作できる。
// 並びは、いちばん上が「ぜんぶ」、その下に曲、いちばん下が「いれる」のボタン。
// ←→ の楽器で並びを上下に動き、決める楽器で、選んでいるところを押す。もどる楽器で閉じる。
// はじめは全曲を選び、「いれる」にいるので、決める楽器を 1 回叩けば CD をまるごと取り込める。

/** cursor は並びの何番目にいるか (0 が「ぜんぶ」、1〜曲の数が曲、その次が「いれる」)。 */
export type PickState = { cursor: number; selected: boolean[] };

/** 起きたこと。import は取り込む曲の番号 (0 から)、close は閉じる。 */
export type PickResult = { state: PickState; import?: number[]; close?: boolean };

export function initialPick(count: number): PickState {
  return { cursor: count + 1, selected: Array.from({ length: count }, () => true) };
}

/** 並びの何番目が何か。 */
export function rowOf(cursor: number, count: number): "all" | "import" | number {
  if (cursor === 0) return "all";
  if (cursor === count + 1) return "import";
  return cursor - 1;
}

export function selectedIndices({ selected }: PickState): number[] {
  return selected.flatMap((on, index) => (on ? [index] : []));
}

/** cursor の場所を押す。クリックでも楽器でも同じ。 */
export function press(state: PickState, cursor: number): PickResult {
  const count = state.selected.length;
  const row = rowOf(cursor, count);
  const moved = { ...state, cursor };
  if (row === "all") {
    const all = state.selected.every(Boolean);
    return { state: { ...moved, selected: state.selected.map(() => !all) } };
  }
  if (row === "import") {
    const indices = selectedIndices(state);
    return indices.length === 0 ? { state: moved } : { state: moved, import: indices };
  }
  return {
    state: { ...moved, selected: state.selected.map((on, index) => (index === row ? !on : on)) },
  };
}

export function nextPick(state: PickState, input: SelectInput): PickResult {
  const rows = state.selected.length + 2;
  if (input === "cancel") return { state, close: true };
  if (input === "prev") return { state: { ...state, cursor: (state.cursor - 1 + rows) % rows } };
  if (input === "next") return { state: { ...state, cursor: (state.cursor + 1) % rows } };
  return press(state, state.cursor);
}
