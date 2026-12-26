// Mỗi phòng một Durable Object tên `<game>:<MÃ>`: giữ socket, chạy vòng lặp, lưu để sống qua lần cập nhật.
import { DurableObject } from 'cloudflare:workers';
import { lane } from '@hub/core/server/lane.ts';
import type { Lane } from '@hub/core/server/lane.ts';
import { recordMatch } from './api/history.ts';
import type { Env } from './env.ts';
import { GAMES } from './games.ts';

/** ms: lưu định kỳ khi có đổi (người vào ra, vào trận thì lưu ngay); làm mới dòng danh sách; giãn tối thiểu giữa hai lần ghi D1; hẹn dọn phòng bỏ hoang */
const SAVE_EVERY = 15_000, LIST_EVERY = 45_000, LIST_MIN = 5000, SWEEP = 5 * 60_000;
type Saved = { game: string; code: string; data: ReturnType<Lane['dump']> };

export class RoomDO extends DurableObject<Env> {
  private game = '';
  private code = '';
  private lane: Lane | null = null;
  private loop: ReturnType<typeof setInterval> | null = null;
  /** socket ?new=1 chưa kịp tạo phòng, để mã này không bị người khác lấy */
  private claims = new Set<WebSocket>();
  private stored = false;
  private savedAt = 0; private savedBody = ''; private members = '';
  private listed = ''; private listedAt = 0;
  private db: Promise<unknown> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const s = await ctx.storage.get<Saved>('room');
      if (!s || !GAMES[s.game]) return;
      this.stored = true;
      this.open(s.game, s.code).load(s.data);
    });
  }

  private open(game: string, code: string): Lane {
    this.game = game; this.code = code;
    return (this.lane ??= lane(GAMES[game], {
      code,
      onRecord: (room, r) => this.ctx.waitUntil(recordMatch(this.env, game, room, r).catch(() => {})),
    }));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const [, game, code] = url.pathname.split('/'), create = url.searchParams.has('new');
    const l = this.open(game, code);
    if (create && (l.rooms.size || this.claims.size)) return new Response(null, { status: 409 });

    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    if (create) this.claims.add(ws);
    const link = l.connect({
      send: (s) => { try { ws.send(s); } catch { /* đang đóng */ } },
      close: (c) => { try { ws.close(c ?? 1001); } catch { /* đã đóng */ } },
      get open() { return ws.readyState === WebSocket.READY_STATE_OPEN; },
      backlog: () => 0,
    }, { uid: request.headers.get('x-uid') ?? undefined, create });
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string' || e.data.length > 64 * 1024) { ws.close(1009); return gone(); }
      link.message(e.data);
      if (l.rooms.size) this.claims.delete(ws);
      this.keep();
    });
    const gone = () => {
      this.claims.delete(ws);
      link.closed();
      try { ws.close(); } catch { /* đã đóng */ }
      this.keep();
    };
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
    this.run();
    return new Response(null, { status: 101, webSocket: client });
  }

  private run(): void {
    if (this.loop !== null) return;
    const dt = GAMES[this.game].dt;
    let prev = performance.now(), kept = prev;
    this.loop = setInterval(() => {
      const t = performance.now(), sec = (t - prev) / 1000; prev = t;
      try { this.lane!.advance(sec); } catch (e) { console.error('Lỗi vòng lặp', e); }
      if (t - kept >= 500) { kept = t; this.keep(); }
    }, Math.max(8, Math.floor(dt * 500)));
  }

  /** Đồng bộ lưu trữ và danh sách với lane; phòng hết thì xoá sạch, không còn ai nối thì dừng vòng lặp. */
  private keep(): void {
    const l = this.lane!;
    try {
      if (!l.rooms.size) {
        if (this.stored) this.wipe();
        if (!l.connections && this.loop !== null) { clearInterval(this.loop); this.loop = null; }
        return;
      }
      this.save();
      this.list();
    } catch (e) { console.error('Lỗi lưu phòng', e); }
  }

  private save(): void {
    const l = this.lane!, room = l.rooms.get(this.code)!, now = Date.now();
    const members = `${room.hostId}|${room.running}|${[...room.players.values()].filter((p) => !p.bot).map((p) => `${p.id},${p.name},${p.skin},${p.awaySince > 0}`)}`;
    if (members === this.members && now - this.savedAt < SAVE_EVERY) return;
    const data = l.dump(), body = JSON.stringify([members, data.rooms]);
    this.members = members; this.savedAt = now;
    if (body === this.savedBody) return;
    this.savedBody = body;
    if (!this.stored) void this.ctx.storage.setAlarm(now + SWEEP).catch(() => {});
    this.stored = true;
    // allowUnconfirmed: không giữ tin gửi đi chờ ghi xong, kẻo trận khựng mỗi lần lưu
    void this.ctx.storage.put('room', { game: this.game, code: this.code, data } satisfies Saved, { allowUnconfirmed: true }).catch((e) => console.error('Không lưu được phòng', e));
  }

  private query(sql: string, ...args: unknown[]): void {
    // D1 lỗi hay hết hạn mức thì phòng vẫn chơi, chỉ mất tên trong danh sách
    this.db = this.db.then(() => this.env.DB.prepare(sql).bind(...args).run()).catch(() => {});
    this.ctx.waitUntil(this.db);
  }
  private list(): void {
    const row = this.lane!.open()[0], next = row ? JSON.stringify(row) : '', now = Date.now();
    if (now - this.listedAt < LIST_MIN || (next === this.listed && (!row || now - this.listedAt < LIST_EVERY))) return;
    this.listed = next; this.listedAt = now;
    if (!row) return this.query('DELETE FROM rooms WHERE game = ? AND code = ?', this.game, this.code);
    this.query(
      `INSERT INTO rooms (game, code, host, players, max, info, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (game, code) DO UPDATE SET host = excluded.host, players = excluded.players, max = excluded.max, info = excluded.info, updated_at = excluded.updated_at`,
      this.game, this.code, row.host, row.players, row.max, JSON.stringify(row.info), now);
  }

  private wipe(): void {
    this.stored = false; this.savedBody = this.members = this.listed = ''; this.savedAt = this.listedAt = 0;
    void this.ctx.storage.deleteAlarm().then(() => this.ctx.storage.deleteAll()).catch((e) => console.error('Không xoá được phòng', e));
    this.query('DELETE FROM rooms WHERE game = ? AND code = ?', this.game, this.code);
  }

  /** Phòng bị bỏ hoang (object bị tắt giữa chừng, không ai quay lại) thì dọn. */
  async alarm(): Promise<void> {
    if (!this.stored) return;
    const s = await this.ctx.storage.get<Saved>('room');
    if (this.lane?.connections || (s && Date.now() - s.data.at < SWEEP)) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
    else this.wipe();
  }
}
