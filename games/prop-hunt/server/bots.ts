// Bot: đi theo đường A*, prop trốn/giả dạng/chạy, thợ săn tuần tra và nghi ngờ. Đi qua đúng đường Input/Act như người.
import { BTN } from '../shared/types.ts';
import type { Ability, GameEvent, Placed, V3 } from '../shared/types.ts';
import { ABILITIES, FX, HUMAN, MOVE, TICK, WEAPONS } from '../shared/config.ts';
import { bodyOf, sizeOf } from '../shared/catalog.ts';
import { moverAt } from '../shared/world.ts';
import { Nav, moverReach } from './nav.ts';
import { dist2d } from './game.ts';
import type { Game } from './game.ts';
import type { Player } from './player.ts';

export const BOT_NAMES = ['Tí Nị', 'Bé Na', 'Cu Tí', 'Bác Tám', 'Cô Ba', 'Chú Bảy', 'Tèo', 'Tũn', 'Mướp', 'Bống', 'Gạo', 'Bắp', 'Sóc', 'Mít Ướt', 'Đậu Phộng', 'Khoai Lang', 'Út Cưng', 'Anh Hai', 'Dì Sáu', 'Ông Địa'];

/** Cân bằng theo botLevel. sus: độ nhạy với vật động; stare: nghi ngờ/giây khi nhìn món lạ chỗ; probe: giây giữa hai phát bắn thử; odd: độ tinh khi chọn món để thử. */
export const LEVEL = [
  { react: 0.72, err: 0.075, sus: 0.8, stare: 0.013, probe: 5.5, grace: 20, odd: 1.1, hear: 0.25, scan: 0.18 },
  { react: 0.5, err: 0.045, sus: 1.15, stare: 0.02, probe: 6, grace: 32, odd: 2.5, hear: 0.4, scan: 0.16 },
  { react: 0.3, err: 0.025, sus: 1.4, stare: 0.035, probe: 6.5, grace: 24, odd: 4, hear: 0.45, scan: 0.2 },
];
/** Bù độ khó từng map để tỉ lệ thắng không lệch: > 1 thì thợ săn bot tinh mắt và thử nhanh hơn. Đo bằng tools/balance.ts. */
export const MAP_PACE: Record<string, number> = { apartment: 0.92, graveyard: 1.05, dungeon: 1.2, city: 0.66, space: 0.9, warehouse: 1.38 };
const VIEW = 16;
/** Tỉ lệ bot đồ vật nấp kiểu khác thường (cạnh món khác loại, dựa tường/góc, lệch hướng) thay vì xếp thẳng hàng cạnh món giống mình. */
const VARIED = 0.3;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

interface Brain {
  path: V3[]; goal: V3 | null; sprint: boolean; yaw: number; wantYaw: number; q: number;
  think: number; pause: number; stuckAt: number; sx: number; sz: number; stuck: number;
  state: 'go' | 'hide' | 'flee' | 'patrol' | 'look'; spot: Placed | null; /** hướng quay khi nấp */ face: number; seenHurt: number; jump: boolean; dash: boolean;
  nextTaunt: number; nextProbe: number; relocate: number; anchor: V3 | null; lastThink: number;
  /** món đã kiểm tra: khoá → vị trí lúc đó */ checked: Map<string, V3>;
  sus: Map<string, number>; target: { key: string; since: number } | null; poi: V3 | null;
}
/** Thứ thợ săn có thể nghi: người chơi prop hoặc mồi nhử. */
interface Seen { key: string; x: number; y: number; z: number; m: string | null; yaw: number; speed: number; hurt: boolean }

export class Bots {
  private g: Game;
  nav: Nav | null = null;
  private brains = new Map<number, Brain>();
  private pathBudget = 0;
  /** chỗ đã trốn ở các vòng trước, để đổi chỗ */ private used: string[] = [];
  private lv = LEVEL[1];
  constructor(g: Game) { this.g = g; }

  startRound(): void {
    this.brains.clear();
    const l = LEVEL[this.g.settings.botLevel], k = MAP_PACE[this.g.map.id] ?? 1;
    this.lv = { ...l, stare: l.stare * k, odd: l.odd * k, probe: l.probe / k, hear: l.hear * k, scan: l.scan * k };
    this.nav = this.g.players.some((p) => p.bot) ? new Nav(this.g.world) : null;
  }
  remove(id: number): void { this.brains.delete(id); }
  private brain(p: Player): Brain {
    let b = this.brains.get(p.id);
    if (!b) this.brains.set(p.id, (b = {
      path: [], goal: null, sprint: false, yaw: p.m.yaw, wantYaw: p.m.yaw, q: p.lastQ, think: this.g.now + Math.random() * 0.5, pause: 0, stuckAt: 0, sx: 0, sz: 0, stuck: 0,
      state: p.team === 'hunter' ? 'patrol' : 'go', spot: null, face: 0, seenHurt: p.lastHurt, jump: false, dash: false,
      nextTaunt: this.g.now + rand(15, 45), nextProbe: 0, relocate: 0, anchor: null, lastThink: this.g.now, checked: new Map(), sus: new Map(), target: null, poi: null,
    }));
    return b;
  }
  /** Bot chỉ biết điều nghe/thấy được. */
  onEvent(e: GameEvent): void {
    if (e.e === 'respawn') { this.brains.delete(e.id); return; }
    if (this.g.phase !== 'hunt') return;
    for (const [id, b] of this.brains) {
      const p = this.g.host.players.get(id);
      if (!p || !p.active) continue;
      if (p.team === 'prop') {
        // Đạn sượt qua hoặc huýt sáo khi thợ săn ở gần → tính chuyện dời chỗ
        if (e.e === 'shot' && e.hits.some((h) => Math.hypot(h.x - p.m.x, h.z - p.m.z) < 3)) b.relocate = this.g.now + 20;
        else if (e.e === 'whistle' && Math.random() < 0.6 && this.g.players.some((h) => h.active && h.team === 'hunter' && dist2d(h.m, p.m) < 14)) b.relocate = this.g.now + 12;
        continue;
      }
      const lv = this.lv;
      const hear = (at: V3, range: number, chance: number) => {
        if (dist2d(p.m, at) < range && Math.random() < chance && (!b.poi || dist2d(p.m, at) < dist2d(p.m, b.poi))) { b.poi = { ...at }; b.path = []; }
      };
      if (e.e === 'whistle') for (const at of e.at) hear(at, 22, lv.hear);
      else if (e.e === 'taunt') hear(e, 24, lv.hear * 2);
      else if (e.e === 'haunt') hear(e, 20, lv.hear);
      else if (e.e === 'morph') hear(e, 10, lv.hear);
      else if (e.e === 'break') { if (e.by !== id) hear(this.g.map.placed[e.i] ?? p.m, 15, lv.hear); }
      // Thấy mình bắn trúng người thật → chắc chắn
      else if (e.e === 'hit') { if (e.by === id) b.sus.set('p' + e.id, 2); }
      else if (e.e === 'scan' && this.g.host.players.get(e.id)?.team === 'hunter') for (const at of e.found) hear(at, 25, 1);
    }
  }

  tick(): void {
    if (!this.nav) return;
    this.pathBudget = 2;
    for (const p of this.g.host.players.values()) {
      if (!p.bot || !p.active) continue;
      const b = this.brain(p), now = this.g.now;
      if (now >= b.think) {
        b.think = now + 0.2 + Math.random() * 0.05;
        if (p.team === 'prop') this.thinkProp(p, b); else this.thinkHunter(p, b);
      }
      this.drive(p, b);
    }
  }
  private go(p: Player, b: Brain, to: V3, sprint = false): boolean {
    if (this.pathBudget <= 0) return false;
    this.pathBudget--;
    b.goal = { ...to }; b.sprint = sprint; b.path = this.nav!.path(p.m, to); b.stuck = 0; b.stuckAt = this.g.now + 1; b.sx = p.m.x; b.sz = p.m.z;
    return b.path.length > 0;
  }
  private drive(p: Player, b: Brain): void {
    const now = this.g.now, m = p.m;
    let mx = 0, mz = 0, btn = 0;
    while (b.path.length && dist2d(m, b.path[0]) < (b.path.length === 1 && p.team === 'prop' ? 0.12 : 0.45)) b.path.shift();
    const wp = b.path[0];
    if (wp && now >= b.pause) {
      const d = dist2d(m, wp) || 1;
      mx = (wp.x - m.x) / d; mz = (wp.z - m.z) / d;
      // Quay mượt, chậm lại khi đang ngoặt gấp
      const want = Math.atan2(mx, mz);
      // Đang đuổi mục tiêu thì vẫn nhìn mục tiêu
      if (!b.target) b.wantYaw = want;
      const k = b.path.length === 1 && d < 1.2 ? Math.max(0.15, d / 1.5) : !b.target && Math.abs(angDiff(want, b.yaw)) > 1.6 ? 0.35 : 1;
      mx *= k; mz *= k;
      if (b.sprint && (b.path.length > 1 || d > 2)) btn |= BTN.SPRINT;
      if (wp.y > m.y + 0.55 && d < 1.6 && m.ground) b.jump = true;
      if (now >= b.stuckAt) {
        if (Math.hypot(m.x - b.sx, m.z - b.sz) < 0.5) {
          b.stuck++; b.jump = true;
          if (b.stuck >= 2) { b.path = []; b.goal = null; b.poi = null; b.spot = null; }
        } else b.stuck = 0;
        b.stuckAt = now + 1; b.sx = m.x; b.sz = m.z;
        this.openDoor(p, wp);
      }
    }
    const turn = angDiff(b.wantYaw, b.yaw);
    b.yaw = Math.abs(turn) <= 6 / TICK ? b.wantYaw : b.yaw + Math.sign(turn) * (6 / TICK);
    if (b.jump) { btn |= BTN.JUMP; b.jump = false; }
    if (b.dash) { btn |= BTN.DASH; b.dash = false; }
    const out = p.lock ? null : this.dodge(p, b, mx, mz, btn);
    if (out) ({ mx, mz, btn } = out);
    this.g.input(p, [{ q: ++b.q, b: btn, mx, mz, yaw: b.yaw }]);
  }
  /** Giây tới lúc bị xe tông nếu đi theo đường `way` với vận tốc v (9 = an toàn trong tầm nhìn trước). */
  private danger(p: Player, way: V3[], v: number): number {
    const movers = this.g.map.movers, body = bodyOf(p.d);
    for (let t = 0.05; t <= 1.2; t += 0.05) {
      let { x, z } = p.m, left = v * t;
      for (const w of way) {
        const l = Math.hypot(w.x - x, w.z - z);
        if (l > left) { x += ((w.x - x) / l) * left; z += ((w.z - z) / l) * left; break; }
        x = w.x; z = w.z; left -= l;
      }
      for (const mv of movers) {
        if (p.m.y > mv.y + sizeOf(mv.m)[1] * mv.s) continue;
        const at = moverAt(mv, this.g.now + t);
        if (Math.hypot(x - at.x, z - at.z) < moverReach(mv) + body.radius + 0.3) return t;
      }
    }
    return 9;
  }
  /** Xe sắp tới: đi tiếp nếu qua kịp, không thì đứng chờ; đang đứng trong đường xe thì chạy ra. */
  private dodge(p: Player, b: Brain, mx: number, mz: number, btn: number): { mx: number; mz: number; btn: number } | null {
    if (!this.g.map.movers.length || (this.g.phase === 'hide' && p.team === 'hunter')) return null;
    const scale = Math.hypot(mx, mz), sprint = btn & BTN.SPRINT;
    const go = scale ? this.danger(p, b.path, scale * (sprint ? MOVE.sprint : MOVE.walk)) : 0;
    if (go === 9) return null;
    if (scale && !sprint && this.danger(p, b.path, MOVE.sprint) === 9) return { mx: mx / scale, mz: mz / scale, btn: btn | BTN.SPRINT };
    const wait = this.danger(p, [], 0);
    let best = { mx: 0, mz: 0, btn: btn & ~BTN.SPRINT }, safe = wait;
    if (wait < 9) for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, dx = Math.sin(a), dz = Math.cos(a), x = p.m.x + dx, z = p.m.z + dz;
      if (!this.g.world.isFree(x, this.g.world.groundAt(x, z, 0.3, p.m.y + MOVE.step) + 0.05, z, bodyOf(p.d)) || this.nav!.hurts(x, z)) continue;
      const t = this.danger(p, [{ x: p.m.x + dx * 6, y: p.m.y, z: p.m.z + dz * 6 }], MOVE.sprint);
      if (t > safe) { safe = t; best = { mx: dx, mz: dz, btn: btn | BTN.SPRINT }; }
    }
    // Đang chờ xe thì không tính là kẹt
    b.stuckAt = this.g.now + 1; b.sx = p.m.x; b.sz = p.m.z;
    return best;
  }
  /** Bắn về phía aim có thể làm nổ đồ ngay cạnh mình không. */
  private blast(p: Player, aim: { x: number; z: number }): boolean {
    const dx = aim.x - p.m.x, dz = aim.z - p.m.z, l2 = dx * dx + dz * dz || 1;
    return this.g.map.placed.some((q, i) => {
      if (!q.explosive || this.g.broken.has(i) || dist2d(p.m, q) > FX.barrel.r + 0.5) return false;
      const k = Math.max(0, Math.min(1.5, ((q.x - p.m.x) * dx + (q.z - p.m.z) * dz) / l2));
      return Math.hypot(q.x - p.m.x - dx * k, q.z - p.m.z - dz * k) < 1.5;
    });
  }
  private openDoor(p: Player, toward: V3): void {
    for (let k = 0; k <= 1; k += 0.25) {
      const x = p.m.x + Math.max(-2, Math.min(2, toward.x - p.m.x)) * k, z = p.m.z + Math.max(-2, Math.min(2, toward.z - p.m.z)) * k;
      const id = this.nav!.doorAt.get(this.nav!.cellAt(x, z));
      if (id === undefined) continue;
      const i = this.g.map.interact.findIndex((t) => t.id === id);
      if (i >= 0 && !this.g.states[i]) this.g.act(p, { k: 'use', id });
      return;
    }
  }
  private ability(p: Player, a: Ability, aim: V3): void {
    if (this.g.now < (p.cd[a] ?? 0) || (ABILITIES[a].uses && !p.uses[a])) return;
    this.g.act(p, { k: 'ability', a, aim });
  }
  private sees(p: Player, x: number, y: number, z: number): boolean {
    return this.g.world.los({ x: p.m.x, y: p.m.y + HUMAN.eye, z: p.m.z }, { x, y: y + 0.5, z }, (s) => s.kind === 'p' && Math.hypot(s.x - x, s.z - z) < 0.6);
  }

  // ───────── prop ─────────
  /** Chỗ cấm trốn: cửa, cổng dịch chuyển, bệ nhún, vùng nguy hiểm, đường xe chạy. */
  private bad(x: number, z: number): boolean {
    const m = this.g.map;
    if (m.interact.some((i) => (i.kind === 'door' && Math.hypot(i.x - x, i.z - z) < 2.4) || (i.kind === 'teleport' && Math.hypot(i.x - x, i.z - z) < 2.8))) return true;
    if (m.zones.some((o) => (o.kind === 'pad' || o.kind === 'hurt' || o.kind === 'water' || o.kind === 'wind') && Math.abs(o.x - x) < o.hx + 0.8 && Math.abs(o.z - z) < o.hz + 0.8)) return true;
    if (m.placed.some((q) => /doorway|\/arch|gate|Door/.test(q.m) && Math.hypot(q.x - x, q.z - z) < 2.4)) return true;
    return m.movers.some((v) => {
      const pts = v.loop ? [...v.path, v.path[0]] : v.path;
      return pts.some(([bx, bz], i) => {
        if (!i) return false;
        const [ax, az] = pts[i - 1], dx = bx - ax, dz = bz - az;
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - ax - dx * k, z - az - dz * k) < 2;
      });
    });
  }
  private fits(x: number, z: number, y0: number, m: string): V3 | null {
    const body = bodyOf(m), y = this.g.world.groundAt(x, z, body.radius * 0.7, y0 + 0.3);
    return Math.abs(y - y0) < 0.15 && this.g.world.isFree(x, y + 0.02, z, body) && !this.bad(x, z) ? { x, y, z } : null;
  }
  /** Chỗ đứng cho model của q, sát cạnh món n (mặc định chính nó), thẳng hàng theo hướng của n. */
  private beside(q: Placed, n: Placed = q, gap = 0.25): V3 | null {
    const [qw, , qd] = sizeOf(q.m), [nw, , nd] = sizeOf(n.m), w = (qw + nw) / 2 + gap, d = (qd + nd) / 2 + gap, a = (n.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const offs: [number, number][] = [[w, 0], [-w, 0], [0, d], [0, -d]];
    offs.sort(() => Math.random() - 0.5);
    for (const [ox, oz] of offs) {
      const at = this.fits(n.x + ox * c + oz * s, n.z - ox * s + oz * c, n.y, q.m);
      if (at) return at;
    }
    return null;
  }
  /** Chỗ nấp khác thường quanh q (trong tầm biến hình): cạnh món lớn khác loại, dựa tường/góc, hoặc cạnh món cùng loại nhưng xộc xệch. */
  private varied(q: Placed): { at: V3; face: number } | null {
    const skew = (Math.random() < 0.5 ? -1 : 1) * rand(5, 20) * (Math.PI / 180), gap = rand(0.1, 0.8), how = Math.random();
    if (how < 0.4) {
      const size = Math.max(...sizeOf(q.m));
      const big = this.g.map.placed.filter((n, i) => n.m !== q.m && n.solid && !this.g.broken.has(i) && Math.abs(n.y - q.y) < 0.15 && dist2d(n, q) < 5 && Math.max(...sizeOf(n.m)) > size * 1.3 && Math.max(...sizeOf(n.m)) <= 4);
      const n = big[Math.floor(Math.random() * big.length)];
      const at = n && this.beside(q, n, gap * 0.5);
      return at ? { at, face: (n.r * Math.PI) / 180 + skew } : null;
    }
    if (how < 0.75) {
      const body = bodyOf(q.m);
      for (let k = 0; k < 12; k++) {
        const a = (Math.floor(Math.random() * 4) * Math.PI) / 2, dx = Math.sin(a), dz = Math.cos(a);
        let x = q.x + rand(-4, 4), z = q.z + rand(-4, 4);
        if (!this.fits(x, z, q.y, q.m)) continue;
        // Trượt tới khi chạm tường
        for (let n = 0; n < 20; n++) {
          if (!this.g.world.isFree(x + dx * 0.15, q.y + 0.05, z + dz * 0.15, body)) { const at = this.fits(x, z, q.y, q.m); if (at) return { at, face: a + Math.PI + skew }; break; }
          x += dx * 0.15; z += dz * 0.15;
        }
      }
      return null;
    }
    const at = this.beside(q, q, rand(0.45, 0.9));
    return at ? { at, face: (q.r * Math.PI) / 180 + skew } : null;
  }
  private pickSpot(p: Player, b: Brain, awayFrom: V3, far: boolean): void {
    const g = this.g, nav = this.nav!;
    if (this.pathBudget <= 0) return;
    const list = g.map.placed.filter((q, i) => q.prop && !g.broken.has(i) && Math.max(...sizeOf(q.m)) <= 2.6 && q.y < 3);
    if (!list.length) return;
    const comp = nav.compAt(p.m.x, p.m.z), reach = g.phase === 'hide' ? 45 : far ? 30 : 16;
    const cand: { q: Placed; at: V3; face: number; score: number }[] = [];
    const odd = Math.random() < VARIED;
    for (let k = 0; k < 60 && cand.length < 14; k++) {
      // Kiểu khác thường tìm không ra thì quay về xếp cạnh đồ giống
      const vary = odd && k < 45;
      if (k === 45 && cand.length) break;
      const q = list[Math.floor(Math.random() * list.length)];
      if (dist2d(p.m, q) > reach || (far && dist2d(p.m, q) < 5)) continue;
      const same = list.reduce((n, o) => n + (o !== q && o.m === q.m && dist2d(o, q) < 5 ? 1 : 0), 0);
      const v = vary ? this.varied(q) : null, at = vary ? v?.at : this.beside(q);
      if (!at || nav.nearest(at.x, at.z, comp, 1) < 0) continue;
      const walls = nav.walls(nav.nearest(at.x, at.z));
      if (!vary && !same && walls < 2) continue; // đứng trơ giữa sàn
      const score = Math.min(4, same) * 2 + Math.min(30, dist2d(q, awayFrom)) * 0.25 + Math.min(4, walls) - (this.used.includes(`${Math.round(q.x)},${Math.round(q.z)}`) ? 6 : 0) + Math.random() * 4;
      cand.push({ q, at, face: v ? v.face : (q.r * Math.PI) / 180, score });
    }
    cand.sort((x, y) => y.score - x.score);
    const best = cand[0];
    if (!best || !this.go(p, b, best.at, far)) return;
    // Đoạn cuối đi đúng tới chỗ đã tính
    b.path.push(best.at); b.face = best.face; b.spot = best.q; b.anchor = best.at; b.state = 'go';
    this.used.push(`${Math.round(best.q.x)},${Math.round(best.q.z)}`);
    if (this.used.length > 40) this.used.shift();
  }
  private disguise(p: Player, b: Brain): void {
    const g = this.g, q = b.spot, i = q ? g.map.placed.indexOf(q) : -1;
    if (q && i >= 0 && p.d !== q.m) g.act(p, { k: 'morph', i });
    if (p.d) return;
    // Không có chỗ định trước: mượn món gần nhất
    let best = -1, bd = 8;
    g.map.placed.forEach((o, j) => { const d = dist2d(p.m, o); if (o.prop && !g.broken.has(j) && d < bd && Math.max(...sizeOf(o.m)) <= 2.6) { best = j; bd = d; } });
    if (best >= 0) g.act(p, { k: 'morph', i: best }); else this.ability(p, 'random', p.m);
  }
  /** Có thợ săn nào đang nhìn về phía này không. */
  private watched(p: Player): boolean {
    return this.g.players.some((h) => h.active && h.team === 'hunter' && dist2d(h.m, p.m) < VIEW
      && (dist2d(h.m, p.m) < 4 || Math.abs(angDiff(Math.atan2(p.m.x - h.m.x, p.m.z - h.m.z), h.m.yaw)) < 1.3) && this.sees(h, p.m.x, p.m.y, p.m.z));
  }
  private thinkProp(p: Player, b: Brain): void {
    const g = this.g, now = g.now;
    const hunters = g.players.filter((q) => q.active && q.team === 'hunter');
    let near: Player | null = null, nd = VIEW;
    if (g.phase === 'hunt') for (const h of hunters) { const d = dist2d(p.m, h.m); if (d < nd && this.sees(p, h.m.x, h.m.y, h.m.z)) { near = h; nd = d; } }
    const hurt = p.lastHurt > b.seenHurt;
    b.seenHurt = p.lastHurt;
    if (hurt) {
      const threat: V3 = near ? near.m : hunters[0]?.m ?? p.m;
      p.lock = false; b.sprint = true; b.dash = true;
      this.ability(p, 'decoy', p.m);
      if (near && nd < 9 && Math.random() < 0.6) this.ability(p, 'flash', { x: near.m.x, y: near.m.y, z: near.m.z });
      this.ability(p, Math.random() < 0.5 ? 'cloak' : 'shield', p.m);
      if (b.state !== 'flee') { this.pickSpot(p, b, threat, true); if (b.path.length) b.state = 'flee'; }
      return;
    }
    if (b.state === 'hide') {
      if (!p.d) { this.disguise(p, b); return; }
      p.lock = Math.abs(angDiff(b.wantYaw, p.m.yaw)) < 0.03; // quay xong mới khoá
      if (b.relocate > now && !this.watched(p)) {
        b.relocate = 0; p.lock = false; b.sprint = false;
        this.pickSpot(p, b, hunters[0]?.m ?? p.m, false);
        return;
      }
      if (g.phase === 'hunt' && now >= b.nextTaunt) {
        b.nextTaunt = now + rand(25, 60);
        if (!near && !hunters.some((h) => dist2d(h.m, p.m) < 12)) this.ability(p, 'taunt', p.m);
      }
      return;
    }
    if (!b.path.length) {
      if (b.spot && b.anchor && dist2d(p.m, b.anchor) < 1.5) {
        this.disguise(p, b);
        if (p.d) { b.state = 'hide'; b.wantYaw = b.face; }
      } else this.pickSpot(p, b, g.map.hunterSpawns[0] ?? p.m, false);
      // Hết cách tìm chỗ: trốn tại chỗ
      if (g.phase === 'hunt' && !b.path.length && b.state !== 'hide') { this.disguise(p, b); if (p.d) b.state = 'hide'; }
    }
    if (g.phase === 'hunt' && !p.d) this.disguise(p, b);
  }

  // ───────── thợ săn ─────────
  private visible(p: Player, b: Brain): Seen[] {
    const g = this.g, out: Seen[] = [];
    const inView = (x: number, y: number, z: number) => {
      const d = Math.hypot(x - p.m.x, z - p.m.z);
      return d < VIEW && (d < 3 || Math.abs(angDiff(Math.atan2(x - p.m.x, z - p.m.z), b.yaw)) < 1.25) && this.sees(p, x, y, z);
    };
    for (const q of g.players) if (q.active && q.team === 'prop' && g.now >= q.cloakUntil && inView(q.m.x, q.m.y, q.m.z))
      out.push({ key: 'p' + q.id, x: q.m.x, y: q.m.y, z: q.m.z, m: q.d, yaw: q.m.yaw, speed: Math.hypot(q.m.vx, q.m.vz) + Math.abs(q.m.vy), hurt: g.now < q.revealUntil });
    for (const d of g.decoys) if (inView(d.x, d.y, d.z)) out.push({ key: 'd' + d.id, x: d.x, y: d.y, z: d.z, m: d.m, yaw: d.yaw, speed: 0, hurt: false });
    return out;
  }
  private thinkHunter(p: Player, b: Brain): void {
    const g = this.g, now = g.now, lv = this.lv;
    const dt = Math.min(0.5, now - b.lastThink);
    b.lastThink = now;
    if (g.phase === 'hide') { if (Math.random() < 0.05) b.wantYaw = rand(-3.14, 3.14); b.nextProbe = g.ends + lv.grace + rand(0, 0.6) * lv.probe; return; }
    const seen = this.visible(p, b);
    // Đầu giờ còn chưa tập trung
    const warm = g.settings.huntTime - (g.ends - now) < lv.grace ? 0.3 : 1;
    for (const s of seen) {
      let sus = b.sus.get(s.key) ?? 0;
      if (!s.m) sus += 3 * lv.sus * dt; // hình người bộ xương: lộ nhanh
      else {
        if (s.speed > 0.8) sus += 1.5 * lv.sus * warm * dt;
        if (s.hurt) sus += 3 * warm * dt;
        const was = b.checked.get(s.key);
        if (this.odd(s.m, s) && !(was && dist2d(was, s) < 0.3)) sus = Math.max(sus, Math.min(0.99, sus + lv.stare * warm * dt * Math.max(0.2, 1 - dist2d(p.m, s) / VIEW)));
      }
      b.sus.set(s.key, Math.min(2, sus));
    }
    for (const [k, v] of b.sus) if (!seen.some((s) => s.key === k)) { if (v < 0.05) b.sus.delete(k); else b.sus.set(k, v - v * 0.2 * dt); }
    const target = seen.filter((s) => (b.sus.get(s.key) ?? 0) >= 1).sort((a, c) => dist2d(p.m, a) - dist2d(p.m, c))[0];

    if (target) {
      if (b.target?.key !== target.key) { b.target = { key: target.key, since: now }; b.path = []; }
      this.attack(p, b, target, now - b.target.since >= lv.react);
      return;
    }
    // Mất dấu mục tiêu: chạy tới chỗ thấy lần cuối
    if (b.target) { b.target = null; b.path = []; b.pause = 0; }
    if (now >= b.nextProbe && p.hp > g.settings.penalty * 2) this.probe(p, b, seen);
    if (p.ammo[p.w] < WEAPONS[p.w].mag / 3) g.act(p, { k: 'reload' });
    if (b.poi && dist2d(p.m, b.poi) < 6) {
      if (g.settings.huntTime - (g.ends - now) > lv.grace && Math.random() < lv.scan) this.ability(p, 'scan', p.m);
      if (Math.random() < 0.05) this.ability(p, 'drone', b.poi);
      if (Math.random() < 0.03) this.ability(p, 'trap', p.m);
      if (dist2d(p.m, b.poi) < 2.5 || !b.path.length) { b.poi = null; b.pause = now + rand(0.8, 2.2); b.wantYaw = b.yaw + rand(-2, 2); }
    }
    if (now < b.pause) { if (Math.random() < 0.15) b.wantYaw = b.yaw + rand(-1.5, 1.5); return; }
    if (b.path.length) return;
    let to: V3 | null = b.poi;
    if (!to) {
      // Tuần tra: ưu tiên khu xa, chưa ngó tới
      const props = g.map.placed.filter((q) => q.prop);
      for (let k = 0; k < 6 && props.length; k++) {
        const q = props[Math.floor(Math.random() * props.length)];
        to = q;
        if (dist2d(p.m, q) > 8 && !b.checked.has('r' + g.map.placed.indexOf(q))) break;
      }
      to ??= g.map.propSpawns[0] ?? null;
      if (Math.random() < 0.2) this.ability(p, 'rally', p.m);
    }
    if (to && !this.go(p, b, to, !!b.poi) && this.pathBudget > 0) b.poi = null;
  }
  /** Món không nằm đúng chỗ trong bản đồ. */
  private odd(m: string, at: { x: number; z: number }): boolean {
    return !this.g.map.placed.some((q) => q.m === m && Math.hypot(q.x - at.x, q.z - at.z) < 0.6);
  }
  /** Bắn thử một món đáng ngờ trong tầm mắt: đồ lạ chỗ dễ bị chọn hơn, nhưng vẫn có lúc bắn nhầm đồ thật. */
  private probe(p: Player, b: Brain, seen: Seen[]): void {
    const g = this.g, lv = this.lv;
    const facing = (o: { x: number; z: number }) => Math.abs(angDiff(Math.atan2(o.x - p.m.x, o.z - p.m.z), b.yaw)) < 1;
    const list: { key: string; x: number; y: number; z: number; h: number; w: number }[] = [];
    const add = (key: string, o: V3, m: string, odd: boolean) => {
      const was = b.checked.get(key), d = dist2d(p.m, o);
      if (d > 11 || !facing(o) || (was && dist2d(was, o) < 0.3)) return;
      const w = (1 + (odd ? lv.odd : 0)) * (b.poi && dist2d(b.poi, o) < 4 ? 3 : 1) * (1 + (b.sus.get(key) ?? 0) * 4);
      list.push({ key, x: o.x, y: o.y, z: o.z, h: sizeOf(m)[1], w });
    };
    for (const s of seen) if (s.m) add(s.key, s, s.m, this.odd(s.m, s));
    g.map.placed.forEach((q, i) => { if (q.prop && !q.explosive && !g.broken.has(i) && dist2d(p.m, q) < 11 && facing(q) && this.sees(p, q.x, q.y, q.z)) add('r' + i, q, q.m, false); });
    for (let i = list.length - 1; i >= 0; i--) if (this.blast(p, list[i])) list.splice(i, 1);
    if (!list.length) return;
    let r = Math.random() * list.reduce((n, o) => n + o.w, 0);
    const t = list.find((o) => (r -= o.w) <= 0) ?? list[0];
    b.wantYaw = Math.atan2(t.x - p.m.x, t.z - p.m.z);
    if (Math.abs(angDiff(b.wantYaw, b.yaw)) > 0.3) { b.pause = g.now + 0.3; return; } // quay mặt đã
    b.nextProbe = g.now + rand(0.6, 1.4) * lv.probe;
    b.pause = g.now + 0.5;
    b.checked.set(t.key, { x: t.x, y: t.y, z: t.z });
    if (p.w !== 0) g.act(p, { k: 'weapon', w: 0 });
    g.act(p, { k: 'fire', w: 0, aim: { x: t.x, y: t.y + t.h / 2, z: t.z }, at: g.now });
  }
  private attack(p: Player, b: Brain, s: Seen, ready: boolean): void {
    const g = this.g, lv = this.lv, d = dist2d(p.m, s);
    const h = s.m ? bodyOf(s.m).height : HUMAN.height;
    b.wantYaw = Math.atan2(s.x - p.m.x, s.z - p.m.z);
    b.poi = { x: s.x, y: s.y, z: s.z };
    const weapon = d < 6 ? 1 : d > 18 ? 2 : 0;
    if (p.w !== weapon && !p.reloadEnd) g.act(p, { k: 'weapon', w: weapon });
    const end = b.path[b.path.length - 1];
    if (d < 3) b.path = [];
    else if (d > 5 && (!end || dist2d(end, s) > 3)) this.go(p, b, s, true);
    // Chỉ bắn khi đã quay mặt gần đúng hướng
    if (!ready || Math.abs(angDiff(b.wantYaw, b.yaw)) > 0.3) return;
    // Đồ nổ sát bên: chỉ nín khi máu thấp, nếu không thì nấp cạnh thùng nổ là bất tử
    if (p.hp <= 50 && this.blast(p, s)) return;
    if (d < FX.hammer.range && Math.random() < 0.3) { this.ability(p, 'hammer', s); return; }
    if (d > 5 && d < 15 && Math.random() < 0.05) this.ability(p, 'grenade', { x: s.x, y: s.y + 1, z: s.z });
    const e = lv.err * d * (s.speed > 2 ? 1.8 : 1);
    g.act(p, { k: 'fire', w: p.w, aim: { x: s.x + rand(-e, e), y: s.y + h * 0.5 + rand(-e, e) * 0.5, z: s.z + rand(-e, e) }, at: g.now - 0.05 });
  }
}
