import { Application, Container } from "pixi.js";
import { BACKGROUND, SHEET_PRINT } from "#/config";
import { createSceneView } from "#/renderer/pixi/background";
import { createSheetPage } from "#/renderer/pixi/sheet";
import { backdropOf } from "#/score/scenes";
import { pageScenes } from "#/sheet-print/pages";
import type { Replay } from "#/sheet-print/record";

// 演奏した楽譜を、1 ページぶんずつの絵にする。pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// 1 ページは 16 小節で、本の 1 ページ (縦長) に 2 小節の段を 8 つ並べる。
// プレイ画面と同じ背景 (そのページを演奏しおえたときの場面) をページの下のほうに敷き、五線と叩いた印を重ねる。
// 返すのは絵の URL (blob:) の並び。使い終わったら release で手放す。
export async function renderSheetPages(played: Replay) {
  const { width, height, resolution, staff, sceneHeight } = SHEET_PRINT;
  const app = new Application();
  await app.init({
    width,
    height,
    resolution,
    background: BACKGROUND.paper,
    antialias: true,
    autoStart: false,
  });

  const area = { x: 0, y: height - sceneHeight, width, height: sceneHeight };

  const { song } = played;
  const backdrop = backdropOf(song);
  const bars = song.sections.reduce((sum, section) => sum + section.bars.taiko.length, 0);
  const urls: string[] = [];
  try {
    for (const [page, index] of pageScenes(backdrop, bars).entries()) {
      const scene = await createSceneView(backdrop.scenes[index], app.renderer);
      scene.fit(area);
      const view = new Container({
        children: [scene.view, createSheetPage(played, song, page, staff)],
      });
      app.renderer.render(view);
      // 描いた直後に取り出す。あとからだと、canvas の中身が消えていることがある。
      urls.push(URL.createObjectURL(await toBlob(app.canvas)));
      view.destroy({ children: true, texture: true, textureSource: true, context: true });
    }
  } finally {
    app.destroy(true, { children: true });
  }
  return { urls, release: () => urls.forEach((url) => URL.revokeObjectURL(url)) };
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("絵にできなかった")))),
  );
}
