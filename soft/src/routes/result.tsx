import { useEffect, useSyncExternalStore } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { createClock } from "#/clock/clock";
import { JUDGE_EFFECT, PARTS, RESULT, SONG_SELECT } from "#/config";
import {
  clearResultSession,
  getResultSession,
  releaseResultSession,
  retainResultSession,
} from "#/controller/result-session";
import { readResultSearch } from "#/controller/result-search";
import { resultPraise } from "#/controller/result-praise";
import { createInput } from "#/input/input";
import { FullscreenButton } from "#/components/fullscreen-button";
import { ScreenStage } from "#/components/screen-stage";

export const Route = createFileRoute("/result")({
  component: Result,
  validateSearch: readResultSearch,
});

function Result() {
  const navigate = useNavigate();
  const session = getResultSession();
  const { room, ultrasonic, mySong, qr } = Route.useSearch();
  const tally = useSyncExternalStore(
    session?.cheer.subscribeTally ?? subscribeNone,
    session?.cheer.getTally ?? getNoTally,
    getNoTally,
  );
  useEffect(() => {
    if (!session) {
      void navigate({
        to: mySong ? "/mine" : "/",
        search: {
          ...(room && { room }),
          ...(ultrasonic !== undefined && { ultrasonic }),
          ...(qr !== undefined && { qr }),
        },
        replace: true,
      });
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
        search: {
          room,
          ...(keep !== undefined && { ultrasonic: keep }),
          ...(qr !== undefined && { qr }),
        },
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
  }, [navigate, session, room, ultrasonic, mySong, qr]);
  if (!session) return null;
  const { result } = session;
  const ranking = tally?.ranking ?? result.ranking;
  const winners = new Set(result.best.map((part) => part.id));
  const praise = resultPraise(result);
  return (
    <>
      {/* 全画面ボタンは操作用なので、設計上の画面には入れず、実際の画面の右上に置く。 */}
      <FullscreenButton />
      <ScreenStage className="result-screen">
        <main className="result-page">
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
                <div className="result-winner">
                  {winners.has(part.id) && <span>いちばん！</span>}
                </div>
                <div className="result-character-stage">
                  {winners.has(part.id) && (
                    <div className="result-celebration" aria-hidden="true">
                      <span className="result-halo" />
                      <span className="result-sparkle result-sparkle-one">✦</span>
                      <span className="result-sparkle result-sparkle-two">✦</span>
                      <span className="result-sparkle result-sparkle-three">♪</span>
                      <svg className="result-crown" viewBox="0 0 80 58" fill="none">
                        <path
                          d="M10 16 26 27 40 8 54 27 70 16 65 45H15L10 16Z"
                          fill="#f8cf69"
                          stroke="#66412f"
                          strokeWidth="4"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M16 50h48"
                          stroke="#66412f"
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <circle cx="40" cy="35" r="4" fill="#e98a70" />
                      </svg>
                    </div>
                  )}
                  <img src={winners.has(part.id) ? part.hitImage : part.image} alt="" />
                </div>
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
                    <span className="result-badge">
                      {ap ? "オールパーフェクト！" : "フルコンボ！"}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </section>
          {ranking.length > 0 && (
            <section className="result-cheers">
              <h2>おうえん ありがとう！</h2>
              <ol>
                {ranking.map((rank, i) => (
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
                search: {
                  room,
                  ...(keep !== undefined && { ultrasonic: keep }),
                  ...(qr !== undefined && { qr }),
                },
              });
            }}
          >
            {PARTS.find((part) => part.id === SONG_SELECT.cancel)?.name} または Esc で きょくを
            えらびなおす
          </button>
        </main>
      </ScreenStage>
    </>
  );
}

function subscribeNone() {
  return () => {};
}
function getNoTally() {
  return undefined;
}
