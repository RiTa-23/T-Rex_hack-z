import { Server, type Connection, type ConnectionContext, type WSMessage } from "partyserver";
import {
  choosePart,
  parseBeat,
  parseLevel,
  readPart,
  tallyCheers,
  type CheerReport,
  type CheerRole,
} from "#/cheer/protocol";
import { CHEER } from "#/config";

type ScreenState = { beatMs: number };
/** joinedAt は参加した時刻 (ミリ秒)。丸を参加した順に並べるために使う。part はペンライトの色 (PARTS の番号)。 */
type AudienceState = CheerReport & { joinedAt: number; part: number };

// 応援の部屋。Cloudflare の Durable Object として動き、1 部屋につき 1 つできる。
// スマホから届いた応援を集計してゲーム画面に送り、ゲーム画面から届いた 1 拍の長さをスマホに配る。
//
// 誰もつながっていない・動きがないあいだは、Cloudflare がこのオブジェクトを眠らせる (hibernate)。
// 眠るとフィールドの値は消えるので、覚えておくことは接続ごとの state に入れる。
export class CheerRoom extends Server {
  static options = { hibernate: true };

  #sending: ReturnType<typeof setTimeout> | undefined;

  getConnectionTags(_connection: Connection, { request }: ConnectionContext): CheerRole[] {
    const role = new URL(request.url).searchParams.get("role");
    return [role === "screen" ? "screen" : "audience"];
  }

  onConnect(connection: Connection, { request }: ConnectionContext) {
    if (isAudience(connection)) {
      const now = Date.now();
      // ペンライトの色はここで決めてスマホに伝え、ゲーム画面には集計といっしょに送る。
      // どちらも同じ値を使うので、スマホの色と画面のペンライトの色がそろう。
      const taken = Array.from(this.getConnections<AudienceState>("audience"), (other) =>
        other.id === connection.id ? undefined : other.state?.part,
      ).filter((part) => part !== undefined);
      const wanted = readPart(new URL(request.url).searchParams.get("part"));
      const part = choosePart(taken, wanted);
      connection.setState({ level: "rest", at: now, joinedAt: now, part } satisfies AudienceState);
      connection.send(JSON.stringify({ part }));
      // 途中から参加した人にも、いまの 1 拍の長さを教える。
      for (const screen of this.getConnections<ScreenState>("screen")) {
        if (screen.state) connection.send(JSON.stringify({ beatMs: screen.state.beatMs }));
      }
    }
    this.#sendTallySoon();
  }

  onMessage(connection: Connection, message: WSMessage) {
    if (isAudience(connection)) {
      const level = parseLevel(message);
      if (!level) return;
      const now = Date.now();
      const { joinedAt = now, part = 0 } = (connection as Connection<AudienceState>).state ?? {};
      connection.setState({ level, at: now, joinedAt, part } satisfies AudienceState);
      this.#sendTallySoon();
      return;
    }

    const beatMs = parseBeat(message);
    if (beatMs === undefined) return;
    connection.setState({ beatMs } satisfies ScreenState);
    for (const audience of this.getConnections("audience")) {
      audience.send(JSON.stringify({ beatMs }));
    }
  }

  async onClose(closed: Connection) {
    this.#sendTallySoon();
    // 最後の 1 人が抜けたら、部屋の保存データを消す。部屋は遊ぶたびに作るので、残すとたまり続ける。
    // 応援の状態は接続ごとに持つので、ストレージにあるのは partyserver が控えた部屋の名前だけ。
    // 部屋は名前で指定してつなぐので、消しても困らない。誰かがまた入れば、そのとき控え直される。
    // 閉じかけの接続がまだ数えられることがあるので、いま閉じた接続は除いて数える。
    const others = Array.from(this.getConnections()).filter(({ id }) => id !== closed.id);
    if (others.length === 0) await storageOf(this).deleteAll();
  }

  // 少し待って、そのあいだに届いたぶんをまとめて集計し、ゲーム画面に 1 回だけ送る。
  // 届くたびに送ると、人数が増えたときにゲーム画面が受けきれない。
  #sendTallySoon() {
    if (this.#sending !== undefined) return;
    this.#sending = setTimeout(() => {
      this.#sending = undefined;
      this.#sendTally();
    }, CHEER.send.tallyMs);
  }

  #sendTally() {
    // 接続の並ぶ順は決まっていないので、参加した順にそろえる。そろえないと、丸の場所が入れ替わる。
    const reports = Array.from(
      this.getConnections<AudienceState>("audience"),
      (connection) => connection.state,
    ).sort((a, b) => (a?.joinedAt ?? 0) - (b?.joinedAt ?? 0));
    const tally = tallyCheers(reports, Date.now());
    for (const screen of this.getConnections("screen")) screen.send(JSON.stringify(tally));
    // 振っている人がいるあいだは、電波が切れて古くなった報告を落とすために数え直し続ける。
    if (tally.swinging > 0) this.#sendTallySoon();
  }
}

// Durable Object のストレージ。Workers の型を入れていないので、使うぶんだけ型を書く。
function storageOf(room: CheerRoom): { deleteAll: () => Promise<void> } {
  return (room as unknown as { ctx: { storage: { deleteAll: () => Promise<void> } } }).ctx.storage;
}

function isAudience(connection: Connection): boolean {
  return connection.tags.includes("audience" satisfies CheerRole);
}
