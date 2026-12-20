import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

// 演奏した楽譜を、紙 1 枚ずつ縦に並べて出す。印刷すると (⌘P)、A4 の横で 1 枚ずつになる。
// 演奏の記録は URL の # のあとに入っている (src/sheet-print/record.ts)。演奏の画面で、終わったあとに P を押すと開く。
export const Route = createFileRoute("/sheet")({ component: Sheet });

function Sheet() {
  const [pages, setPages] = useState<string[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;

    void (async () => {
      try {
        const { decodeRecord, replay } = await import("#/sheet-print/record");
        const { renderSheetPages } = await import("#/sheet-print/render");
        const record = await decodeRecord(window.location.hash.slice(1));
        const rendered = await renderSheetPages(replay(record));
        if (disposed) return rendered.release();
        release = rendered.release;
        setPages(rendered.urls);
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
    <main className="sheet-print">
      {failed && <p className="p-8 text-center text-ink">がくふを よみこめませんでした</p>}
      {pages?.map((url, index) => (
        <img key={url} src={url} alt={`がくふ ${index + 1} ページ`} />
      ))}
    </main>
  );
}
