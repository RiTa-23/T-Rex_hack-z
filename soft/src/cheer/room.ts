import { Server, type Connection, type ConnectionContext, type WSMessage } from "partyserver";
import {
  ageStage,
  parseLevel,
  parsePing,
  parseStage,
  tallyCheers,
  type CheerReport,
  type CheerRole,
  type CheerStage,
} from "#/cheer/protocol";
import { CHEER } from "#/config";

/** ゲーム画面から最後に届いた進み具合と、届いた時刻 (ミリ秒)。 */
type ScreenState = { stage: CheerStage; at: number };
/** joinedAt は参加した時刻 (ミリ秒)。丸を参加した順に並べるために使う。 */
type AudienceState = CheerReport & { joinedAt: number };

// 応援の部屋。Cloudflare の Durable Object として動き、1 部屋につき 1 つできる。
// スマホから届いた応援を集計してゲーム画面に送り、ゲーム画面から届いた進み具合をスマホに配る。
// ゲーム画面がリザルトまで進んだら、その回の応援はおしまいなので、スマホとの接続を切る。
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

  onConnect(connection: Connection) {
    if (isAudience(connection)) {
      const now = Date.now();
      connection.setState({ level: "rest", at: now, joinedAt: now } satisfies AudienceState);
      // 途中から参加した人にも、いまの進み具合を教える。
      const stage = this.#currentStage();
      connection.send(JSON.stringify({ stage }));
      // もう終わった回には参加させない。スマホは、おしまいの画面を出して自分からは つなぎ直さない。
      if (stage?.phase === "result") connection.close(1000, "finished");
    }
    this.#sendTallySoon();
  }

  onMessage(connection: Connection, message: WSMessage) {
    // 往復の時間を測るためのもの。どちらの役目からでも、そのまま送り返す。
    const ping = parsePing(message);
    if (ping !== undefined) {
      connection.send(JSON.stringify({ pong: ping }));
      return;
    }

    if (isAudience(connection)) {
      const level = parseLevel(message);
      if (!level) return;
      const now = Date.now();
      const joinedAt = (connection as Connection<AudienceState>).state?.joinedAt ?? now;
      connection.setState({ level, at: now, joinedAt } satisfies AudienceState);
      this.#sendTallySoon();
      return;
    }

    const stage = parseStage(message);
    if (!stage) return;
    connection.setState({ stage, at: Date.now() } satisfies ScreenState);
    this.#sendStage(stage);
  }

  async onClose(closed: Connection) {
    // ゲーム画面がいなくなったら、残っているゲーム画面の進み具合か、いないことをスマホに伝える。
    if (!isAudience(closed)) this.#sendStage(this.#currentStage(closed));
    this.#sendTallySoon();
    // 最後の 1 人が抜けたら、部屋の保存データを消す。部屋は遊ぶたびに作るので、残すとたまり続ける。
    // 応援の状態は接続ごとに持つので、ストレージにあるのは partyserver が控えた部屋の名前だけ。
    // 部屋は名前で指定してつなぐので、消しても困らない。誰かがまた入れば、そのとき控え直される。
    // 閉じかけの接続がまだ数えられることがあるので、いま閉じた接続は除いて数える。
    const others = Array.from(this.getConnections()).filter(({ id }) => id !== closed.id);
    if (others.length === 0) await storageOf(this).deleteAll();
  }

  // いまの進み具合。ゲーム画面が複数あれば、いちばん最近届いたものを使う。届いてから過ぎたぶんは差し引く。
  // except は、閉じたばかりで数えない接続。ゲーム画面がいなければ null。
  #currentStage(except?: Connection): CheerStage | null {
    let latest: ScreenState | undefined;
    for (const screen of this.getConnections<ScreenState>("screen")) {
      if (screen.id === except?.id || !screen.state) continue;
      if (!latest || screen.state.at > latest.at) latest = screen.state;
    }
    return latest ? ageStage(latest.stage, Date.now() - latest.at) : null;
  }

  #sendStage(stage: CheerStage | null) {
    const message = JSON.stringify({ stage });
    for (const audience of this.getConnections("audience")) {
      audience.send(message);
      if (stage?.phase === "result") audience.close(1000, "finished");
    }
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
