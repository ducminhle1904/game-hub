// Bắn, đạn bay, nổ, phạt bắn nhầm, bù trễ.
import { FX, HUMAN, MAX_REWIND, SCORE, WEAPONS } from '../shared/config.ts';
import { hitBound, hitOf, hitSolid, rayBox } from '../shared/world.ts';
import type { Solid } from '../shared/world.ts';
import { bodyOf } from '../shared/catalog.ts';
import { AIM_EPS, aimShot, aimedAt, sameHit } from '../shared/aim.ts';
import type { Key } from '../shared/aim.ts';
import type { GameEvent, V3 } from '../shared/types.ts';
import type { Game } from './game.ts';
import type { Player, Snapshot } from './player.ts';

export interface Proj { pid: number; owner: number; kind: 'orb' | 'grenade' | 'flash'; x: number; y: number; z: number; vx: number; vy: number; vz: number; born: number; /** cầu phép: món đang trỏ, nòng tới điểm ngắm (m), vị trí nòng */ on?: Key; reach?: number; from?: V3; /** bay vòng: tới via (cách from một đoạn len) thì đổi hướng dir */ arc?: { via: V3; dir: V3; len: number; dist: number } }

const GRAV = 18, BOUNCE = 0.45, DT = 1 / 60;
type Kind = Extract<GameEvent, { e: 'shot' }>['hits'][number]['k'];
interface Target { t: number; k: Kind; solid: Solid | null; player?: Player; decoy?: number; placed?: number }

export const norm = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };

/** Vị trí của người chơi tại thời điểm t (nội suy lịch sử). */
export function rewind(p: Player, t: number): Snapshot {
  const h = p.history;
  const cur = { t, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, d: p.d };
  if (!h.length || t >= h[h.length - 1].t) return h.length ? h[h.length - 1] : cur;
  for (let i = h.length - 1; i > 0; i--) {
    const a = h[i - 1], b = h[i];
    if (a.t > t) continue;
    const k = (t - a.t) / (b.t - a.t || 1);
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: k < 0.5 ? a.yaw : b.yaw, d: k < 0.5 ? a.d : b.d };
  }
  return h[0];
}

/** Tia vs đồ giả: thử hộp bao trước, trúng mới dựng các hộp con (trace chạy rất dày). */
function rayProp(o: V3, d: V3, m: string, x: number, y: number, z: number, yaw: number, ref: number, max: number): number {
  return rayBox(o, d, hitBound(m, x, y, z, yaw, 1, ref), max) === Infinity ? Infinity : rayBox(o, d, hitOf(m, x, y, z, yaw, 1, ref), max);
}
/** Vật đầu tiên trên tia: người chơi prop, mồi nhử, thế giới, đồ không chắn. */
function trace(g: Game, o: V3, d: V3, range: number, at: number): Target {
  const w = g.world.raycast(o, d, range);
  let best: Target = { t: w.t, k: w.t < range ? 'world' : 'none', solid: w.solid };
  if (w.solid?.kind === 'p') { best.placed = w.solid.ref; if (g.map.placed[w.solid.ref].prop) best.k = 'prop'; }
  for (const s of g.soft) {
    if (g.broken.has(s.ref)) continue;
    const t = rayBox(o, d, s, best.t);
    if (t < best.t) best = { t, k: 'prop', solid: s, placed: s.ref };
  }
  for (const dc of g.decoys) {
    const t = rayProp(o, d, dc.m, dc.x, dc.y, dc.z, dc.yaw, dc.id, best.t);
    if (t < best.t) best = { t, k: 'decoy', solid: null, decoy: dc.id };
  }
  for (const p of g.host.players.values()) {
    if (!p.active || p.team !== 'prop') continue;
    const s = rewind(p, at);
    const t = s.d ? rayProp(o, d, s.d, s.x, s.y, s.z, s.yaw, p.id, best.t) : rayBox(o, d, hitSolid(s.x, s.y, s.z, s.yaw, null, p.id), best.t);
    if (t < best.t) best = { t, k: 'player', solid: null, player: p };
  }
  return best;
}

/** Mọi thứ có thể bị ngắm, đúng danh sách pick() phía client dùng. */
function* targets(g: Game, at: number): Generator<[Key, Solid]> {
  for (const s of g.hits) if (!g.broken.has(s.ref)) yield ['r' + s.ref, s];
  for (const d of g.decoys) yield ['d' + d.id, hitOf(d.m, d.x, d.y, d.z, d.yaw, 1, d.id)];
  for (const p of g.host.players.values()) if (p.active && p.team === 'prop') { const s = rewind(p, at); yield ['p' + p.id, s.d ? hitOf(s.d, s.x, s.y, s.z, s.yaw, 1, p.id) : hitSolid(s.x, s.y, s.z, s.yaw, null, p.id)]; }
}
const keyOf = (t: Target): Key | undefined => (t.player ? 'p' + t.player.id : t.decoy !== undefined ? 'd' + t.decoy : t.placed !== undefined ? 'r' + t.placed : undefined);
/** Hình của món đang trỏ. */
function shapeOf(g: Game, at: number, on: Key | undefined): Solid | undefined {
  if (on !== undefined) for (const [k, s] of targets(g, at)) if (k === on) return s;
}
/** Tia chạm món đang trỏ cùng lúc với vật khác thì tính cho món đang trỏ, xem sameHit. */
function favour(g: Game, t: Target, o: V3, d: V3, on: Key | undefined, shape: Solid | undefined): Target {
  const q = shape && keyOf(t) !== on ? sameHit(o, d, t.t, shape) : undefined;
  if (q === undefined) return t;
  const id = +on!.slice(1);
  return on![0] === 'r' ? { t: q, k: 'prop', solid: shape!, placed: id } : on![0] === 'd' ? { t: q, k: 'decoy', solid: null, decoy: id } : { t: q, k: 'player', solid: null, player: g.host.players.get(id) };
}
/** Viên đạn vướng món khác khi chưa tới món đang trỏ: vô hại, thật giả như nhau để không dò miễn phí được. */
function stray(t: Target, dist: number, on: Key | undefined): boolean {
  if (on === undefined || t.t >= dist - AIM_EPS || (t.player && !t.player.d)) return false;
  const k = keyOf(t);
  return k !== undefined && k !== on;
}
export function penalty(g: Game, p: Player, placed: number, at: V3, scale = 1): void {
  const dmg = g.settings.penalty * scale;
  if (!dmg || !p.active) return;
  g.emit({ e: 'penalty', id: p.id, dmg, x: at.x, y: at.y, z: at.z, prop: placed });
  g.damage(p, dmg, p.id, 'penalty', false);
}
export function breakPlaced(g: Game, i: number, by: number): void {
  if (g.broken.has(i)) return;
  g.broken.add(i);
  g.world.setOn('p', i, false);
  g.emit({ e: 'break', i, by });
}
export function breakDecoy(g: Game, id: number, by: number): void {
  const i = g.decoys.findIndex((d) => d.id === id);
  if (i < 0) return;
  const [d] = g.decoys.splice(i, 1);
  g.emit({ e: 'decoyGone', id, broke: true });
  const owner = g.host.players.get(d.owner);
  if (owner && owner.id !== by) owner.score += SCORE.decoyBroken;
}
/** Nổ lan quanh điểm c. teams: ai bị trúng. */
export function splash(g: Game, c: V3, r: number, dmg: number, by: number, how: string, everyone: boolean, knock = 0): boolean {
  let fake = false;
  const from = { x: c.x, y: c.y + 0.3, z: c.z };
  for (const p of [...g.host.players.values()]) {
    if (!p.active || (!everyone && p.team !== 'prop')) continue;
    const b = bodyOf(p.d), to = { x: p.m.x, y: p.m.y + Math.min(1.2, b.height * 0.6), z: p.m.z };
    const d = Math.max(0, Math.hypot(to.x - c.x, to.y - c.y, to.z - c.z) - b.radius);
    if (d > r || !g.world.los(from, to)) continue;
    if (knock) {
      const n = norm(p.m.x - c.x, 0, p.m.z - c.z), k = knock * (1 - (0.5 * d) / r);
      p.m.vx = n.x * k; p.m.vz = n.z * k; p.m.vy = k * 0.5; p.m.ground = false;
      g.emit({ e: 'knock', id: p.id });
    }
    if (p.team === 'prop') fake = true;
    g.damage(p, dmg * (1 - (0.7 * d) / r), by, how);
  }
  for (const dc of [...g.decoys]) if (Math.hypot(dc.x - c.x, dc.y - c.y, dc.z - c.z) <= r && g.world.los(from, { x: dc.x, y: dc.y + 0.4, z: dc.z })) { fake = true; breakDecoy(g, dc.id, by); }
  return fake;
}
/** Nổ đồ dễ nổ, kéo theo dây chuyền. */
export function detonate(g: Game, first: number, by: number): void {
  const todo = [first];
  breakPlaced(g, first, by);
  while (todo.length) {
    const p = g.map.placed[todo.shift()!];
    const c = { x: p.x, y: p.y + 0.5, z: p.z };
    g.emit({ e: 'boom', pid: 0, kind: 'barrel', ...c, r: FX.barrel.r });
    g.map.placed.forEach((q, j) => {
      if (g.broken.has(j) || !(q.explosive || q.fragile) || Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > FX.barrel.r) return;
      breakPlaced(g, j, by);
      if (q.explosive) todo.push(j);
    });
    for (const h of g.players) if (h.active && Math.hypot(h.m.x - c.x, h.m.z - c.z) <= FX.barrel.r) h.m.stun = Math.max(h.m.stun, 0.8);
    splash(g, c, FX.barrel.r, FX.barrel.dmg, by, 'barrel', true, 10);
  }
}
/** Đồ trong map bị bắn/đập trúng: nổ, vỡ, hoặc phạt. Trả true nếu phải phạt. */
export function hitPlaced(g: Game, i: number, by: number): boolean {
  const p = g.map.placed[i];
  if (p.explosive) { detonate(g, i, by); return false; }
  if (p.fragile) breakPlaced(g, i, by);
  return p.prop;
}

export function fire(g: Game, p: Player, wi: number, aim: V3, at: number): void {
  const now = g.now;
  if (wi !== p.w) { p.w = wi; p.reloadEnd = 0; }
  const w = WEAPONS[p.w];
  if (!w || p.reloadEnd || now < p.nextFire - 0.02) return;
  if (p.ammo[p.w] <= 0) return g.startReload(p);
  p.ammo[p.w]--; p.nextFire = now + w.rate; p.cloakUntil = 0;
  at = w.proj ? now : Math.min(now, Math.max(now - MAX_REWIND, Number.isFinite(at) ? at : now));
  const on = aimedAt(targets(g, at), aim), shape = shapeOf(g, at, on);
  const { from, via, dir, dist } = aimShot(p.m, aim, (o, d, max) => { const t = trace(g, o, d, max, at); return { t: t.t, key: keyOf(t) }; }, on, shape);
  if (w.proj) {
    const sp = w.proj.speed, len = via ? Math.hypot(via.x - from.x, via.z - from.z) : 0, d = via ? norm(via.x - from.x, 0, via.z - from.z) : dir;
    launch(g, p, 'orb', from, { x: d.x * sp, y: d.y * sp, z: d.z * sp }, via && { s: len / sp, vx: dir.x * sp, vy: dir.y * sp, vz: dir.z * sp });
    Object.assign(g.projs[g.projs.length - 1], { on, reach: via ? len + dist : dist, from, ...(via && { arc: { via, dir, len, dist } }) });
  } else {
    const hits: { x: number; y: number; z: number; k: Kind }[] = [];
    const players = new Map<Player, number>(), placed = new Set<number>(), decoys = new Set<number>();
    // Bay vòng: tầm bắn và độ toả vẫn tính theo cả quãng đường, không phải từ điểm đổi hướng
    const o = via ?? from, gone = via ? Math.hypot(via.x - from.x, via.z - from.z) : 0, spread = w.spread * (1 + gone / dist);
    for (let i = 0; i < w.pellets; i++) {
      const d = spread ? norm(dir.x + (Math.random() - 0.5) * 2 * spread, dir.y + (Math.random() - 0.5) * 2 * spread, dir.z + (Math.random() - 0.5) * 2 * spread) : dir;
      const t = favour(g, trace(g, o, d, Math.max(0, w.range - gone), at), o, d, on, shape);
      const off = stray(t, dist, on);
      hits.push({ x: o.x + d.x * t.t, y: o.y + d.y * t.t, z: o.z + d.z * t.t, k: off ? 'world' : t.k });
      if (off) continue;
      if (t.player) players.set(t.player, (players.get(t.player) ?? 0) + w.dmg);
      else if (t.decoy !== undefined) decoys.add(t.decoy);
      else if (t.placed !== undefined) placed.add(t.placed);
    }
    g.emit({ e: 'shot', id: p.id, w: p.w, from, ...(via && { via }), hits });
    for (const [t, dmg] of players) { found(p, t); g.damage(t, dmg, p.id, w.id); }
    for (const id of decoys) breakDecoy(g, id, p.id);
    let wrong = -1;
    const fake = players.size > 0 || decoys.size > 0; // trúng đồ giả thì cả phát không bị phạt
    for (const i of placed) if (!g.broken.has(i) && hitPlaced(g, i, p.id) && !fake) wrong = i;
    if (wrong >= 0) { const q = g.map.placed[wrong]; penalty(g, p, wrong, { x: q.x, y: q.y, z: q.z }); }
  }
  if (p.ammo[p.w] <= 0) g.startReload(p);
}
export function found(hunter: Player, prop: Player): void {
  if (!hunter.found.has(prop.id)) { hunter.found.add(prop.id); hunter.finds++; }
}
export function launch(g: Game, p: Player, kind: Proj['kind'], from: V3, v: V3, turn?: { s: number; vx: number; vy: number; vz: number }): void {
  const pid = g.nextId++;
  g.projs.push({ pid, owner: p.id, kind, ...from, vx: v.x, vy: v.y, vz: v.z, born: g.now });
  g.emit({ e: 'proj', pid, id: p.id, kind, ...from, vx: v.x, vy: v.y, vz: v.z, at: g.now, ...(turn && { turn }) });
}
/** Pháp tuyến mặt hộp gần điểm va nhất. */
function normalAt(s: Solid | null, h: V3): V3 {
  if (!s) return { x: 0, y: 1, z: 0 };
  const rx = h.x - s.x, rz = h.z - s.z, lx = rx * s.c - rz * s.s, lz = rx * s.s + rz * s.c;
  const ex = Math.abs(Math.abs(lx) - s.hx), ez = Math.abs(Math.abs(lz) - s.hz), ey = Math.min(Math.abs(h.y - s.y0), Math.abs(h.y - s.y1));
  if (ey <= ex && ey <= ez) return { x: 0, y: h.y > (s.y0 + s.y1) / 2 ? 1 : -1, z: 0 };
  const nx = ex < ez ? Math.sign(lx) : 0, nz = ex < ez ? 0 : Math.sign(lz);
  return { x: nx * s.c + nz * s.s, y: 0, z: -nx * s.s + nz * s.c };
}
export function stepProjectiles(g: Game): void {
  for (let i = g.projs.length - 1; i >= 0; i--) {
    const q = g.projs[i], age = g.now - q.born;
    if (q.kind !== 'orb') q.vy -= GRAV * DT;
    const sp = Math.hypot(q.vx, q.vy, q.vz);
    if (q.arc && Math.hypot(q.x - q.from!.x, q.z - q.from!.z) >= q.arc.len - 1e-6) {
      const { via, dir, dist } = q.arc;
      Object.assign(q, via, { vx: dir.x * sp, vy: dir.y * sp, vz: dir.z * sp, from: via, reach: dist, arc: undefined });
    }
    const len = q.arc ? Math.min(sp * DT, q.arc.len - Math.hypot(q.x - q.from!.x, q.z - q.from!.z)) : sp * DT;
    const d = norm(q.vx, q.vy, q.vz), o = { x: q.x, y: q.y, z: q.z };
    const free = trace(g, o, d, len, g.now), hit = free.t < len, t = hit ? favour(g, free, o, d, q.on, shapeOf(g, g.now, q.on)) : free;
    q.x += d.x * t.t; q.y += d.y * t.t; q.z += d.z * t.t;
    let boom = false;
    if (q.kind === 'orb') boom = hit || age * sp > WEAPONS[3].range;
    else if (q.kind === 'flash') boom = hit || age > 3;
    else {
      boom = age >= FX.grenade.fuse;
      if (hit && !boom) {
        const n = normalAt(t.solid, q), vn = q.vx * n.x + q.vy * n.y + q.vz * n.z;
        q.vx = (q.vx - 2 * vn * n.x) * BOUNCE; q.vy = (q.vy - 2 * vn * n.y) * BOUNCE; q.vz = (q.vz - 2 * vn * n.z) * BOUNCE;
        q.x += n.x * 0.03; q.y += n.y * 0.03; q.z += n.z * 0.03;
      }
    }
    if (!boom) continue;
    g.projs.splice(i, 1);
    explode(g, q, hit ? t : null);
  }
}
function explode(g: Game, q: Proj, t: Target | null): void {
  const owner = g.host.players.get(q.owner);
  const c = { x: q.x, y: Math.max(0, q.y), z: q.z };
  const r = q.kind === 'orb' ? WEAPONS[3].proj!.radius : q.kind === 'flash' ? FX.flash.r : FX.grenade.r;
  g.emit({ e: 'boom', pid: q.pid, kind: q.kind, ...c, r });
  // Lùi một chút khỏi bề mặt để kiểm tra tầm nhìn
  const n = norm(-q.vx, -q.vy, -q.vz), s = { x: c.x + n.x * 0.1, y: c.y + Math.max(0, n.y) * 0.1, z: c.z + n.z * 0.1 };
  if (q.kind === 'flash') {
    for (const h of g.players) {
      if (!h.active || h.team !== 'hunter') continue;
      const to = { x: h.m.x, y: h.m.y + HUMAN.eye, z: h.m.z }, d = Math.hypot(to.x - c.x, to.y - c.y, to.z - c.z);
      if (d <= r && g.world.los({ x: s.x, y: s.y + 0.3, z: s.z }, to)) h.m.stun = Math.max(h.m.stun, FX.flash.stun * (1 - (0.5 * d) / r));
    }
    return;
  }
  const dmg = q.kind === 'orb' ? WEAPONS[3].dmg : FX.grenade.dmg;
  const fake = splash(g, s, r, dmg, q.owner, q.kind, false, q.kind === 'orb' ? 9 : 7) || !!t?.player || t?.decoy !== undefined;
  let wrong = -1;
  g.map.placed.forEach((p, i) => {
    if (!g.broken.has(i) && (p.fragile || p.explosive) && Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) <= r * 0.7) hitPlaced(g, i, q.owner);
  });
  // Cầu phép trúng trực tiếp đồ thật thì bị phạt
  if (q.kind === 'orb' && t?.placed !== undefined) {
    const p = g.map.placed[t.placed];
    const reached = !q.from || Math.hypot(c.x - q.from.x, c.y - q.from.y, c.z - q.from.z) >= q.reach! - AIM_EPS || q.on === undefined || q.on === 'r' + t.placed;
    if (p.prop && !p.explosive) { if (reached && !fake) wrong = t.placed; }
    else if (p.explosive && !g.broken.has(t.placed)) detonate(g, t.placed, q.owner);
  }
  if (wrong >= 0 && owner) penalty(g, owner, wrong, c);
}
