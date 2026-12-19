import { useEffect, useRef, useState } from "react";
import meadow from "#/assets/backgrounds/meadow.svg";
import { CHEER, CHEER_RANKING, FONT_FAMILY, JUDGE_EFFECT, TEAM_POINTS } from "#/config";
import type { ResultSummary } from "#/controller/result";
import { loadFont } from "#/renderer/pixi/font";

export function ResultScreen({ result, onBack }: { result: ResultSummary; onBack: () => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const detail = result.parts[selectedPart];
  const { grades } = JUDGE_EFFECT;

  useEffect(() => {
    void loadFont();
    heading.current?.focus();
  }, []);

  return (
    <main
      className="min-h-dvh bg-[#e4f1ee] bg-cover bg-center px-4 py-8 text-[#3b2a2a] sm:py-12"
      style={{ backgroundImage: `url(${meadow})`, fontFamily: FONT_FAMILY }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <section className="rounded-[2rem] border-4 border-[#3b2a2a] bg-[#fbf3df] px-4 py-8 text-center sm:px-10">
          <h1 ref={heading} tabIndex={-1} className="text-2xl sm:text-4xl">
            みんなの たたけた率
          </h1>
          <p className="my-3 text-[clamp(4.5rem,16vw,10rem)] leading-none text-[#3b2a2a] tabular-nums">
            {result.percentage.toFixed(1)}
            <span className="text-[0.48em]">%</span>
          </p>
          <p className="my-6 text-xl sm:text-2xl">
            みんなの スコア{" "}
            <strong>
              {result.points}
              {TEAM_POINTS.unit}
            </strong>
          </p>
          <button
            type="button"
            aria-expanded={detailsOpen}
            aria-controls="result-details"
            className="rounded-full border-2 border-[#3b2a2a] bg-[#f5d07a] px-6 py-2 text-lg hover:bg-[#f8df9e]"
            onClick={() => setDetailsOpen(!detailsOpen)}
          >
            {detailsOpen ? "とじる" : "くわしく見る"}
          </button>
          <div id="result-details" hidden={!detailsOpen} className="mt-6">
            {result.best.length > 0 && (
              <p className="mb-4">
                {result.best.length === result.parts.length
                  ? "みんな おなじくらい うまく たたけてたよ!"
                  : `${result.best.map(({ name }) => name).join("と")}が いちばん うまく たたけてたよ!`}
              </p>
            )}
            <fieldset>
              <legend className="sr-only">楽器をえらぶ</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {result.parts.map(({ part }, index) => (
                  <label key={part.id} className="cursor-pointer text-sm sm:text-base">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="result-part"
                      checked={selectedPart === index}
                      onChange={() => setSelectedPart(index)}
                    />
                    <span className="flex h-full flex-col items-center gap-2 rounded-t-xl border-2 border-[#3b2a2a] bg-white/50 px-1 py-2 peer-checked:bg-[#f5d07a] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                      <img src={part.image} alt="" className="size-10 object-contain" />
                      {part.name}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div
              className="mt-2 rounded-xl border-2 border-[#3b2a2a] bg-white/50 p-4"
              aria-live="polite"
            >
              <p className="text-xl">
                {detail.part.name}の たたけた率 <strong>{detail.percentage.toFixed(1)}%</strong>
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2">
                <div>
                  <dt>{grades.perfect.word}</dt>
                  <dd className="text-2xl">{detail.counts.perfect}</dd>
                </div>
                <div>
                  <dt>{grades.good.word}</dt>
                  <dd className="text-2xl">{detail.counts.good}</dd>
                </div>
                <div>
                  <dt>{grades.miss.word}</dt>
                  <dd className="text-2xl">{detail.counts.miss}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
        {result.ranking.length > 0 && (
          <section className="rounded-2xl border-2 border-[#3b2a2a] bg-[#fbf3df] px-5 py-4">
            <h2 className="text-xl">{CHEER_RANKING.title.text}</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-6">
              {result.ranking.map(({ name, points }, index) => (
                <li key={index} className="break-words">
                  {name}　{points}
                  {CHEER.points.unit}
                </li>
              ))}
            </ol>
          </section>
        )}
        <button
          type="button"
          onClick={onBack}
          className="self-center rounded-full border-2 border-[#3b2a2a] bg-[#fbf3df] px-6 py-3 hover:bg-white"
        >
          きょくを えらびなおす
        </button>
      </div>
    </main>
  );
}
