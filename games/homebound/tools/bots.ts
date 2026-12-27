// Bot chơi trọn hành trình bằng đúng đường của người chơi: chỉ gửi Input và tin item, craft, toss, skip; chỉ nhìn thứ client cũng thấy
// (CampState, snapshot, bản đồ, sự kiện). Việc cần làm lấy từ goal(), phím E từ useTarget(). Dùng cho sim.ts và test.
import { rng } from '@hub/core/math.ts';
import { newPlayerId } from '@hub/core/server/player.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import { BODY, BOSS, CORE, DT, FLY, MOVE } from '../shared/config.ts';
import { itemIndex, NODES, SITES, TOOLS } from '../shared/data.ts';
import type { MapData } from '../shared/map.ts';
import { POD, ROOMS } from '../shared/ship.ts';
import type { ShipMap } from '../shared/ship.ts';
import { built, dynamicSolids } from '../shared/state.ts';
import { goal } from '../shared/story.ts';
import { BTN, F } from '../shared/types.ts';
import type { GameEvent, Input, V2, V3 } from '../shared/types.ts';

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** phản xạ của bot thạo */
const REACT = 0.25;
/** người thường: phản xạ trong khoảng này, bỏ lỡ đòn báo trước, bắn trượt, tỉ lệ quãng đường có chạy */
const HUMAN = { react: [0.45, 0.7], miss: 0.35, whiff: 0.3, run: 0.6, see: 30, pack: 3, air: 35 };

// ── tìm đường: A* trên lưới ô, lối mòn rẻ hơn ──
class Grid {
  private n: number; private cell: number; private min: number;
  private base: Uint8Array; private blocked: Uint8Array; private cost: Float32Array;
  private g: Float32Array; private from: Int32Array; private seen: Int32Array; private run = 0;
  private key = '';
  constructor(map: MapData) {
    const ship = map.place === 'ship';
    this.cell = ship ? 0.4 : 1;
    this.min = ship ? -22 : -map.radius;
    this.n = Math.ceil(-this.min * 2 / this.cell);
    const size = this.n * this.n;
    this.base = new Uint8Array(size); this.cost = new Float32Array(size).fill(1);
    this.g = new Float32Array(size); this.from = new Int32Array(size); this.seen = new Int32Array(size);
    if (!ship) {
      const h = map.height;
      for (let i = 0; i < size; i++) {
        const { x, z } = this.at(i);
        if (Math.hypot(x, z) > map.rim - 1 || Math.hypot(h(x + 0.5, z) - h(x - 0.5, z), h(x, z + 0.5) - h(x, z - 0.5)) > MOVE.steep * 0.85) this.base[i] = 1;
        this.cost[i] = map.pathDist(x, z) < 2 ? 1 : 1.3;
      }
    }
    for (const s of map.solids) this.disc(this.base, s.x, s.z, s.r + 0.35);
    for (const w of map.walls) this.fill(this.base, w.x, w.z, w.hx + 0.34, w.hz + 0.34, () => true);
    this.blocked = this.base.slice();
  }
  private at(i: number): V2 { return { x: this.min + ((i % this.n) + 0.5) * this.cell, z: this.min + (Math.floor(i / this.n) + 0.5) * this.cell }; }
  private idx(x: number, z: number): number {
    const c = (v: number) => Math.min(this.n - 1, Math.max(0, Math.floor((v - this.min) / this.cell)));
    return c(z) * this.n + c(x);
  }
  private fill(to: Uint8Array, x: number, z: number, hx: number, hz: number, inside: (p: V2) => boolean): void {
    for (let a = x - hx; a <= x + hx + this.cell; a += this.cell)
      for (let b = z - hz; b <= z + hz + this.cell; b += this.cell) {
        const i = this.idx(a, b), p = this.at(i);
        if (Math.abs(p.x - x) <= hx && Math.abs(p.z - z) <= hz && inside(p)) to[i] = 1;
      }
  }
  private disc(to: Uint8Array, x: number, z: number, r: number): void { this.fill(to, x, z, r, r, (p) => Math.hypot(p.x - x, p.z - z) <= r); }
  /** vật cản đổi theo trạng thái (công trình, đá chắn) */
  update(map: MapData, key: string, list: () => readonly { x: number; z: number; r: number }[]): void {
    if (key === this.key) return;
    this.key = key; this.blocked.set(this.base);
    if (map.place === 'reu') for (const s of list()) this.disc(this.blocked, s.x, s.z, s.r + 0.35);
  }
  /** các mốc từ `a` tới khi cách `b` không quá `reach`; không tới được thì tới ô gần nhất */
  find(a: V2, b: V2, reach: number): V2[] {
    const n = this.n, start = this.idx(a.x, a.z), tag = ++this.run, heap: [number, number][] = [[0, start]];
    const push = (f: number, i: number) => {
      let k = heap.push([f, i]) - 1;
      while (k && heap[(k - 1) >> 1][0] > f) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; }
      heap[k] = [f, i];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        let k = 0;
        for (;;) {
          let c = k * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[k] = heap[c]; k = c;
        }
        heap[k] = last;
      }
      return top;
    };
    this.seen[start] = tag; this.g[start] = 0; this.from[start] = -1;
    let best = start, near = Infinity;
    for (let steps = 0; heap.length && steps < n * n; steps++) {
      const [f, i] = pop(), p = this.at(i), d = dist(p, b);
      if (f > this.g[i] + d / this.cell * 1.001 + 1e-3) continue;
      if (d < near) { near = d; best = i; }
      if (d <= reach) break;
      const x = i % n, z = (i - x) / n;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const u = x + dx, v = z + dz, j = v * n + u;
        if ((!dx && !dz) || u < 0 || v < 0 || u >= n || v >= n) continue;
        // đang đứng trong chỗ cấm (trên mai rùa, sát vật) thì vẫn được đi ra, đắt hơn
        if (this.blocked[j] && !this.blocked[i]) continue;
        const g = this.g[i] + (dx && dz ? 1.414 : 1) * this.cost[j] * (this.blocked[j] ? 20 : 1);
        if (this.seen[j] === tag && g >= this.g[j]) continue;
        this.seen[j] = tag; this.g[j] = g; this.from[j] = i;
        push(g + dist(this.at(j), b) / this.cell, j);
      }
    }
    const out: V2[] = [];
    for (let i = best; i >= 0; i = this.from[i]) out.push(this.at(i));
    return out.reverse();
  }
}

// ── phòng ──
export interface Result {
  size: number; seed: number; done: boolean; minutes: number; days: number;
  downs: { foe: number; o2: number; fire: number }; crates: number; kills: number; /** phút người chơi đứng không, trung bình mỗi người */ idle: number;
  /** phần giờ đứng đào, 0..1 */ dig: number; storms: number; raids: number;
  /** phút tới từng chặng */ marks: Record<string, number>; /** giây của đợt quái cuối */ final: number; /** kẹt ở đâu khi hết giờ */ stuck: string;
}

interface Bot {
  p: Player; q: number; rank: number;
  path: V2[]; to: V2 | null; repath: number; jam: number; side: number; lx: number; lz: number; walking: boolean;
  /** con đang nhắm và đã thấy bao lâu */ foe: number; seen: number;
  /** đang né đòn: từ giờ, tới giờ, hướng */ dodge: { at: number; until: number; x: number; z: number; jump: boolean } | null;
  breathe: boolean; job: string;
  rand: () => number; /** đứng đọc, nhìn quanh tới giờ này */ pause: number; task: string;
  /** phát đạn đang tính: tới giờ, lệch bao nhiêu */ aim: { until: number; off: number }; /** đang chạy hay đi, tới giờ */ gait: { until: number; run: boolean };
  /** đang dò tới điểm thứ mấy */ roam: number; /** đã mở bảng ở bàn chế tạo */ opened: boolean;
  /** đống đồ rơi đang đuổi theo, và những đống đã bỏ */ chase: { id: number; at: number }; skipped: Set<number>;
}

export function setup(size: number, seed: number, human = false) {
  const clock = { now: 1 }, room = new Room('TEST', clock, seed, size === 1 ? { solo: true } : {}), events: GameEvent[] = [];
  const players = Array.from({ length: size }, (_, i) => {
    const p = new Player(newPlayerId(), `bot${i + 1}`, i, false);
    room.join(p);
    return p;
  });
  const bots: Bot[] = players.map((p, rank) => ({ p, q: 0, rank, path: [], to: null, repath: 0, jam: 0, side: rank % 2 ? -1 : 1, lx: 0, lz: 0, walking: false, foe: 0, seen: 0, dodge: null, breathe: false, job: '',
    rand: rng(seed * 31 + rank * 7919 + 1), pause: 0, task: '', aim: { until: 0, off: 0 }, gait: { until: 0, run: true }, roam: rank, opened: false, chase: { id: 0, at: 0 }, skipped: new Set<number>() }));
  const t = { human, known: new Set<number>(), clock, room, game: room.game, players, bots, events, grids: new Map<MapData, Grid>(), tick: () => { clock.now += DT; room.tick(); } };
  // không ai nối thật nên đọc sự kiện ngay tại nguồn
  const ev = room.game.ev.bind(room.game);
  room.game.ev = (e) => { events.push(e); ev(e); react(t, e); };
  return t;
}
type Sim = ReturnType<typeof setup>;

/** thấy đòn báo trước thì sau một nhịp phản xạ mới né */
function react(t: Sim, e: GameEvent): void {
  if (e.e !== 'foeTele' && e.e !== 'slam' && e.e !== 'spit') return;
  const f = t.game.foes.list.find((q) => q.id === e.id);
  for (const b of t.bots) {
    const m = b.p.m;
    if (t.human && b.rand() < HUMAN.miss) continue;
    const slow = t.human ? HUMAN.react[0] + b.rand() * (HUMAN.react[1] - HUMAN.react[0]) : REACT, at = t.clock.now + slow;
    if (e.e === 'spit') {
      const d = dist(m, e.to);
      if (d <= FLY.splash + 0.5) b.dodge = { at, until: at + e.for, x: (m.x - e.to.x) / (d || 1) || 1, z: (m.z - e.to.z) / (d || 1), jump: false };
    } else if (f) {
      const d = dist(m, f);
      if (e.e === 'slam') { if (d <= e.r + 0.5) b.dodge = { at: t.clock.now + Math.max(slow, e.for - 0.3), until: t.clock.now + e.for + 0.1, x: 0, z: 0, jump: true }; }
      else if (d <= (f.k === 3 ? BOSS.reach + 2 : 5)) b.dodge = { at, until: at + e.for + 0.1, x: (-(m.z - f.z) / (d || 1)) * b.side, z: ((m.x - f.x) / (d || 1)) * b.side, jump: false };
    }
  }
}

export function think(t: Sim, b: Bot): Input {
  const { game } = t, p = b.p, m = p.m, now = t.clock.now, w = game.world, map = w.map, s = game.camp.s;
  const i: Input = { q: ++b.q, b: 0, mx: 0, mz: 0, yaw: m.yaw, pit: 0, v: now - 0.1 };
  const moved = Math.hypot(m.x - b.lx, m.z - b.lz);
  b.lx = m.x; b.lz = m.z;
  b.jam = b.walking && moved < 0.012 ? b.jam + DT : Math.max(0, b.jam - DT / 2);
  b.walking = false;
  if (p.down || game.cine) { b.path = []; b.to = null; return i; }

  let grid = t.grids.get(map);
  if (!grid) t.grids.set(map, (grid = new Grid(map)));
  const tap = () => { if (!(p.held & BTN.USE)) i.b |= BTN.USE; };
  const hold = () => { i.b |= BTN.USE; };
  /** đi thẳng về một điểm, không tìm đường */
  const steer = (to: V2) => { const d = dist(m, to) || 1; i.mx = (to.x - m.x) / d; i.mz = (to.z - m.z) / d; b.walking = true; };
  /** người thường: chỉ chạy một phần quãng đường */
  const running = () => {
    if (!t.human) return true;
    if (now >= b.gait.until) b.gait = { until: now + 3, run: b.rand() < HUMAN.run };
    return b.gait.run;
  };
  const go = (to: V2, stop = 0.6, run = true) => {
    if (dist(m, to) <= stop) return true;
    grid!.update(map, `${s.rocks}|${s.sites.map((q) => q.done).join('')}`, () => dynamicSolids(map, s));
    if (!b.to || dist(b.to, to) > 1.5 || now >= b.repath || !b.path.length) { b.to = { x: to.x, z: to.z }; b.repath = now + 2 + b.rank * 0.13; b.path = grid!.find(m, to, Math.max(0.6, stop - 0.2)); }
    const skip = map.place === 'ship' ? 0.3 : 0.8;
    while (b.path.length > 1 && dist(m, b.path[0]) < skip) b.path.shift();
    // ô cuối là chỗ gần nhất đứng được: từ đó bước thẳng tới đích
    steer(b.path.length > 1 ? b.path[0] : to);
    if (run && dist(m, to) > 5 && running()) i.b |= BTN.RUN;
    return false;
  };

  const mates = game.players().filter((q) => q !== p);
  const foes = game.foes.list.filter((f) => f.st !== 5);
  const from = { x: m.x, y: m.y + BODY.muzzle, z: m.z };
  const aimAt = (f: V3 & { k: number }) => {
    const y = f.y + game.foes.size(f as never).h / 2, dx = f.x - m.x, dy = y - from.y, dz = f.z - m.z, l = Math.hypot(dx, dy, dz) || 1;
    return { dx, dy, dz, l, clear: w.rayGround(from, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 0.8 };
  };
  const load = game.loads.find((l) => l.holds(p.id));
  const carried = game.loads.find((l) => !l.docked && l.a);
  const crate = s.ship?.crates.findIndex((c) => c.by === p.id) ?? -1;

  // ── quái ──
  let foe: (typeof foes)[number] | null = null, near = 16;
  for (const f of foes) {
    const d = dist(m, f);
    if (d < near && aimAt(f).clear) { near = d; foe = f; }
  }
  if (!foe || foe.id !== b.foe) { b.foe = foe?.id ?? 0; b.seen = 0; } else b.seen += DT;
  const threat = !!foe && near < (foe.k === 2 ? 16 : 12);
  const shoot = () => {
    if (!foe || !threat || b.seen < REACT || crate >= 0 || game.held(p) || p.act) return;
    const at = game.foes.past(foe, i.v), y = at.y + game.foes.size(foe).h / 2;
    // tay người: lệch ngắm đổi 4 lần mỗi giây; người thường thì một phần phát đi hẳn ra ngoài
    if (now >= b.aim.until) b.aim = { until: now + 0.25, off: t.human && b.rand() < HUMAN.whiff ? (b.rand() < 0.5 ? -0.3 : 0.3) : (b.rand() - 0.5) * 0.07 };
    const off = b.aim.off;
    i.yaw = Math.atan2(at.x - m.x, at.z - m.z) + off; i.pit = Math.atan2(y - from.y, dist(m, at)) + off * 0.4;
    i.b |= BTN.FIRE;
  };
  const finish = () => {
    // đang đọc chữ, nhìn quanh: đứng yên, không bấm gì ngoài bắn
    if (now < b.pause && !m.air) { i.mx = i.mz = 0; i.b &= BTN.FIRE; b.walking = false; }
    const d = b.dodge;
    if (d && now >= d.until) b.dodge = null;
    else if (d && now >= d.at) {
      if (d.jump) i.b |= BTN.JUMP; else { i.mx = d.x; i.mz = d.z; i.b = (i.b | BTN.RUN) & ~BTN.USE; }
    }
    if ((i.mx || i.mz) && b.jam > 0.6) {
      if (b.jam > 1.4) { b.jam = 0.2; b.side = -b.side; b.path = []; }
      const a = Math.atan2(i.mx, i.mz) + (b.side * Math.PI) / 2.4;
      i.mx = Math.sin(a); i.mz = Math.cos(a); i.b |= BTN.JUMP;
    }
    const l = Math.hypot(i.mx, i.mz);
    if (l > 1) { i.mx /= l; i.mz /= l; }
    return i;
  };

  // ── trong tàu ──
  if (map.place === 'ship') {
    const sm = map as ShipMap, ship = s.ship;
    if (!ship) return i;
    const late = ship.until - now < 22, t0 = game.target(p);
    if (crate >= 0) { b.job = 'thùng'; go(POD, 1); return finish(); }
    if (t0?.k === 'fire' && !late) { b.job = 'lửa'; hold(); return finish(); }
    const free = ship.crates.map((c, k) => ({ ...c, k })).filter((c) => !c.by).sort((u, v) => dist(m, u) - dist(m, v));
    // người trước nhận thùng gần nhất, người sau chừa ra
    const claimed = new Set<number>();
    for (const q of t.bots.slice(0, b.rank)) {
      if (ship.crates.some((c) => c.by === q.p.id)) continue;
      const c = free.filter((c) => !claimed.has(c.k)).sort((u, v) => dist(q.p.m, u) - dist(q.p.m, v))[0];
      if (c) claimed.add(c.k);
    }
    const next = free.find((c) => !claimed.has(c.k));
    if (next && !late) {
      b.job = 'thùng';
      newTask(t, b, `thùng ${next.k}`);
      if (t0?.k === 'crate') tap(); else go(next, 1, true);
      return finish();
    }
    b.job = 'khoang';
    const [, , z0] = ROOMS.bay;
    if (b.rank === 0) { if (t0?.k === 'pod') { if (t0.hold > 0) hold(); } else go(sm.lever, 1); }
    else if (m.z < z0 + 1.5) go({ x: (b.rank - 2) * 1.2, z: z0 + 3 }, 0.8);
    return finish();
  }

  // ── trên Rêu ──
  const g = goal(s, map, { id: p.id, m, pack: p.pack, crate: -1 }, game.loads, game.players().map((q) => ({ id: q.id, x: q.m.x, y: q.m.y, z: q.m.z, o2: q.o2, f: q.down ? F.DOWN : 0 })), () => 'bạn');
  const text = g.text, target = () => game.target(p);
  b.job = text;
  // thấy tận mắt hay được chỉ tới thì mới biết
  map.nodes.forEach((n, k) => { if (dist(m, n) < HUMAN.see || g.to && dist(g.to, n) < 0.1) t.known.add(k); });
  // trèo rùa: câu việc đổi theo độ cao, vẫn là một việc
  newTask(t, b, /pin|rùa/.test(text) ? 'rùa' : text.replace(/\d+/g, ''));
  /** dùng món trong ba lô: người thường phải mở ba lô ra tìm */
  const use = (tool: number, yaw: number, pit: number) => { game.item(p, tool, yaw, pit); if (t.human) b.pause = now + HUMAN.pack; };
  if (p.hp < 45 && p.pack[itemIndex('berry')] && now >= b.pause) use(TOOLS.indexOf('berry'), m.yaw, 0);
  if (s.beds.includes(p.id)) { if (s.clock < 0.66 && s.raid) tap(); return i; }
  if (s.seats.includes(p.id)) return i;
  if (p.o2 < (t.human ? HUMAN.air : 30)) b.breathe = true; else if (p.o2 > 90) b.breathe = false;
  const camp = { x: 0, z: 0 };

  // cứu người gục: người gần nhất đi
  const down = mates.filter((q) => q.down).sort((u, v) => dist(m, u.m) - dist(m, v.m))[0];
  if (down && !mates.some((q) => !q.down && !q.bot && q.id !== down.id && dist(q.m, down.m) + 1 < dist(m, down.m))) {
    if (load) tap();
    else if (target()?.k === 'mate') hold();
    else go(down.m, 1.2);
    if (near < 6) shoot();
    return finish();
  }

  // ── đang khiêng ──
  if (load) {
    if (threat && near < 6 && !load.b) { tap(); return finish(); }
    const dest = load.k ? map.pad : map.dock;
    // chưa có khung thì bệ chưa nhận: đặt cạnh bệ rồi đi làm khung
    if (load.k && dist(load, map.pad) < CORE.pad && !built(s, 'frame')) { tap(); return finish(); }
    if (load.a === p.id) {
      const partner = load.b ? game.host.players.get(load.b) : null;
      if (!partner || dist(m, partner.m) < CORE.far - 0.2) go(dest, 0.3, false);
    } else {
      const lead = game.host.players.get(load.a)!, d = dist(m, lead.m) || 1, k = (d - CORE.rest) * 1.2, v = MOVE.walk * CORE.duo;
      i.mx = lead.m.vx / v + ((lead.m.x - m.x) / d) * k; i.mz = lead.m.vz / v + ((lead.m.z - m.z) / d) * k;
      b.walking = Math.hypot(i.mx, i.mz) > 0.3;
    }
    return finish();
  }

  // ── đánh ──
  const defending = s.raid > 0 || s.launch === 1;
  if (threat) shoot();
  if (threat && near < 4 && foe!.k !== 2) {
    steer({ x: m.x * 2 - foe!.x, z: m.z * 2 - foe!.z });
    return finish();
  }
  if (b.breathe) {
    const air = [camp, ...(['pump1', 'pump2', 'pump3'] as const).filter((id) => s.sites[SITES.findIndex((q) => q.id === id)].done).map((id) => map.sites[id])].sort((u, v) => dist(m, u) - dist(m, v))[0];
    go(air, 3);
    return finish();
  }
  if (defending) {
    const hunt = [...foes].filter((f) => f.raid).sort((u, v) => dist(m, u) - dist(m, v))[0];
    const hub = s.launch === 1 ? map.pad : camp;
    if (hunt && (!threat || near > 11) && dist(hunt, hub) < 30) go(hunt, 9);
    else if (!hunt || dist(hunt, hub) >= 30) go(hub, 5);
    return finish();
  }

  // đi đỡ đầu kia cho người đang kéo
  if (carried && !carried.b && carried.a !== p.id) {
    const helper = mates.concat(p).filter((q) => !q.bot && !q.down && q.id !== carried.a).sort((u, v) => dist(u.m, carried) - dist(v.m, carried))[0];
    if (helper === p) {
      if (target()?.k === 'load') tap(); else go(carried, 1);
      return finish();
    }
  }
  if (carried && carried.a !== p.id && carried.b !== p.id && b.rank >= 2) { const lead = game.host.players.get(carried.a)!; if (dist(m, lead.m) > 4) go(lead.m, 3.5); return finish(); }

  const gel = itemIndex('gel');
  // đồ rơi gần đó: đi qua là nhặt
  const drop = s.drops.filter((d) => !b.skipped.has(d.id) && dist(m, d) < (d.k === gel ? 25 : 8)).sort((u, v) => dist(m, u) - dist(m, v))[0];
  const full = p.pack.reduce((a, c) => a + c, 0) >= 20;
  const stash = () => { const t0 = target(); if (t0?.k === 'store') tap(); else go({ x: map.store.x + 1.6 * Math.sign(map.store.x), z: map.store.z }, 0.6); };
  const hasRes = p.pack.some((n, k) => n && !TOOLS.some((id) => itemIndex(id) === k));
  if (drop && !full && !threat) {
    // đồ rơi trên vách, không với tới: thử 10 giây rồi bỏ
    if (b.chase.id !== drop.id) b.chase = { id: drop.id, at: now };
    else if (now - b.chase.at > 10) b.skipped.add(drop.id);
    go(drop, 0.5);
    return finish();
  }

  if (text.startsWith('Lấy ')) stash();
  else if (text.startsWith('Tìm ') || text.startsWith('Hái ')) {
    if (full && hasRes) stash();
    else {
      // mạch cùng loại với đích; chia nhau mỗi người một mạch khi đủ chỗ
      const want = g.to && map.nodes.find((n) => dist(n, g.to!) < 0.1);
      const item = want ? NODES.find((q) => q.id === want.k)!.item : null;
      const t0 = target();
      if (t0?.k === 'node' && t0.hold > 0 && NODES.find((q) => q.id === map.nodes[t0.id].k)!.item === item) hold();
      else if (g.to) go(g.to, 1);
    }
  } else if (text.startsWith('Góp đồ')) {
    const t0 = target(), site = SITES.findIndex((q) => q.name === text.slice(8) && !s.sites[SITES.indexOf(q)].done);
    const rad = map.sites[SITES[site].id].rad;
    if (t0?.k === 'site' && t0.id === site && t0.hold > 0) hold();
    else if (g.to && t0?.k === 'load') {
      // đồ nặng nằm cạnh khung giành phím E: vòng sang phía khác
      const a = Math.floor(now / 4) * 2.4 + b.rank;
      go({ x: g.to.x + Math.sin(a) * (rad + 1), z: g.to.z + Math.cos(a) * (rad + 1) }, 0.6);
    } else if (g.to) go(g.to, rad + 0.9);
  } else if (text.startsWith('Làm mũi khoan')) {
    if (dist(m, map.sites.bench) <= map.sites.bench.rad + 2) {
      // mở bàn, đọc bảng rồi mới bấm
      if (t.human && !b.opened) { b.opened = true; b.pause = now + HUMAN.pack; }
      else if (now >= b.pause) { b.opened = false; game.craft(p, 0); }
    } else go(map.sites.bench, map.sites.bench.rad + 1);
  } else if (text.startsWith('Bắn quái')) {
    const prey = foes.filter((f) => f.k <= 1 && (!t.human || dist(m, f) < HUMAN.see + 10)).sort((u, v) => dist(m, u) - dist(m, v))[0];
    if (prey) { if (!threat || near > 11) go(prey, 9); }
    else {
      // chưa thấy con nào: đi dò dọc các lối mòn
      const ends = map.paths.flatMap((l) => [l[l.length >> 1], l[l.length - 2]]);
      if (go(ends[b.roam % ends.length], 6)) b.roam++;
    }
  } else if (text.startsWith('Ném hạt nổ')) {
    const rock = g.to!, d = dist(m, rock);
    if (d > 9) go(rock, 8);
    else if (d < 6) steer({ x: m.x * 2 - rock.x, z: m.z * 2 - rock.z });
    else if (now >= b.repath && now >= b.pause) { b.repath = now + 2; use(TOOLS.indexOf('boom'), Math.atan2(rock.x - m.x, rock.z - m.z), 0.15); }
  } else if (text.startsWith('Đặt nấm nhún')) climb(t, b, i, g.to!, go, steer, use);
  else if (text.startsWith('Đưa lõi') || text.startsWith('Đem ')) {
    const l = game.loads.find((q) => !q.docked && g.to && dist(q, g.to) < 0.5);
    const t0 = target();
    if (l && t0?.k === 'load' && t0.id === l.k) tap();
    else if (l && b.rank < 2) go(l, 1);
    else if (l && dist(m, l) > 6) go(l, 5);
  } else if (text.startsWith('Tối rồi')) {
    if (full && hasRes) stash();
    else if (target()?.k === 'bed') tap();
    else go({ x: map.bed.x, z: map.bed.z }, 1);
  } else if (text.startsWith('Gạt cần')) {
    const t0 = target();
    if (b.rank === 0 && t0?.k === 'lever' && t0.hold > 0) hold(); else go(map.pad, map.sites.frame.rad + 1);
  } else if (text.startsWith('Lên Tàu')) {
    if (target()?.k === 'seat') tap(); else go(map.pad, map.sites.frame.rad + 1);
  } else if (g.to) go(g.to, 3);
  return finish();
}

/** đồ nặng trên lưng rùa: đặt nấm nhún sát mai, bật lên, nhảy thêm một tầng */
function climb(t: Sim, b: Bot, i: Input, top: V2, go: (to: V2, stop?: number) => boolean, steer: (to: V2) => void, use: (tool: number, yaw: number, pit: number) => void): void {
  const { game } = t, p = b.p, m = p.m, s = game.camp.s, map = game.world.map;
  const d = dist(m, top), ground = map.height(top.x, top.z);
  if (m.y > ground + 1.5 || m.air) {
    const l = game.loads[3];
    if (dist(m, l) <= CORE.grab - 0.2 && Math.abs(m.y - l.y) <= 1.6) { if (!(p.held & BTN.USE)) i.b |= BTN.USE; return; }
    steer(top);
    if (!m.air) i.b |= BTN.JUMP;
    return;
  }
  const hop = s.laid.find((l) => l.k === 'hop' && dist(l, top) < 10);
  if (hop) { if (d > dist(hop, top) + 3 || dist(m, hop) > 1.2) go(hop, 0.3); else steer(hop); return; }
  // tránh phía đầu rùa: trèo từ phía sau
  const a = map.spots.turtle.dir + Math.PI, at = { x: top.x + Math.sin(a) * 8.6, z: top.z + Math.cos(a) * 8.6 };
  if (dist(m, at) > 0.8) go(at, 0.6);
  else if (t.clock.now >= b.repath) { b.repath = t.clock.now + 1; use(TOOLS.indexOf('hop'), Math.atan2(top.x - m.x, top.z - m.z), 0); }
}

/** người thường dừng 1 tới 3 giây trước mỗi việc mới */
function newTask(t: Sim, b: Bot, task: string): void {
  if (b.task === task) return;
  b.task = task;
  if (t.human) b.pause = Math.max(b.pause, t.clock.now + 1 + b.rand() * 2);
}

const PART = ['lõi', 'buồng lái', 'động cơ', 'pin'];

/** chơi một hành trình; limit: phút trong game */
export function play(size: number, seed: number, limit = 90, human = false): Result {
  const t = setup(size, seed, human), { game } = t, start = t.clock.now;
  const r: Result = { size, seed, done: false, minutes: 0, days: 1, downs: { foe: 0, o2: 0, fire: 0 }, crates: 0, kills: 0, idle: 0, dig: 0, storms: 0, raids: 0, marks: {}, final: 0, stuck: '' };
  const min = () => (t.clock.now - start) / 60;
  const mark = (k: string) => { r.marks[k] ??= min(); };
  let seen = 0, idle = 0, last = 0, dig = 0;
  while (!r.done && min() < limit) {
    for (const b of t.bots) {
      const i = think(t, b);
      if (!i.mx && !i.mz && !(i.b & (BTN.USE | BTN.FIRE)) && !b.p.down && !game.cine && !game.camp.s.beds.includes(b.p.id) && !game.camp.s.seats.includes(b.p.id)) idle += DT;
      if (b.p.act?.k === 'node') dig += DT;
      game.input(b.p, [i]);
    }
    const ship = game.prologue?.state;
    t.tick();
    for (; seen < t.events.length; seen++) {
      const e = t.events[seen];
      if (e.e === 'cine' && e.k === 'crash') { r.crates = ship?.crates.filter((c) => c.by === -1).length ?? 0; mark('rơi'); }
      else if (e.e === 'cine') r.done = true;
      else if (e.e === 'down' && t.players.some((p) => p.id === e.id)) r.downs[game.prologue ? 'fire' : e.why]++;
      else if (e.e === 'built') { const id = SITES[e.site].id; mark(id === 'bench' ? 'bàn' : id === 'garden' ? 'vườn' : id === 'frame' ? 'khung' : id === 'fuel' ? 'nhiên liệu' : id); }
      else if (e.e === 'made' && e.up === 0) mark('khoan');
      else if (e.e === 'dock') { if (!e.k) mark('lõi'); }
      else if (e.e === 'raid' && e.boss) last = t.clock.now;
      else if (e.e === 'raid' && e.k === 'start') r.raids++;
      else if (e.e === 'storm' && e.k === 'start') r.storms++;
    }
    // bệ chỉ nhận khi có khung: ghi cả lúc đem phần tới nơi
    for (const l of game.loads) if (l.k && Math.hypot(l.x - game.world.map.pad.x, l.z - game.world.map.pad.z) <= CORE.pad) mark(PART[l.k]);
    if (last && !r.final && game.camp.s.launch === 2) r.final = t.clock.now - last;
  }
  if (r.done) mark('bay');
  r.minutes = min(); r.days = game.camp.s.day; r.kills = game.camp.plan.stats.kills; r.idle = idle / 60 / size; r.dig = dig / 60 / size / r.minutes;
  if (!r.done) r.stuck = `ngày ${r.days}: ${t.bots.map((b) => `"${b.job}" ở (${b.p.m.x.toFixed(1)}, ${b.p.m.y.toFixed(1)}, ${b.p.m.z.toFixed(1)}) ba lô ${b.p.pack.join(',')}`).join('; ')}; kho ${game.camp.s.stock.join(',')}; đồ nặng ${game.loads.map((l) => `${l.x.toFixed(0)},${l.z.toFixed(0)}${l.docked ? ' cắm' : ''}`).join(' | ')}`;
  return r;
}
