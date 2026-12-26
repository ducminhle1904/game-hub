// Phòng, phiên, tin nhắn và đồng hồ của một game. Không phụ thuộc nền tảng: host.ts (Node) và RoomDO (Cloudflare) cùng dùng.
import type { CommonClientMsg, CommonServerMsg } from '../net/protocol.ts';
import { Player, newPlayerId, nextPlayerId, reservePlayerId } from './player.ts';
import type { MatchRecord, Room } from './room.ts';
import { cleanText, int, isObj, num, parseCommon } from './validate.ts';
import type { Obj } from './validate.ts';

export interface GameDef<P extends Player = Player, R extends Room<P> = Room<P>> {
  id: string;
  /** phòng không hiện ở sảnh */ hidden?: true;
  /** giây một tick mô phỏng */ dt: number;
  /** đọc tin riêng của game, null = bỏ */ parse: (m: Obj) => { t: string } | null;
  player: (id: number, name: string, skin: number, out: (s: string) => void) => P;
  room: (code: string, clock: { now: number }, settings: unknown) => R;
}

/** Một đầu nối tới client. close() không mã = cắt ngang (socket đã im). */
export interface Sock { send(s: string): void; close(code?: number): void; readonly open: boolean; backlog(): number }
export interface Link { message(raw: string): void; closed(): void }

export interface LaneOptions {
  lan?: string[];
  /** mã cố định và tối đa một phòng (RoomDO) */ code?: string;
  onRecord?: (code: string, r: MatchRecord) => void;
}

/** ms im lặng thì coi là mất mạng: tab đang hiện / đang ẩn (trình duyệt bóp hẹn giờ còn 1 lần/phút) */
const SILENT = 8000, SILENT_BG = 90_000;
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const randomCode = (): string => Array.from({ length: 4 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join('');
export const isCode = (s: string): boolean => s.length === 4 && [...s].every((c) => CODE.includes(c));

export function lane(def: GameDef<any, any>, opts: LaneOptions = {}) {
  const lan = opts.lan ?? [];
  const rooms = new Map<string, Room>();
  const clock = { now: 0 };
  const newCode = (): string => {
    if (opts.code) return opts.code;
    let c = '';
    do c = randomCode(); while (rooms.has(c));
    return c;
  };
  const newRoom = (code: string, settings: unknown): Room => {
    const r: Room = def.room(code, clock, settings);
    r.onRecord = opts.onRecord && ((rec) => opts.onRecord!(code, rec));
    return r;
  };
  /** Người chơi và chỗ đang nối của họ; sock = null là người nạp lại từ bản lưu, chưa nối. */
  type Conn = { sock: Sock | null; p: Player; room: Room | null; token: string; replaced: boolean; heard: number; bg: boolean; budget: number; last: number };
  const conn = (sock: Sock | null, p: Player): Conn => ({ sock, p, room: null, token: '', replaced: false, heard: Date.now(), bg: false, budget: 300, last: Date.now() });
  /** token của client → kết nối đang giữ Player của token đó (giữ cả sau khi rớt mạng) */
  const sessions = new Map<string, Conn>();
  /** kết nối đang sống */
  const live = new Set<Conn>();
  const parse = (raw: string): { t: string } | null => {
    try {
      const m: unknown = JSON.parse(raw);
      if (!isObj(m)) return null;
      const common = parseCommon(m);
      return common !== undefined ? common : def.parse(m);
    } catch { return null; }
  };

  const leave = (c: Conn) => {
    if (!c.room) return;
    c.room.remove(c.p.id);
    if (c.room.empty) rooms.delete(c.room.code);
    c.room = null;
  };
  const closed = (c: Conn): void => {
    if (!live.delete(c) || c.replaced) return;
    // Rớt mạng khi đang ở phòng: giữ chỗ chờ nối lại (awaySince = 0 nghĩa là đang nối nên không để bằng 0)
    if (c.token && c.room?.players.has(c.p.id)) { c.p.awaySince = clock.now || 1e-3; c.p.out = null; c.room.changed(); }
    else { leave(c); if (sessions.get(c.token) === c) sessions.delete(c.token); }
  };

  const connect = (sock: Sock, who: { uid?: string; /** được tạo phòng (chỉ xét khi mã cố định) */ create?: boolean } = {}): Link => {
    const out = (s: string) => { if (sock.open && sock.backlog() < 1 << 20) sock.send(s); };
    const send = (m: CommonServerMsg<unknown, unknown>) => out(JSON.stringify(m));
    const c = conn(sock, def.player(newPlayerId(), 'Người chơi', 0, out));
    c.p.uid = who.uid;
    live.add(c);
    /** Nhận lại Player của người rớt mạng (hoặc của tab cũ còn mở). */
    const resume = (old: Conn) => {
      old.replaced = true;
      if (old.sock?.open) old.sock.close(4001);
      live.delete(old);
      c.p = old.p; c.room = old.room; old.room = null;
      Object.assign(c.p, { out, awaySince: 0, uid: who.uid });
      c.p.resumed();
    };
    const missing = () => {
      send({ t: 'error', msg: 'Không tìm thấy phòng' });
      // object chỉ có đúng một mã: nối nhầm chỗ thì đóng luôn
      if (opts.code) { sock.close(1000); closed(c); }
    };
    const handle = (msg: { t: string }) => {
      const m = msg as CommonClientMsg;
      let { p, room } = c;
      // Bị mời ra khỏi phòng
      if (room && !room.players.has(p.id)) room = c.room = null;
      switch (m.t) {
        case 'hello': {
          const old = m.token ? sessions.get(m.token) : undefined;
          const resumed = !room && !!old && old !== c && !!old.room?.players.has(old.p.id);
          if (resumed) { resume(old!); p = c.p; room = c.room; }
          if (m.token) sessions.set((c.token = m.token), c);
          p.name = m.name || p.name; p.skin = m.skin;
          send({ t: 'welcome', id: p.id, lan, resumed });
          if (resumed) { send({ t: 'room', room: room!.info() }); room!.changed(); room!.resume(p); }
          break;
        }
        case 'ping':
          c.bg = m.bg === true;
          if (m.r !== undefined) p.ping = m.r;
          send({ t: 'pong', c: m.c, now: clock.now });
          break;
        case 'rooms': send({ t: 'rooms', list: [...rooms.values()].map((r) => r.listing()) }); break;
        case 'create': {
          if (opts.code && !who.create) return missing();
          leave(c);
          if (rooms.size >= (opts.code ? 1 : 100)) return send({ t: 'error', msg: 'Server đã đầy phòng' });
          const r = newRoom(newCode(), m.settings);
          rooms.set(r.code, r); c.room = r; r.join(p);
          break;
        }
        case 'join': {
          const r = rooms.get(m.code);
          if (!r) return missing();
          if (r === room) return;
          leave(c);
          if (r.join(p)) c.room = r; else send({ t: 'error', msg: 'Phòng đã đầy' });
          break;
        }
        case 'leave': leave(c); send({ t: 'room', room: null }); break;
        case 'profile': if (room) room.handle(p, m); else { p.name = m.name || p.name; p.skin = m.skin; } break;
        default: room?.handle(p, msg);
      }
    };
    return {
      message(raw) {
        if (c.replaced || !live.has(c)) return;
        const t = Date.now();
        c.heard = t;
        c.budget = Math.min(300, c.budget + (t - c.last) * 0.2); c.last = t;
        if (c.budget < 1) return;
        c.budget--;
        const m = parse(raw);
        if (!m) return;
        try { handle(m); } catch (e) { console.error(e); }
      },
      closed: () => closed(c),
    };
  };

  let acc = 0, swept = 0;
  const advance = (sec: number): void => {
    const wall = Date.now();
    if (wall - swept >= 500) {
      swept = wall;
      // socket chết (mất wifi, máy ngủ) không báo gì: cắt theo độ im lặng
      for (const c of live) if (wall - c.heard > (c.bg ? SILENT_BG : SILENT)) { c.sock!.close(); closed(c); }
    }
    acc += sec;
    if (acc > 10 * def.dt) acc = 10 * def.dt; // không dồn tick khi máy đơ
    while (acc >= def.dt) {
      acc -= def.dt; clock.now += def.dt;
      for (const r of rooms.values()) {
        try { r.tick(); } catch (e) { console.error('Lỗi phòng', r.code, e); r.abort(); }
        if (r.empty) rooms.delete(r.code); // người vắng cuối cùng đã quá hạn
      }
      // Bỏ phiên đã hết hạn giữ chỗ
      for (const [t, s] of sessions) if (!live.has(s) && !s.room?.players.has(s.p.id)) sessions.delete(t);
    }
  };
  /** phòng còn người đang nối, cho trang hub */
  const open = () => def.hidden ? [] : [...rooms.values()]
    .filter((r) => [...r.players.values()].some((p) => !p.bot && !p.awaySince))
    .map((r) => {
      const { code, host, players: _, ...info } = r.listing();
      // bot nhường chỗ cho người thật nên không tính là đầy
      return { game: def.id, code, host, players: [...r.players.values()].filter((p) => !p.bot).length, max: r['rules'].maxPlayers, info };
    });

  /** Bản lưu đủ để mọi người nối lại đúng chỗ sau khi tiến trình khởi động lại. */
  const dump = () => ({
    v: 1 as const, at: Date.now(), clock: clock.now, next: nextPlayerId(),
    rooms: [...rooms.values()].map((r) => ({
      code: r.code, state: r.save(),
      players: [...sessions.values()].filter((s) => s.room === r && r.players.has(s.p.id))
        .map(({ token, p }) => ({ token, uid: p.uid, id: p.id, name: p.name, skin: p.skin })),
    })),
  });
  /** Nạp bản của dump() vào lane còn trống; mọi người ở trạng thái vắng. Hỏng hoặc khác bản thì bỏ. */
  const load = (v: unknown): void => {
    if (rooms.size || !isObj(v) || v.v !== 1 || !num(v.clock) || !num(v.at) || !Array.isArray(v.rooms)) return;
    // cộng thời gian đã trôi: giờ không được chạy lùi so với giờ client đã thấy
    clock.now = Math.max(clock.now, v.clock + Math.max(0, (Date.now() - v.at) / 1000), 1e-3);
    if (num(v.next)) reservePlayerId(v.next - 1);
    for (const x of v.rooms.slice(0, opts.code ? 1 : 100)) {
      try {
        if (!isObj(x) || typeof x.code !== 'string' || !isCode(x.code) || (opts.code && x.code !== opts.code) || !Array.isArray(x.players)) continue;
        const r = newRoom(x.code, {}), held: Conn[] = [];
        for (const q of x.players) {
          const id = isObj(q) ? int(q.id, 1, 1e9) : null;
          if (!isObj(q) || id === null || typeof q.token !== 'string') continue;
          const p: Player = def.player(id, cleanText(q.name, 16) || 'Người chơi', int(q.skin, 0, 15) ?? 0, () => {});
          p.out = null; p.awaySince = clock.now; p.uid = typeof q.uid === 'string' ? q.uid : undefined;
          reservePlayerId(id);
          r.players.set(id, p);
          held.push({ ...conn(null, p), token: q.token, room: r });
        }
        if (!held.length) continue;
        r.restore(x.state);
        rooms.set(r.code, r);
        for (const s of held) sessions.set(s.token, s);
      } catch (e) { console.error('Bỏ bản lưu phòng hỏng', e); }
    }
  };

  return { rooms, connect, advance, open, dump, load, get connections() { return live.size; } };
}
export type Lane = ReturnType<typeof lane>;
