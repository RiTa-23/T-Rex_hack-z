import { PartySocket } from "partysocket";
import { createLatency } from "#/cheer/latency";
import {
  ageStage,
  CHEER_PARTY,
  parsePart,
  parsePong,
  parseStage,
  parseTally,
  type CheerLevel,
  type CheerRole,
  type CheerStage,
  type CheerTally,
} from "#/cheer/protocol";
import { shouldSendStage } from "#/cheer/stage";
import { CHEER } from "#/config";

// 片道の時間の見積もりがこれ以上変わったら、時刻を置き直す。
const LATENCY_CHANGE_MS = 1;

// 応援の部屋につなぐ。ブラウザ専用。切れても PartySocket が自動でつなぎ直す。
// どちらの役目も、サーバーとの往復の時間を測り続け、片道の時間を見積もる。
// onLatency は、片道の時間の見積もりが変わったときに呼ぶ。
// query はつなぐたびに呼ぶ。つなぎ直すときに伝えたいことがあれば、そこで足す。
function connect(
  room: string,
  role: CheerRole,
  onLatency: () => void,
  query: () => Record<string, string> = () => ({}),
) {
  const socket = new PartySocket({
    host: window.location.host,
    // 省くと、192.168. などの宛先では ws になる。HTTPS で開いたページからは ws につなげない。
    protocol: window.location.protocol === "https:" ? "wss" : "ws",
    party: CHEER_PARTY,
    room,
    query: () => ({ role, ...query() }),
  });

  const latency = createLatency();
  const ping = () => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ ping: performance.now() }));
    }
  };
  socket.addEventListener("open", ping);
  socket.addEventListener("message", ({ data }) => {
    const sentAt = parsePong(data);
    if (sentAt === undefined) return;
    const before = latency.oneWayMs();
    latency.add(performance.now() - sentAt);
    if (Math.abs(latency.oneWayMs() - before) >= LATENCY_CHANGE_MS) onLatency();
  });
  const pinging = setInterval(ping, CHEER.sync.pingEveryMs);

  return {
    socket,
    latency,
    close: () => {
      clearInterval(pinging);
      socket.close();
    },
  };
}

export type ScreenConnection = {
  /** いまの進み具合を伝える。毎フレーム呼んでよく、送るのは必要なときだけ。 */
  report: (stage: CheerStage) => void;
  close: () => void;
};

/** ゲーム画面としてつなぐ。進み具合をスマホに伝え、会場の応援の集計を受け取る。 */
export function connectScreen(
  room: string,
  onTally: (tally: CheerTally) => void,
): ScreenConnection {
  let sent: { stage: CheerStage; at: number } | undefined;
  // 見積もりが変わったら、前に送った時刻はずれているので、次の report で送り直す。
  const { socket, latency, close } = connect(room, "screen", () => {
    sent = undefined;
  });

  // つなぎ直すと、サーバーはこちらの進み具合を忘れているので送り直す。
  socket.addEventListener("open", () => {
    sent = undefined;
  });
  socket.addEventListener("message", ({ data }) => {
    const tally = parseTally(data);
    if (tally) onTally(tally);
  });

  return {
    report: (stage) => {
      const now = performance.now();
      if (socket.readyState !== WebSocket.OPEN || !shouldSendStage(sent, stage, now)) return;
      // 時刻は、サーバーに届いた時点から見たものにして送る。
      socket.send(JSON.stringify({ stage: ageStage(stage, latency.oneWayMs()) }));
      sent = { stage, at: now };
    },
    close,
  };
}

export type AudienceConnection = {
  /** いまの応援のようすを伝える。何度呼んでもよく、送るのは必要なときだけ。 */
  report: (level: CheerLevel) => void;
  close: () => void;
};

export type AudienceListener = {
  /**
   * ゲーム画面の進み具合が届いたとき。時刻は、届くまでにかかった時間を差し引いて、受け取った瞬間から見たものにしてある。
   * receivedAt は受け取った時刻 (performance.now)。ゲーム画面がつながっていなければ stage は null。
   */
  onStage: (stage: CheerStage | null, receivedAt: number) => void;
  /** ペンライトの色 (PARTS の番号) が決まったとき。ゲーム画面のペンライトも同じ色になる。 */
  onPart: (part: number) => void;
};

/** 応援する人のスマホとしてつなぐ。応援のようすを送り、ゲーム画面の進み具合とペンライトの色を受け取る。 */
export function connectAudience(room: string, listener: AudienceListener): AudienceConnection {
  // 最後に届いた進み具合と、届いた時刻。見積もりが変わったら、これを置き直して伝え直す。
  let last: { stage: CheerStage; at: number } | undefined;
  const tell = () => {
    if (!last) return;
    const now = performance.now();
    listener.onStage(ageStage(last.stage, latency.oneWayMs() + (now - last.at)), now);
  };
  // 一度決まった色は、つなぎ直しても変わらないようサーバーに伝え直す。
  let part: number | undefined;
  const { socket, latency, close } = connect(room, "audience", tell, (): Record<string, string> =>
    part === undefined ? {} : { part: String(part) },
  );
  let level: CheerLevel = "rest";
  let sent: { level: CheerLevel; at: number } | undefined;

  // つなぎ直すと、サーバーはこちらのようすを忘れているので送り直す。
  socket.addEventListener("open", () => {
    sent = undefined;
  });
  socket.addEventListener("message", ({ data }) => {
    const next = parsePart(data);
    if (next !== undefined) {
      part = next;
      listener.onPart(next);
      return;
    }
    const stage = parseStage(data);
    if (stage === undefined) return;
    if (stage) {
      last = { stage, at: performance.now() };
      tell();
    } else {
      last = undefined;
      listener.onStage(null, performance.now());
    }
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
      close();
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
