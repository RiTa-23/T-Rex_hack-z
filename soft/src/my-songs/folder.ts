// CD (や、曲の入ったフォルダ) から曲のファイルを集める。
// Mac に入れた音楽 CD は Finder で 1 つのフォルダに見え、中に 1 曲ずつ .aiff が並ぶ。
// フォルダは「CD から いれる」で選ぶ (<input webkitdirectory>) か、画面にドラッグして渡す。

/** 曲のファイルとみなす拡張子。CD の .aiff のほか、ふつうの音楽フォルダも読めるようにする。 */
const AUDIO_EXTENSIONS = ["aif", "aiff", "aifc", "wav", "mp3", "m4a", "aac", "flac", "ogg", "opus"];

/** 選んだフォルダの中身。name はフォルダ (CD) の名前。toc は音楽 CD の TOC の隠しファイル (.TOC.plist)。 */
export type Folder = { name: string; files: File[]; toc?: File };

/** Mac の音楽 CD のフォルダにある、TOC (どのトラックがどこから始まるか) を書いた隠しファイル。 */
const TOC_FILE_NAME = ".TOC.plist";

export function isAudioFileName(name: string): boolean {
  // Mac が作る隠しファイル (.DS_Store、._ で始まるものなど) は除く。
  if (name.startsWith(".")) return false;
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return name.includes(".") && AUDIO_EXTENSIONS.includes(extension);
}

/** 曲のファイルだけを、名前の順 (トラック番号の順) に並べる。"2 …" は "10 …" より前。 */
export function audioFilesOf(files: Iterable<File>): File[] {
  return [...files]
    .filter((file) => isAudioFileName(file.name))
    .sort((a, b) => a.name.localeCompare(b.name, "ja", { numeric: true }));
}

/** <input webkitdirectory> で選んだファイルから。フォルダの名前は webkitRelativePath の先頭。 */
export function folderOfInput(files: Iterable<File>): Folder {
  const list = [...files];
  const name = list[0]?.webkitRelativePath.split("/")[0] ?? "";
  // いちばん上 ("フォルダ/.TOC.plist") のものだけ使う。下のフォルダにあるものは、別の CD かもしれない。
  const toc = list.find((file) => file.webkitRelativePath === `${name}/${TOC_FILE_NAME}`);
  return { name, files: audioFilesOf(list), toc };
}

/** ファイルの名前の先頭のトラック番号 ("03 きょく.aiff" → 3)。なければ undefined。 */
export function trackNumberOf(name: string): number | undefined {
  const match = /^(\d{1,2})[\s.\-_]/.exec(name);
  return match ? Number(match[1]) : undefined;
}

/** CD の曲の、だいたいの長さ (ミリ秒)。AIFF は 44.1kHz・16bit・ステレオとみなす。ほかの形式は分からない。 */
export function estimateLengthMs(file: File): number | undefined {
  if (!/\.aif[fc]?$/i.test(file.name)) return undefined;
  return (file.size / (44_100 * 2 * 2)) * 1000;
}

/**
 * ドロップされたものにフォルダがあれば、その中の曲を集める。フォルダがなければ undefined。
 * dataTransfer.items はドロップのイベントの中でしか読めないので、await の前に呼ぶ。
 */
export function folderOfDrop(dataTransfer: DataTransfer): Promise<Folder> | undefined {
  const entries = [...dataTransfer.items]
    .map((item) => item.webkitGetAsEntry())
    .filter((entry): entry is FileSystemEntry => entry !== null);
  const directory = entries.find((entry) => entry.isDirectory) as
    | FileSystemDirectoryEntry
    | undefined;
  if (!directory) return undefined;
  return Promise.all([readDirectory(directory), readTocEntry(directory)]).then(([files, toc]) => ({
    name: directory.name,
    files: audioFilesOf(files),
    toc,
  }));
}

// フォルダのいちばん上の .TOC.plist。なければ undefined。
function readTocEntry(directory: FileSystemDirectoryEntry): Promise<File | undefined> {
  return new Promise((resolve) =>
    directory.getFile(
      TOC_FILE_NAME,
      {},
      (entry) => (entry as FileSystemFileEntry).file(resolve, () => resolve(undefined)),
      () => resolve(undefined),
    ),
  );
}

// フォルダの中を、下のフォルダまでたどってファイルを集める。
async function readDirectory(directory: FileSystemDirectoryEntry): Promise<File[]> {
  const reader = directory.createReader();
  const entries: FileSystemEntry[] = [];
  // readEntries は一度に全部を返すとは限らないので、空になるまで読む。
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    );
    if (batch.length === 0) break;
    entries.push(...batch);
  }
  const files = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory
        ? readDirectory(entry as FileSystemDirectoryEntry)
        : new Promise<File[]>((resolve, reject) =>
            (entry as FileSystemFileEntry).file((file) => resolve([file]), reject),
          ),
    ),
  );
  return files.flat();
}
