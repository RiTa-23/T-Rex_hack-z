import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { createClock } from "#/clock/clock";
import { JUDGE_EFFECT, PARTS, RESULT, SONG_SELECT } from "#/config";
import {
  clearResultSession,
  getResultSession,
  releaseResultSession,
  retainResultSession,
} from "#/controller/result-session";
import { resultPraise } from "#/controller/result-praise";
import { createInput } from "#/input/input";
import { FullscreenButton } from "#/components/fullscreen-button";

export const Route = createFileRoute("/result")({ component: Result });

function Result() {
  const navigate = useNavigate();
  const session = getResultSession();
  useEffect(() => {
    if (!session) {
      void navigate({ to: "/", search: {} });
      return;
    }
    retainResultSession();
    const started = performance.now();
    const back = () => {
      if (performance.now() - started < RESULT.back.waitMs) return;
      const { room, keep, mySong } = session;
      clearResultSession();
      void navigate({
        to: mySong ? "/mine" : "/",
        search: { room, ...(keep !== undefined && { ultrasonic: keep }) },
      });
    };
    const input = createInput(createClock());
    input.onHit((part) => {
      if (part === SONG_SELECT.cancel) back();
    });
    const key = (event: KeyboardEvent) => {
      if (event.code === "Escape") back();
    };
    window.addEventListener("keydown", key);
    const timer = window.setInterval(() => session.cheer.report(session.stage), 1000);
    session.cheer.report(session.stage);
    return () => {
      input.stop();
      window.removeEventListener("keydown", key);
      window.clearInterval(timer);
      releaseResultSession();
    };
  }, [navigate, session]);
  if (!session) return null;
  const { result } = session;
  const winners = new Set(result.best.map((part) => part.id));
  const praise = resultPraise(result);
  return (
    <main className="result-page">
      <div className="result-toolbar">
        <FullscreenButton inToolbar />
      </div>
      <header className={`result-header result-celebration-${praise.celebration}`}>
        <p>♪ えんそう おつかれさま ♪</p>
        <h1>{praise.text}</h1>
        <div className="result-total">
          みんなの スコア <strong>{result.points.toLocaleString()}</strong> てん
        </div>
      </header>
      <section className="result-characters" aria-label="がっきごとの けっか">
        {result.parts.map(({ part, points, maxCombo, fc, ap, counts }, index) => (
          <article
            className={`result-part ${winners.has(part.id) ? "is-winner" : ""}`}
            key={part.id}
            style={{ animationDelay: `${index * 120}ms` }}
          >
            <div className="result-winner">{winners.has(part.id) ? "★ いちばん！ ★" : " "}</div>
            <img src={winners.has(part.id) ? part.hitImage : part.image} alt="" />
            <div
              className="result-card"
              style={{ borderColor: `#${part.color.toString(16).padStart(6, "0")}` }}
            >
              <h2>{part.name}</h2>
              <p>
                <strong>{points.toLocaleString()}</strong> てん
              </p>
              <p>
                さいこう <strong>{maxCombo}</strong> コンボ
              </p>
              <dl className="result-judges" aria-label={`${part.name}の はんてい`}>
                {(["perfect", "good", "miss"] as const).map((grade) => (
                  <div key={grade}>
                    <dt>{JUDGE_EFFECT.grades[grade].word}</dt>
                    <dd>{counts[grade]}</dd>
                  </div>
                ))}
              </dl>
              {(fc || ap) && (
                <span className="result-badge">{ap ? "オールパーフェクト！" : "フルコンボ！"}</span>
              )}
            </div>
          </article>
        ))}
      </section>
      {result.ranking.length > 0 && (
        <section className="result-cheers">
          <h2>おうえん ありがとう！</h2>
          <ol>
            {result.ranking.map((rank, i) => (
              <li key={i}>
                <span>
                  {i + 1}. {rank.name}
                </span>
                <strong>{rank.points} pt</strong>
              </li>
            ))}
          </ol>
        </section>
      )}
      <button
        className="result-back"
        onClick={() => {
          const { room, keep, mySong } = session;
          clearResultSession();
          void navigate({
            to: mySong ? "/mine" : "/",
            search: { room, ...(keep !== undefined && { ultrasonic: keep }) },
          });
        }}
      >
        {PARTS.find((part) => part.id === SONG_SELECT.cancel)?.name} または Esc で きょくを
        えらびなおす
      </button>
    </main>
  );
}
