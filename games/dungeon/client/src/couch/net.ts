// Chơi chung một màn hình: luật chạy ngay trong trang, mỗi điện thoại là một kết nối vào lane. Giao diện như Net của core.
import { lane } from '@hub/core/server/lane.ts';
import type { Lane, Link } from '@hub/core/server/lane.ts';
import type { Pad, PadHost } from '@hub/core/pad/screen.ts';
import { makeDungeon } from '../../../server/def.ts';
import type { GameOpts } from '../../../server/game.ts';
import { CLASS_IDS, DEFAULTS, DT, INTERP, MAX_PLAYERS } from '../../../shared/config.ts';
import { BTN, EF, PF, isFate } from '../../../shared/types.ts';
import { lastFate } from '../../../hub/progress.ts';
import { endOf, fallOf, nextChapter } from '../../../shared/chapters.ts';
import type { ClassId, ClientMsg, Fate, ObjDef, RoomInfo, RoomSettings, SelfState, ServerMsg, V2 } from '../../../shared/types.ts';
import type { World } from '../../../shared/world.ts';
import { findUse } from '../use.ts';
import { helpFor } from '../fallen.ts';
import type { Use } from '../use.ts';
import { titles } from '../ui/titles.ts';
import { Drive, PAD } from './drive.ts';
import type { DriveCtx, DriveOut } from './drive.ts';
import { buzzOf, padUi, SEAT_COLORS } from './pads.ts';
import { leash } from './view.ts';

type Snap = Extract<ServerMsg, { t: 's' }>;
type Draft = Extract<ServerMsg, { t: 'draft' }>;
/** thứ main.ts biết mà phòng không biết */
export interface CouchCtx { /** lưới của hành lang chông */ grid?: { room: number; nx: number; nz: number } | null; world: World | null; camYaw: number; aspect: number; objs: Iterable<ObjDef>; /** màn hình lớn đã dựng xong tầng */ live: boolean }

/** giây rớt mạng thì cắt kết nối để phòng coi là người vắng */
const GONE = 5;
const ZOOM_KEY = 'dungeon.couchZoom';
const ALONE: CouchCtx = { world: null, camYaw: Math.PI / 4, aspect: 16 / 9, objs: [], live: false };

export interface Seat {
  readonly pad: number; readonly seat: number; name: string; skin: number; token: string;
  link: Link | null; /** id người chơi trong phòng, 0 = chưa vào */ id: number;
  inbox: string[]; /** snapshot mới nhất chưa đọc: ghế không nuôi màn hình chỉ cần `me` */ raw: string;
  self: SelfState | null; draft: Draft | null; /** ô an toàn riêng của ghế này */ seer: Extract<ServerMsg, { t: 'seer' }> | null; chosen: boolean;
  /** lần gần nhất gặp cọp theo hồ sơ trên chính điện thoại này; thiếu thì dùng hồ sơ của máy làm màn hình */ fate?: Fate;
  drive: Drive; ring: DriveOut['ring']; q: number; lost: number; hurtAt: number; use: Use | null;
  /** lúc đánh thường gần nhất, để đánh dấu con đang bị ngắm */ struck: number;
  /** đang gục, hồn ma hay bị nhốt; hết thì chỉ chỗ */ hidden: boolean;
  /** bị dây ghì ở mép; không đẩy cần */ blocked: boolean; /** lần cuối bị ghì (giây) */ blockedAt: number; idle: boolean;
}

export class CouchNet {
  readonly token = 'couch-screen'.padEnd(20, '0'); readonly ping = 0;
  onMsg: (m: ServerMsg) => void = () => {}; onState: (up: boolean) => void = () => {}; onTaken: () => void = () => {};
  paused = false;
  /** đổi thứ hiện trên màn hình lớn (người, mã phòng) */ onChange: () => void = () => {};
  /** mức xa gần của camera: 0 Gần, 1 Vừa, 2 Xa */
  zoom = 1;
  setZoom(z: number): void {
    this.zoom = Math.min(2, Math.max(0, z));
    try { localStorage.setItem(ZOOM_KEY, String(this.zoom)); } catch { /* bị chặn thì thôi nhớ */ }
  }
  /** chỉ chỗ một người trên màn hình lớn */ onWhere: (id: number) => void = () => {};
  ctx: () => CouchCtx = () => ALONE;
  host: PadHost | null = null;
  readonly seats = new Map<number, Seat>();
  info: RoomInfo | null = null;
  /** mức khó và chương: chọn được từ lúc chưa ai vào, tạo phòng thì áp; có phòng rồi thì theo phòng */
  settings: RoomSettings = { ...DEFAULTS };
  private lane: Lane | null = null;
  private feed: Seat | null = null;
  /** snapshot gần nhất của ghế nuôi màn hình */ snap: Snap | null = null;
  private acc = 0; private now = 0; private beat = 0;
  private lagged = 0; private tug = 0; private floorKey = ''; private told = false; private sentSafe = ''; private win = false; private next = false; private end: ReturnType<typeof endOf>; private given = new Map<number, string>();
  /** lúc gần nhất có ai lăn né: cũng là nút bỏ qua cảnh */ private rolled = -9;
  get skipping(): boolean { return this.now - this.rolled < 0.2; }
  private openHost: () => PadHost; private opts: GameOpts;

  constructor(openHost: () => PadHost, opts: GameOpts = {}) { this.openHost = openHost; this.opts = opts; }
  get on(): boolean { return !!this.lane; }
  get time(): number { return this.now + this.acc; }
  /** Remotes lùi INTERP giây: bù lại để chỉ còn trễ đúng một tick, nội suy giữa hai tick gần nhất */
  get view(): number { return this.now - DT + this.acc + INTERP; }

  open(): void {
    this.close();
    try { const z = localStorage.getItem(ZOOM_KEY); if (z !== null) this.zoom = Math.min(2, Math.max(0, Number(z) || 0)); } catch { /* không đọc được thì để Vừa */ }
    this.lane = lane(makeDungeon({ ...this.opts, couch: true }));
    this.host = this.openHost();
    this.host.onChange = () => { this.sync(); this.onChange(); };
    this.host.onMsg = (pad, m) => this.padMsg(pad.id, m as { t: string; id?: unknown });
    this.sync();
  }
  follow(): void {}
  close(): void {
    for (const s of this.seats.values()) s.link?.closed();
    this.host?.close();
    this.seats.clear(); this.lane = null; this.host = null; this.feed = null; this.info = null; this.snap = null;
    this.acc = this.now = this.lagged = this.tug = 0; this.paused = false; this.floorKey = ''; this.told = false; this.sentSafe = ''; this.settings = { ...DEFAULTS };
  }
  /** lệnh từ chuột trên màn hình lớn: đi bằng ghế chủ phòng */
  send(m: ClientMsg): void {
    // chưa có phòng thì nhớ lại, có phòng thì server trả bản mới về qua tin `room`
    if (m.t === 'settings' && !this.info) { Object.assign(this.settings, m.settings); return; }
    const all = [...this.seats.values()], s = all.find((x) => x.link && x.id === this.info?.host) ?? all.find((x) => x.link);
    if (s) this.to(s, m);
  }
  private to(s: Seat, m: ClientMsg): void { s.link?.message(JSON.stringify(m)); this.drain(s); }

  // ── Ghế ──
  private connect(s: Seat): void {
    s.link = this.lane!.connect({ send: (x) => { if (x.startsWith('{"t":"s",')) s.raw = x; else s.inbox.push(x); }, close: () => {}, open: true, backlog: () => 0 });
    this.to(s, { t: 'hello', name: s.name, skin: s.skin, token: s.token });
  }
  private unseat(s: Seat): void {
    if (!s.link) this.connect(s);
    this.to(s, { t: 'leave' });
    s.link!.closed(); s.link = null;
    this.seats.delete(s.pad);
    if (this.feed === s) this.feed = null;
    if (!this.seats.size && this.info) { this.info = null; this.snap = null; this.floorKey = ''; this.onMsg({ t: 'room', room: null }); }
  }
  /** xếp ghế cho điện thoại mới, bỏ ghế của điện thoại đã rời */
  private sync(): void {
    const pads = this.host!.pads;
    for (const s of [...this.seats.values()]) if (!pads.has(s.pad)) this.unseat(s);
    for (const p of pads.values()) {
      const old = this.seats.get(p.id);
      if (old) { old.name = p.name; old.skin = p.skin; continue; }
      if (p.route === null) continue;
      if (this.seats.size >= MAX_PLAYERS) { p.show({ v: 'note', theme: { bg: '#1b1230', zone: '#2a1d47', well: '#3b2a61', me: '#9a6cf0' }, title: 'Phòng đủ 4 người', text: 'Chờ có người rời' }); continue; }
      const used = new Set([...this.seats.values()].map((s) => s.seat));
      const s: Seat = { pad: p.id, seat: [0, 1, 2, 3].find((i) => !used.has(i))!, name: p.name, skin: p.skin, token: `couch-${p.id}-`.padEnd(20, '0'), link: null, id: 0, inbox: [], raw: '', self: null, draft: null, seer: null, chosen: false, drive: new Drive(), ring: null, q: 0, lost: 0, hurtAt: -9, use: null, struck: -9, hidden: true, blocked: false, blockedAt: -9, idle: true };
      this.seats.set(p.id, s);
      this.connect(s);
      p.send({ t: 'card?', ...{ game: 'dungeon' } });
    }
  }
  /** màu ghế theo id người chơi trong phòng */
  colorOf(id: number): string | undefined { for (const s of this.seats.values()) if (s.id === id) return SEAT_COLORS[s.seat]; return undefined; }

  /** con mà người này đang đánh */
  targetOf(s: Seat): V2 | null {
    if (!s.drive.target || this.now - s.struck > 0.6) return null;
    const e = this.snap?.e.find((x) => x[0] === s.drive.target);
    return e ? { x: e[2], z: e[3] } : null;
  }
  /** hạn chọn phép (giờ phòng) */
  get draftEnds(): number { for (const s of this.seats.values()) if (s.draft) return s.draft.ends; return 0; }
  picked(id: number): boolean { for (const s of this.seats.values()) if (s.id === id) return !!s.draft?.done.includes(id); return false; }

  private enter(s: Seat): void { this.to(s, this.info ? { t: 'join', code: this.info.code } : { t: 'create', settings: this.settings }); this.owe(s); }
  /** báo số phận con cọp của người này cho phòng, giữ nguyên tướng */
  private owe(s: Seat): void {
    const c = this.info?.players.find((p) => p.id === s.id)?.cls, fate = s.fate ?? lastFate();
    if (c && fate) this.to(s, { t: 'cls', c, fate });
  }
  private drain(s: Seat): void {
    while (s.inbox.length) this.receive(s, JSON.parse(s.inbox.shift()!) as ServerMsg);
  }
  private receive(s: Seat, m: ServerMsg): void {
    if (m.t === 'welcome') { s.id = m.id; s.q = 0; if (!m.resumed) this.enter(s); return; }
    if (m.t === 'error') { if (this.info && !this.lane!.rooms.has(this.info.code)) { this.info = null; this.enter(s); } return; }
    if (m.t === 'mind' || m.t === 'chat') return;
    if (m.t === 'seer') { s.seer = m.safe ? m : null; return this.shared(m.room); }
    if (m.t === 'room' && !m.room) return;
    if (m.t === 'room') { this.info = m.room; this.settings = { ...m.room!.settings }; }
    if (m.t === 'draft') s.draft = m;
    if (this.feed && !this.feed.link) this.feed = null;
    this.feed ??= s;
    if (this.feed !== s) return;
    if (m.t === 'room') {
      if (m.room!.phase === 'lobby') { this.floorKey = ''; this.told = false; this.snap = null; }
      this.onMsg(m); this.onChange();
    } else if (m.t === 'floor') {
      const key = `${m.ch}:${m.n}:${m.seed}:${m.size}`;
      this.now = m.now;
      if (key !== this.floorKey) { this.floorKey = key; this.told = false; this.snap = null; this.sentSafe = ''; for (const x of this.seats.values()) { x.draft = null; x.self = null; x.seer = null; x.raw = ''; x.hidden = true; } this.onMsg(m); }
    } else if (m.t === 'draft') {
      this.floorKey = '';
      // màn hình lớn không được lộ ai được mời gì
      this.onMsg({ t: 'draft', list: [], ends: m.ends, done: m.done });
    } else if (m.t === 'over') { if (!this.told) { this.told = true; this.win = m.win; this.next = m.win && !!nextChapter(m.chapter); this.end = endOf(m); this.given = titles(m.stats, m.win, fallOf(m)); this.onMsg(m); } }
  }
  /** đang đứng ở bàn thờ và còn người khác để chỉ đường: ô an toàn chỉ hiện trên điện thoại người đó */
  private secret(s: Seat): boolean { return !!s.seer?.altar && this.seats.size > 1; }
  /** tên người đang thấy đường */
  get seeing(): string | null { for (const s of this.seats.values()) if (this.secret(s)) return s.name; return null; }
  /** phần màn hình lớn được thấy: gộp những gì không riêng tư (trị liệu soi, chơi một mình, gợi ý) */
  private shared(room: number): void {
    const safe = new Set<number>();
    for (const s of this.seats.values()) if (!this.secret(s)) for (const i of s.seer?.safe ?? []) safe.add(i);
    const list = [...safe].sort((a, b) => a - b), key = list.join();
    if (key === this.sentSafe) return;
    this.sentSafe = key;
    this.onMsg({ t: 'seer', room, safe: list.length ? list : null });
  }
  private padMsg(pad: number, m: { t: string; id?: unknown; card?: unknown }): void {
    const s = this.seats.get(pad);
    if (s && m.t === 'card') { const fate = (m.card as { fate?: unknown } | null | undefined)?.fate; if (isFate(fate)) { s.fate = fate; this.owe(s); } return; }
    if (!s || m.t !== 'pick' || typeof m.id !== 'string') return;
    if (this.info?.phase === 'lobby') {
      if (!CLASS_IDS.includes(m.id as ClassId)) return;
      s.chosen = true;
      this.to(s, { t: 'cls', c: m.id as ClassId });
    } else if (this.info?.phase === 'draft') this.to(s, { t: 'pick', i: Number(m.id) });
    this.onChange();
  }

  // ── Vòng lặp ──
  /** Gọi mỗi khung, trước khi đọc time. Mỗi tick: đọc tay cầm, gửi đúng một input mỗi ghế, chạy một bước. */
  tick(dt: number): void {
    if (!this.lane) return;
    // lane cắt người im quá 8 giây: báo còn sống, kể cả lúc tab vừa hiện lại
    if ((this.beat -= dt) <= 0 || dt > 0.09) { this.beat = 1; for (const s of this.seats.values()) if (s.link) this.to(s, { t: 'ping', c: 0 }); }
    for (this.acc += Math.min(dt, 0.1); this.acc >= DT - 1e-9 && this.lane; this.acc -= DT) this.step();
    for (const s of this.seats.values()) this.show(s);
  }
  private step(): void {
    const c = this.ctx();
    for (const s of this.seats.values()) {
      const pad = this.host!.pads.get(s.pad);
      if (!pad) continue;
      if (pad.route === null) {
        if (!s.lost) { s.drive.reset(pad.view); pad.view.clear(); s.ring = null; }
        s.lost += DT;
        if (s.lost >= GONE && s.link) { s.link.closed(); s.link = null; if (this.feed === s) this.feed = null; }
      } else { s.lost = 0; if (!s.link) this.connect(s); }
      if (s.link) this.input(s, pad, c);
    }
    if (this.paused) return;
    this.gather();
    this.lane!.advance(DT);
    for (const s of [...this.seats.values()]) this.drain(s);
    this.read();
  }
  /** Nhóm muốn đi tiếp mà một người đứng yên tụt ở mép (thường là kẹt sau tường): quá 2,5 giây và quanh đó không có quái thì đưa về cạnh nhóm. */
  private gather(): void {
    const all = [...this.seats.values()], lead = all.find((s) => s.blocked), snap = this.snap;
    const at = (s: Seat) => snap?.p.find((p) => p.id === s.id);
    const a = lead && at(lead);
    let far: Seat | null = null, best = 0;
    if (a) for (const s of all) {
      const p = at(s);
      if (s === lead || !s.idle || !p || p.ho || p.re || p.st & (PF.DOWN | PF.GHOST | PF.AWAY)) continue;
      const d = Math.hypot(p.x - a.x, p.z - a.z);
      if (d > best && !snap!.e.some((e) => Math.hypot(e[2] - p.x, e[3] - p.z) < 6)) { best = d; far = s; }
    }
    this.lagged = far ? this.lagged + DT : 0;
    if (far && this.lagged >= 2.5) { this.lagged = 0; this.bring(far, a!); }
    this.untangle();
  }
  /** Cả hai bên cùng đẩy ra nên không ai đứng yên (người lẻ phải vòng qua tường, nhóm thì đi tiếp): giằng co 4 giây thì đưa người lẻ về nhóm. Hai người thì không biết ai là nhóm, để họ tự gọi nhau. */
  private untangle(): void {
    const snap = this.snap, recent = (s: Seat) => this.now - s.blockedAt < 1;
    const on = [...this.seats.values()].flatMap((s) => { const p = snap?.p.find((q) => q.id === s.id); return p && !p.ho && !p.re && !(p.st & (PF.DOWN | PF.GHOST | PF.AWAY)) ? [{ s, p }] : []; });
    let lone: { s: Seat; p: V2; to: V2; d: number } | null = null;
    if (on.length > 2) for (const { s, p } of on) {
      const [to, d] = on.filter((o) => o.s !== s).map((o): [V2, number] => [o.p, Math.hypot(o.p.x - p.x, o.p.z - p.z)]).sort((x, y) => x[1] - y[1])[0];
      if (!lone || d > lone.d) lone = { s, p, to, d };
    }
    const pulling = lone && lone.d > 8 && recent(lone.s) && on.some((o) => o.s !== lone!.s && recent(o.s)) && !snap!.e.some((e) => Math.hypot(e[2] - lone!.p.x, e[3] - lone!.p.z) < 6);
    this.tug = pulling ? this.tug + DT : 0;
    if (pulling && this.tug >= 4) { this.tug = 0; this.bring(lone!.s, lone!.to); }
  }
  private bring(far: Seat, a: V2): void {
    const who = this.lane!.rooms.get(this.info!.code)!.players.get(far.id) as unknown as { m: { x: number; z: number; vx: number; vz: number } };
    who.m.x = a.x; who.m.z = a.z; who.m.vx = who.m.vz = 0;
    this.onWhere(far.id);
  }
  private input(s: Seat, pad: Pad, c: CouchCtx): void {
    const view = pad.view, phase = this.info?.phase, press = (i: number) => { let n = false; while (view.takePress(i)) n = true; return n; };
    if (phase === 'floor' && press(PAD.menu)) { this.paused = !this.paused; this.onChange(); }
    if (phase !== 'floor' || this.paused) {
      const go = press(PAD.go), alt = press(PAD.alt);
      if (this.paused) [PAD.b, PAD.q, PAD.r].forEach((n, z) => { if (press(n)) this.setZoom(z); });
      if (this.paused) { if (go || alt) { this.paused = false; if (alt) this.send({ t: 'stop' }); this.onChange(); } }
      else if (phase === 'lobby') {
        if (go) { if (s.id === this.info!.host) this.to(s, { t: 'start' }); else this.to(s, { t: 'ready', on: !this.info!.players.find((p) => p.id === s.id)?.ready }); }
        if (alt) s.chosen = false;
      } else if (phase === 'over') {
        // server chỉ nghe chủ phòng
        if (go) this.to(s, { t: this.next && s.id === this.info!.host ? 'next' : 'again' });
        else if (alt && this.next) this.to(s, { t: 'again' });
      }
      s.drive.reset(view); s.ring = null;
      return;
    }
    press(PAD.go); press(PAD.alt);
    if (press(PAD.where)) this.onWhere(s.id);
    const snap = this.snap, me = snap?.p.find((p) => p.id === s.id);
    if (!c.live || !c.world || !snap || !me) { s.drive.reset(view); s.ring = null; return; }
    const self: DriveCtx = { self: me, players: snap.p, foes: snap.e, world: c.world, camYaw: c.camYaw, objs: c.objs, rolling: snap.ball?.[0], vote: this.voting, ready: (k) => this.now >= (s.self?.cd[k] ?? 0) };
    if (view.held(PAD.act)) self.grab = this.grabAt(me, c);
    const out = s.drive.step(view, self);
    s.ring = out.ring;
    if (out.i.b & BTN.A) s.struck = this.now;
    if (out.i.b & BTN.DASH) this.rolled = this.now;
    // người đang ở cõi chung và không bị giữ mới neo camera
    if (!me.ho && !me.re) {
      const others: V2[] = snap.p.filter((p) => p.id !== me.id && !p.ho && !p.re && !(p.st & PF.AWAY));
      const move = leash(me, others, { x: out.i.mx, z: out.i.mz }, c.camYaw, c.aspect);
      // bị dây ghì gần như đứng hẳn: ghi lại để đưa người tụt lại về
      s.blocked = Math.hypot(out.i.mx, out.i.mz) > 0.3 && Math.hypot(move.x, move.z) < Math.hypot(out.i.mx, out.i.mz) * 0.4;
      if (s.blocked) s.blockedAt = this.now;
      s.idle = Math.hypot(out.i.mx, out.i.mz) < 0.3;
      out.i.mx = move.x; out.i.mz = move.z;
    }
    this.to(s, { t: 'in', i: [{ q: ++s.q, ...out.i }] });
  }
  /** cọp đã quỵ, chờ nhóm chọn */
  private get voting(): boolean { return !!this.snap?.e.some((e) => e[6] & EF.FELLED); }
  private grabAt(me: V2, c: CouchCtx): V2 | null {
    let best: V2 | null = null, bd = 2.2;
    for (const o of c.objs) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < bd && (o.kind === 'crate' || o.kind === 'oil' || o.kind === 'barrel' || o.kind === 'lantern') && o.st === 0) { bd = d; best = o; } }
    return best;
  }
  /** đọc snapshot vừa tới: ghế nuôi màn hình đưa cho main.ts và rung, ghế khác chỉ giữ phần riêng */
  private read(): void {
    for (const s of this.seats.values()) {
      if (!s.raw) continue;
      if (s === this.feed) {
        const m = JSON.parse(s.raw) as Snap;
        s.raw = ''; s.self = m.me; this.snap = m; this.now = m.now;
        this.onMsg(m);
        // mới vào tầng, sống lại hay ra khỏi quan tài: chỉ chỗ
        for (const x of this.seats.values()) {
          const p = m.p.find((q) => q.id === x.id);
          if (!p) continue;
          const hidden = !!(p.st & (PF.DOWN | PF.GHOST)) || !!p.ho;
          if (x.hidden && !hidden) this.onWhere(x.id);
          x.hidden = hidden;
        }
        for (const e of m.ev ?? []) {
          const b = buzzOf(e);
          if (!b) continue;
          for (const x of this.seats.values()) if (x.id === b.id) { if (e.k === 'hurt') x.hurtAt = this.now; this.host!.pads.get(x.pad)?.send({ t: 'buzz', ...{ kind: b.kind } }); }
        }
      }
    }
  }
  private show(s: Seat): void {
    const pad = this.host?.pads.get(s.pad);
    if (!pad || !this.info) return;
    const info = this.info, p = info.players.find((x) => x.id === s.id), c = this.ctx(), me = this.snap?.p.find((x) => x.id === s.id);
    // phần riêng của ghế không nuôi màn hình: đọc một lần mỗi khung
    if (s.raw) { s.self = (JSON.parse(s.raw) as Snap).me; s.raw = ''; }
    const had = s.use;
    const todo = info.phase === 'floor' && me ? findUse(me, me, this.snap!.p, c.objs, (id) => info.players.find((x) => x.id === id)?.name ?? 'Đồng đội') : null;
    // phiếu có nút riêng trên điện thoại
    s.use = todo && todo.obj?.kind !== 'bone' && todo.obj?.kind !== 'blade' ? todo : null;
    // việc mới hiện ra: rung nhẹ cho biết
    if (s.use && !had) pad.send({ t: 'buzz', ...{ kind: 'tick' } });
    const g = c.grid, grid = g && this.secret(s) && s.seer!.room === g.room ? { cols: g.nx, rows: g.nz, on: s.seer!.safe!, turn: Math.round((c.camYaw * 180) / Math.PI) } : undefined;
    const d = s.draft;
    pad.show(padUi({
      seat: s.seat, zoom: this.zoom, name: s.name, phase: info.phase, host: s.id === info.host, paused: this.paused, chosen: s.chosen, cls: p?.cls ?? 'warrior', ready: !!p?.ready,
      s: me, self: s.self, now: this.time, hurt: this.time - s.hurtAt < 0.45, lone: !helpFor(s.id, this.snap?.p ?? []), use: s.use?.text, wait: s.use?.wait, chop: s.drive.chop, vote: info.phase === 'floor' && this.voting, win: this.win, next: this.next, end: this.end, grid, title: this.given.get(s.id),
      draft: d && { list: d.list, whisper: d.whisper, done: d.done.includes(s.id) },
    }));
  }
}
