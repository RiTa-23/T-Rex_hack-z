import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import logo from "#/assets/logo/logo-1.png";
import { FONT_FAMILY, LOGO, SHEET_PRINT } from "#/config";
import { loadFont } from "#/renderer/pixi/font";
import { showsArtist, type Song } from "#/score/chart";
import { bookletOf, type BookPage } from "#/sheet-print/booklet";

// 演奏した楽譜を、紙を 8 つに折って作る本の形に並べて出す。印刷すると (⌘P)、A4 の横で紙 1 枚ずつになる。
// 割りつけは src/sheet-print/booklet.ts。演奏の記録は URL の # のあとに入っている (src/sheet-print/record.ts)。
// 演奏の画面で、終わったあとに P を押すと開く。
export const Route = createFileRoute("/sheet")({ component: Sheet });

type Loaded = { song: Song; urls: string[] };

function Sheet() {
  const [loaded, setLoaded] = useState<Loaded>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;

    void (async () => {
      try {
        const { decodeRecord, replay } = await import("#/sheet-print/record");
        const { renderSheetPages } = await import("#/sheet-print/render");
        const played = replay(await decodeRecord(window.location.hash.slice(1)));
        const [rendered] = await Promise.all([renderSheetPages(played), loadFont()]);
        if (disposed) return rendered.release();
        release = rendered.release;
        setLoaded({ song: played.song, urls: rendered.urls });
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      release?.();
    };
  }, []);

  return (
    <main className="sheet-print" style={{ fontFamily: FONT_FAMILY }}>
      {failed && <p className="p-8 text-center text-ink">がくふを よみこめませんでした</p>}
      {loaded &&
        bookletOf(loaded.urls.length).map((panels, sheet) => (
          <section key={sheet} className="sheet-paper">
            {panels.map(({ page, flipped }, index) => (
              <div key={index} className={`sheet-panel ${flipped ? "rotate-180" : ""}`}>
                <Page page={page} {...loaded} />
              </div>
            ))}
          </section>
        ))}
    </main>
  );
}

function Page({ page, song, urls }: { page: BookPage } & Loaded) {
  switch (page.kind) {
    case "cover":
      return (
        <div className="sheet-cover">
          <img src={logo} alt={LOGO.name} />
          <p>{song.title}</p>
        </div>
      );
    case "score":
      return page.pages.map((index) => (
        <img key={index} className="sheet-score" src={urls[index]} alt={`がくふ ${index + 1}`} />
      ));
    case "colophon":
      return (
        <div className="sheet-colophon">
          <p>{song.title}</p>
          {showsArtist(song) && <p>音楽：{song.artist}</p>}
          <p>{SHEET_PRINT.team}</p>
        </div>
      );
    case "back":
      return <div className="sheet-cover" />;
    case "blank":
      return null;
  }
}
