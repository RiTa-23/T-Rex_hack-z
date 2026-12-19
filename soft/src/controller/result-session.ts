import type { ScreenConnection } from "#/cheer/connect";
import type { CheerStage } from "#/cheer/protocol";
import type { ResultSummary } from "#/controller/result";

type ResultSession = {
  result: ResultSummary;
  cheer: ScreenConnection;
  stage: CheerStage;
  room: string;
  keep: boolean | undefined;
  mySong: boolean;
};

let session: ResultSession | undefined;
let closing: ReturnType<typeof setTimeout> | undefined;
export function retainResultSession() {
  clearTimeout(closing);
}
export function releaseResultSession() {
  closing = setTimeout(clearResultSession, 0);
}
export function setResultSession(next: ResultSession) {
  session?.cheer.close();
  session = next;
}
export function getResultSession() {
  return session;
}
export function clearResultSession() {
  clearTimeout(closing);
  session?.cheer.close();
  session = undefined;
}
