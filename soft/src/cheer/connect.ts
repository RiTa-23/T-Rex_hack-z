import { PartySocket } from "partysocket";
import {
  CHEER_PARTY,
  parseBeat,
  parseTally,
  type CheerLevel,
  type CheerRole,
  type CheerTally,
} from "#/cheer/protocol";
import { CHEER } from "#/config";

// 応援の部屋につなぐ。ブラウザ専用。切れても PartySocket が自動でつなぎ直す。
function connect(room: string, role: CheerRole): PartySocket {
  return new PartySocket({
    host: window.location.host,
    // 省くと、192.168. などの宛先では ws になる。HTTPS で開いたページからは ws につなげない。
    protocol: window.location.protocol === "https:" ? "wss" : "ws",
    party: CHEER_PARTY,
    room,
    query: { role },
  });
}

/** ゲーム画面としてつなぐ。1 拍の長さをスマホに伝え、会場の応援の集計を受け取る。戻り値を呼ぶと切る。 */
export function connectScreen(
  room: string,
  beatMs: number,
  onTally: (tally: CheerTally) => void,
): () => void {
  const socket = connect(room, "screen");
  // つなぎ直したときにも送り直す。
  socket.addEventListener("open", () => socket.send(JSON.stringify({ beatMs })));
  socket.addEventListener("message", ({ data }) => {
    const tally = parseTally(data);
    if (tally) onTally(tally);
  });
  return () => socket.close();
}

export type AudienceConnection = {
  /** いまの応援のようすを伝える。何度呼んでもよく、送るのは必要なときだけ。 */
  report: (level: CheerLevel) => void;
  close: () => void;
};

/** 応援する人のスマホとしてつなぐ。応援のようすを送り、1 拍の長さを受け取る。 */
export function connectAudience(
  room: string,
  onBeat: (beatMs: number) => void,
): AudienceConnection {
  const socket = connect(room, "audience");
  let level: CheerLevel = "rest";
  let sent: { level: CheerLevel; at: number } | undefined;

  // つなぎ直すと、サーバーはこちらのようすを忘れているので送り直す。
  socket.addEventListener("open", () => {
    sent = undefined;
  });
  socket.addEventListener("message", ({ data }) => {
    const beatMs = parseBeat(data);
    if (beatMs !== undefined) onBeat(beatMs);
  });

  const timer = setInterval(() => {
    const now = performance.now();
    if (socket.readyState !== WebSocket.OPEN || !shouldSend(level, sent, now)) return;
    socket.send(JSON.stringify({ level }));
    sent = { level, at: now };
  }, CHEER.send.everyMs);

  return {
    report: (next) => {
      level = next;
    },
    close: () => {
      clearInterval(timer);
      socket.close();
    },
  };
}

// いまのようすを送る必要があるか。sent は最後に送ったもの。
// 変わったときだけ送る。振っているあいだは、まだつながっていると伝えるために、たまに送り直す。
export function shouldSend(
  level: CheerLevel,
  sent: { level: CheerLevel; at: number } | undefined,
  now: number,
): boolean {
  if (level !== (sent?.level ?? "rest")) return true;
  return level !== "rest" && sent !== undefined && now - sent.at >= CHEER.send.repeatMs;
}
