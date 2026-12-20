import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import logo from "#/assets/logo/logo-1.png";
import { FONT_FAMILY, JUDGE_EFFECT, LOGO, RESULT, SHEET_PRINT } from "#/config";
import type { ResultSummary } from "#/controller/result";
import { resultPraise } from "#/controller/result-praise";
import { loadFont } from "#/renderer/pixi/font";
import { showsArtist, type Song } from "#/score/chart";
import { bookletOf, type BookPage } from "#/sheet-print/booklet";

// 演奏した楽譜を、紙を 8 つに折って作る本の形に並べて出す。印刷すると (⌘P)、A4 の横で紙 1 枚ずつになる。
// 割りつけは src/sheet-print/booklet.ts。演奏の記録は URL の /sheet/ のあとに入っている (src/sheet-print/record.ts)。
// 演奏の画面で、終わったあとに P を押すと開く。
export const Route = createFileRoute("/sheet/$")({ component: Sheet });

type Loaded = { song: Song; urls: string[]; result: ResultSummary; at: number };

function Sheet() {
  const [loaded, setLoaded] = useState<Loaded>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;

    void (async () => {
      try {
        const { decodeRecord } = await import("#/sheet-print/record");
        const { renderSheetPages } = await import("#/sheet-print/render");
        // QR は大文字の URL (/SHEET/...) なので、最初の区切りの名前は見ない。
        const played = decodeRecord(window.location.pathname.split("/").slice(2).join("/"));
        const [rendered] = await Promise.all([renderSheetPages(played), loadFont()]);
        if (disposed) return rendered.release();
        release = rendered.release;
        setLoaded({ ...played, urls: rendered.urls });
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

function Page({ page, song, urls, result, at }: { page: BookPage } & Loaded) {
  switch (page.kind) {
    case "cover":
      return (
        <div className="sheet-cover">
          <img src={logo} alt={LOGO.name} />
          <p>{song.title}</p>
        </div>
      );
    case "score":
      return (
        <img className="sheet-score" src={urls[page.page]} alt={`がくふ ${page.page + 1} ページ`} />
      );
    case "result":
      return <Result result={result} />;
    case "colophon":
      return <Colophon song={song} at={at} />;
    case "back":
      return <div className="sheet-cover" />;
    case "blank":
      return null;
  }
}

// リザルト。プレイ画面のリザルトと同じ数字を、1 ページにまとめる。
function Result({ result }: { result: ResultSummary }) {
  const grades = ["perfect", "good", "miss"] as const;
  return (
    <div className="sheet-result">
      <p className="sheet-result-title">{RESULT.title.text}</p>
      <p className="sheet-result-score">
        {RESULT.score.label}
        {Math.round(result.points).toLocaleString()}
      </p>
      <p>{resultPraise(result).text}</p>
      <ul>
        {result.parts.map(({ part, points, maxCombo, counts }) => {
          const judged = counts.perfect + counts.good + counts.miss;
          return (
            <li key={part.id}>
              <img src={part.frames[0]} alt="" />
              <div>
                <p className="sheet-result-part">
                  <span>{part.name}</span>
                  <span>{Math.round(points).toLocaleString()}</span>
                </p>
                <p>
                  {RESULT.partStats.combo} {maxCombo}
                </p>
                <p className="sheet-result-grades">
                  {grades.map((grade) => (
                    <span key={grade}>
                      {JUDGE_EFFECT.grades[grade].word}{" "}
                      {judged > 0 ? Math.round((counts[grade] / judged) * 100) : 0}%
                    </span>
                  ))}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {result.ranking.length > 0 && (
        <div className="sheet-result-ranking">
          <p>{RESULT.ranking.title.text}</p>
          <ol>
            {result.ranking.map(({ name, points }, index) => (
              <li key={index}>
                <span>
                  {index + 1}. {name}
                </span>
                <span>{points.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

// 奥付。本の終わりに、曲の名前と、演奏した日・作者・発行したチームを書く。
function Colophon({ song, at }: { song: Song; at: number }) {
  const date = new Date(at);
  return (
    <div className="sheet-colophon">
      <p>{LOGO.name}</p>
      <p className="sheet-colophon-title">{song.title}</p>
      <dl>
        <dt>演奏日</dt>
        <dd>
          {date.getFullYear()}年{date.getMonth() + 1}月{date.getDate()}日
        </dd>
        {showsArtist(song) && (
          <>
            <dt>音楽</dt>
            <dd>{song.artist}</dd>
          </>
        )}
        <dt>発行</dt>
        <dd>{SHEET_PRINT.team}</dd>
      </dl>
    </div>
  );
}
