// Quái theo ổ: thơ thẩn, đuổi, báo trước rồi lao, về ổ khi đi xa. Gục thì sinh lại lúc không ai ở gần.
import { clamp, wrap } from '@hub/core/math.ts';
import { BODY, DT, FOE } from '../shared/config.ts';
import { CAMP_R } from '../shared/map.ts';
import type { SnapFoe, V2, V3 } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Player } from './player.ts';

/** không vào trại */
const KEEP = CAMP_R + 2;
/** số mốc vị trí giữ để bù trễ: hơn 0,35 giây */
const HISTORY = 26;
/** sau một cú khựng, chừng này giây không khựng nữa: bắn liên tục không khoá cứng được quái */
const POISE = 0.9;

export interface Foe extends V3 {
  id: number; nest: number; yaw: number; hp: number; st: SnapFoe['st'];
  /** giây còn lại của trạng thái */ t: number;
  rest: number; poise: number; angry: number; home: boolean; bit: Set<number>;
  wx: number; wz: number; wait: number;
  hist: { t: number; x: number; y: number; z: number }[];
}
export interface FoeHost {
  readonly world: World; readonly now: number;
  rand(): number;
  players(): Player[];
  carrying(p: Player): boolean;
  tele(f: Foe): void;
  bite(f: Foe, p: Player): void;
}

export class Foes {
  list: Foe[] = [];
  /** mỗi con đã gục một mục: ổ nào, bao lâu rồi */
  private gone: { nest: number; t: number }[] = [];
  private ids = 1;
  private host: FoeHost;
  constructor(host: FoeHost) { this.host = host; this.reset(); }

  reset(): void {
    this.list = []; this.gone = [];
    this.host.world.map.nests.forEach((_, n) => { for (let k = 0; k < FOE.perNest; k++) this.spawn(n, k); });
  }
  private spawn(nest: number, k: number): void {
    const n = this.host.world.map.nests[nest], a = (k / FOE.perNest) * Math.PI * 2 + this.host.rand();
    const f: Foe = { id: this.ids++, nest, x: n.x + Math.sin(a) * 2.5, y: 0, z: n.z + Math.cos(a) * 2.5, yaw: a, hp: FOE.hp, st: 0, t: 0, rest: 0, poise: 0, angry: 0, home: false, bit: new Set(), wx: n.x, wz: n.z, wait: 0, hist: [] };
    this.host.world.push({ x: f.x, z: f.z, vx: 0, vz: 0 }, FOE.r, -1e3);
    this.settle(f);
    this.list.push(f);
  }
  /** vị trí của quái vào lúc t */
  past(f: Foe, t: number): V3 {
    for (let i = f.hist.length - 1; i >= 0; i--) if (f.hist[i].t <= t + 1e-6) return f.hist[i];
    return f.hist[0] ?? f;
  }
  /** Trúng đạn: khựng, cả ổ nổi giận. Trả true nếu con này gục. */
  hit(f: Foe, dmg: number, by: number): boolean {
    f.hp -= dmg;
    for (const q of this.list) if (q.nest === f.nest && q.st !== 5) { q.angry = by; q.home = false; }
    if (f.hp <= 0) { f.hp = 0; f.st = 5; f.t = 1.5; this.gone.push({ nest: f.nest, t: 0 }); return true; }
    if (f.poise <= 0 && f.st !== 3) { f.st = 4; f.t = FOE.stagger; f.poise = POISE; }
    return false;
  }

  tick(): void {
    const all = this.host.players();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      if (f.st === 5) { if ((f.t -= DT) <= 0) this.list.splice(i, 1); continue; }
      this.think(f, all);
      this.settle(f);
      const h = f.hist.length >= HISTORY ? f.hist.shift()! : { t: 0, x: 0, y: 0, z: 0 };
      h.t = this.host.now; h.x = f.x; h.y = f.y; h.z = f.z;
      f.hist.push(h);
    }
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const g = this.gone[i], n = this.host.world.map.nests[g.nest];
      g.t += DT;
      if (g.t < FOE.respawn || all.some((p) => !p.awaySince && Math.hypot(p.m.x - n.x, p.m.z - n.z) < FOE.respawnClear)) continue;
      this.gone.splice(i, 1);
      this.spawn(g.nest, i);
    }
  }
  /** tách nhau, ra khỏi đá, không vào trại, đặt xuống đất */
  private settle(f: Foe): void {
    for (const q of this.list) {
      if (q === f || q.st === 5) continue;
      const dx = f.x - q.x, dz = f.z - q.z, d = Math.hypot(dx, dz), min = FOE.r * 2;
      if (d < min && d > 1e-4) { f.x += (dx / d) * (min - d) * 0.5; f.z += (dz / d) * (min - d) * 0.5; }
    }
    const b = { x: f.x, z: f.z, vx: 0, vz: 0 };
    this.host.world.push(b, FOE.r, this.host.world.map.height(f.x, f.z));
    const r = Math.hypot(b.x, b.z);
    if (r < KEEP && r > 1e-4) { b.x *= KEEP / r; b.z *= KEEP / r; }
    f.x = b.x; f.z = b.z; f.y = this.host.world.map.height(f.x, f.z);
  }
  private sees(f: Foe, p: Player): boolean {
    const o = { x: f.x, y: f.y + 0.8, z: f.z }, dx = p.m.x - o.x, dy = p.m.y + 1 - o.y, dz = p.m.z - o.z, l = Math.hypot(dx, dy, dz);
    return l < 1e-3 || this.host.world.rayGround(o, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 0.05;
  }
  /** người đáng đánh nhất: ai đang cầm lõi trước, rồi tới người gần */
  private target(f: Foe, all: Player[]): Player | null {
    let best: Player | null = null, score = Infinity;
    for (const p of all) {
      if (!p.active || Math.hypot(p.m.x, p.m.z) <= KEEP) continue;
      const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
      if (f.angry ? d > FOE.leash : d > FOE.sight || !this.sees(f, p)) continue;
      const s = d - (this.host.carrying(p) ? 1000 : 0);
      if (s < score) { score = s; best = p; }
    }
    return best;
  }
  private walk(f: Foe, to: V2, speed: number): void {
    let dx = to.x - f.x, dz = to.z - f.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.3) { f.st = 0; return; }
    dx /= l; dz /= l;
    // lách: vật chắn trước mặt thì cộng thêm hướng tiếp tuyến về phía thoáng hơn
    let sx = dx, sz = dz;
    for (const s of this.host.world.near(f.x, f.z)) {
      const ox = s.x - f.x, oz = s.z - f.z, d = Math.hypot(ox, oz), ahead = ox * dx + oz * dz;
      if (ahead <= 0 || ahead > l || d > s.r + FOE.r + 1) continue;
      const side = ox * dz - oz * dx > 0 ? -1 : 1, k = 1.4 * clamp(1 - (d - s.r - FOE.r), 0, 1);
      sx += dz * side * k; sz -= dx * side * k;
    }
    const n = Math.hypot(sx, sz) || 1;
    f.x += (sx / n) * speed * DT; f.z += (sz / n) * speed * DT;
    f.yaw = wrap(f.yaw + wrap(Math.atan2(sx, sz) - f.yaw) * 0.2);
    f.st = 1;
  }
  private think(f: Foe, all: Player[]): void {
    f.poise -= DT;
    const nest = this.host.world.map.nests[f.nest];
    if (f.st === 4) { if ((f.t -= DT) <= 0) f.st = 0; return; }
    if (f.st === 2) { if ((f.t -= DT) <= 1e-9) { f.st = 3; f.t = FOE.lunge; f.bit.clear(); } return; }
    if (f.st === 3) {
      f.x += Math.sin(f.yaw) * FOE.lungeSpeed * DT; f.z += Math.cos(f.yaw) * FOE.lungeSpeed * DT;
      for (const p of all) {
        if (!p.active || f.bit.has(p.id) || Math.abs(p.m.y - f.y) > 1.4 || Math.hypot(p.m.x - f.x, p.m.z - f.z) > FOE.r + BODY.r + 0.15) continue;
        // một cú lao chỉ trúng một người
        for (const q of all) f.bit.add(q.id);
        this.host.bite(f, p);
      }
      if ((f.t -= DT) <= 0) { f.st = 0; f.rest = FOE.rest; }
      return;
    }
    if (f.rest > 0) { f.rest -= DT; f.st = 0; return; }
    const away = Math.hypot(f.x - nest.x, f.z - nest.z);
    if (away > FOE.leash) { f.home = true; f.angry = 0; }
    if (f.home) {
      f.hp = Math.min(FOE.hp, f.hp + FOE.hp * 0.5 * DT);
      if (away < 3) f.home = false; else { this.walk(f, nest, FOE.speed); return; }
    }
    const p = this.target(f, all);
    if (p) {
      const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
      if (d <= FOE.reach && this.sees(f, p)) {
        f.st = 2; f.t = FOE.tele; f.yaw = Math.atan2(p.m.x - f.x, p.m.z - f.z);
        this.host.tele(f);
      } else this.walk(f, p.m, FOE.speed);
      return;
    }
    f.angry = 0;
    if ((f.wait -= DT) <= 0) {
      f.wait = 2 + this.host.rand() * 4;
      const a = this.host.rand() * Math.PI * 2, d = this.host.rand() * 5;
      f.wx = nest.x + Math.sin(a) * d; f.wz = nest.z + Math.cos(a) * d;
    }
    this.walk(f, { x: f.wx, z: f.wz }, FOE.wander);
  }
}
