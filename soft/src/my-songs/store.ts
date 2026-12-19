import { ANALYSIS_VERSION, toSong, type Analysis } from "#/autochart/build";
import type { Song } from "#/score/chart";

// じぶんの曲を、端末のブラウザ (IndexedDB) に保存する。曲のファイルごと残すので、読み込み直しても消えない。
// どこにも送らない。ブラウザの閲覧データを消すと、いっしょに消える。

export type MySongRecord = {
  /** newMySongId で作る。URL の ?song= に書く。 */
  id: string;
  title: string;
  fileName: string;
  /** 追加した時刻 (Date.now())。一覧はこの順に並べる。 */
  addedAt: number;
  /** 曲のファイルそのもの。 */
  file: Blob;
  analysis: Analysis;
  /** analysis を作ったときの解析のしくみの版 (ANALYSIS_VERSION)。 */
  version: number;
  /** CD から入れて、MusicBrainz で見つかったときだけある (my-songs/disc-info.ts)。 */
  artist?: string;
  album?: string;
  /** ジャケットの画像。取れなかったときは、その URL。 */
  cover?: Blob | string;
};

/** じぶんの曲の作者の欄に書くことば。 */
export const MY_SONG_ARTIST = "じぶんで いれた きょく";

const DB_NAME = "t-rex-hack-z";
const DB_VERSION = 1;
const STORE = "my-songs";

/** 保存してある曲を、追加した順に。 */
export async function listMySongs(): Promise<MySongRecord[]> {
  const records = await request<MySongRecord[]>("readonly", (store) => store.getAll());
  return records.sort((a, b) => a.addedAt - b.addedAt);
}

export async function getMySong(id: string): Promise<MySongRecord | undefined> {
  return request<MySongRecord | undefined>("readonly", (store) => store.get(id));
}

/** 保存する。同じ id があれば置き換える (解析し直したときなど)。 */
export async function putMySong(record: MySongRecord): Promise<void> {
  await request("readwrite", (store) => store.put(record));
}

export async function deleteMySong(id: string): Promise<void> {
  await request("readwrite", (store) => store.delete(id));
}

/** 解析し直したほうがよいか。解析のしくみの版が変わっていたら。 */
export function isOutdated(record: MySongRecord): boolean {
  return record.version !== ANALYSIS_VERSION;
}

/**
 * 遊べる Song にする。曲のファイルは blob: の URL で渡すので、使い終わったら release を呼ぶ。
 * 札に出すだけなら toPreviewSong でよい。
 */
export function toPlayableSong(record: MySongRecord): { song: Song; release: () => void } {
  const music = URL.createObjectURL(record.file);
  return { song: songOf(record, music), release: () => URL.revokeObjectURL(music) };
}

/** 札に名前・はやさ・ながさを出したり、譜面を書き出したりするための Song。曲は鳴らせない。 */
export function toPreviewSong(record: MySongRecord): Song {
  return songOf(record, "");
}

function songOf({ id, title, artist, analysis }: MySongRecord, music: string): Song {
  return toSong(analysis, { id, title, artist: artist || MY_SONG_ARTIST, music, gain: 1 });
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DB_NAME, DB_VERSION);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore(STORE, { keyPath: "id" });
    };
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error ?? new Error("保存場所を開けませんでした"));
  });
}

// 1 回の読み書き。終わったら閉じる。読み書きの回数は少ないので、毎回開いても困らない。
async function request<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const pending = run(transaction.objectStore(STORE));
      let result: T;
      pending.onsuccess = () => {
        result = pending.result as T;
      };
      // 書き込みは、トランザクションが終わってから済んだとみなす。
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error("保存に失敗しました"));
      transaction.onabort = () => reject(transaction.error ?? new Error("保存に失敗しました"));
    });
  } finally {
    db.close();
  }
}
