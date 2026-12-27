// Màn mở đầu trong tàu Hải Âu: lửa mọc và lan, lỗ thủng hút người, ôm thùng vào khoang trước giờ nổ.
import { DT, REACH, SHIP } from '../shared/config.ts';
import { CRATES, itemIndex, N_ITEMS } from '../shared/data.ts';
import type { ItemId } from '../shared/data.ts';
import { POD, ROOMS } from '../shared/ship.ts';
import type { ShipMap } from '../shared/ship.ts';
import type { ShipState, UseKind, V2 } from '../shared/types.ts';
import type { Host, PrologueApi } from './parts.ts';
import type { Player } from './player.ts';

/** lửa mới không mọc sát người */
const CLEAR = 2;
/** đám cháy ở hành lang tự lụi sau chừng này giây: không khoá kín đường */
const HALL_SEC = 8;
/** bỏ tay thì lửa bùng lại, mỗi giây */
const REGROW = 0.15;
/** lửa gần lỗ thủng nhỏ dần mỗi giây */
const STARVE = 0.08;
/** lửa cách thùng chừng này thì thùng bén */
const NEAR_CRATE = 2.6;
/** đứng trong lửa: giây giữa hai lần bỏng */
const SCORCH = 1;

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
const within = (p: V2, [x0, x1, z0, z1]: readonly [number, number, number, number]) => p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1;

export class Prologue implements PrologueApi {
  readonly state: ShipState;
  over = false;
  private host: Host;
  private map: ShipMap;
  private start: number;
  private next: number = SHIP.calm;
  private events = 0;
  private age = new Map<number, number>();
  private patch = new Map<number, number>();
  private smoke = new Map<number, number>();
  private burnt = new Map<number, number>();
  /** đám cháy đang được dập trong tick này */
  private doused = new Set<number>();

  constructor(host: Host, map: ShipMap) {
    this.host = host; this.map = map; this.start = host.now;
    this.state = { until: host.now + SHIP.sec, fires: [], leaks: [], crates: map.crates.map((c) => ({ x: c.x, z: c.z, k: c.k, by: 0 })) };
  }

  tick(): void {
    if (this.over) return;
    if (this.host.now >= this.state.until - 1e-9) { this.over = true; return; }
    const all = this.host.players();
    if (this.host.now - this.start >= this.next) {
      this.next += SHIP.every / Math.max(1, all.filter((p) => !p.bot && !p.awaySince).length);
      this.incident(all);
    }
    this.fires(all);
    this.crates(all);
    this.doused.clear();
  }
  /** cứ ba lần thì một lần thủng vỏ, còn lại là cháy */
  private incident(all: Player[]): void {
    const s = this.state, holes = this.map.leaks.map((_, i) => i).filter((i) => !s.leaks.includes(i));
    if (++this.events % 3 === 0 && holes.length) {
      const i = holes[Math.floor(this.host.rand() * holes.length)];
      s.leaks.push(i);
      this.host.ev({ e: 'flare', i });
      return;
    }
    if (s.fires.length >= SHIP.maxFires) return;
    let free = this.map.fires.map((_, i) => i).filter((i) => !s.fires.some((f) => f.i === i) && all.every((p) => dist(p.m, this.map.fires[i]) >= CLEAR));
    if (!free.length) return;
    // một nửa là lan: chỗ trống gần đám đang cháy nhất
    if (s.fires.length && this.host.rand() < 0.5) {
      const d = (i: number) => Math.min(...s.fires.map((f) => dist(this.map.fires[f.i], this.map.fires[i])));
      free = [free.reduce((a, b) => (d(b) < d(a) ? b : a))];
    }
    const i = free[Math.floor(this.host.rand() * free.length)];
    s.fires.push({ i, hp: 1 }); this.age.set(i, 0);
    this.host.ev({ e: 'flare', i });
  }
  private out(i: number): void {
    this.state.fires = this.state.fires.filter((f) => f.i !== i);
    this.host.ev({ e: 'fireOut', i });
  }
  private fires(all: Player[]): void {
    for (const f of [...this.state.fires]) {
      const at = this.map.fires[f.i], age = (this.age.get(f.i) ?? 0) + DT;
      this.age.set(f.i, age);
      if (this.state.leaks.some((l) => dist(this.map.leaks[l], at) <= SHIP.suckR)) f.hp -= STARVE * DT;
      else if (!this.doused.has(f.i)) f.hp = Math.min(1, f.hp + REGROW * DT);
      if (f.hp <= 0 || (within(at, ROOMS.hall) && age >= HALL_SEC - 1e-9)) this.out(f.i);
    }
    for (const p of all) {
      const left = (this.smoke.get(p.id) ?? 0) - DT;
      this.smoke.set(p.id, left);
      if (left > 0 || !p.active || !this.state.fires.some((f) => dist(this.map.fires[f.i], p.m) <= SHIP.burn)) continue;
      this.smoke.set(p.id, SCORCH);
      this.host.hurt(p, SHIP.hurt, 0);
    }
  }
  private stow(i: number, id: number): void {
    const c = this.state.crates[i];
    c.by = -1; c.x = POD.x; c.z = POD.z;
    this.host.ev({ e: 'stowed', i, id });
  }
  private crates(all: Player[]): void {
    for (const [i, c] of this.state.crates.entries()) {
      if (c.by > 0) {
        const p = all.find((q) => q.id === c.by);
        if (!p?.active) { c.by = 0; continue; }
        c.x = p.m.x; c.z = p.m.z;
        if (dist(c, POD) <= POD.r) this.stow(i, p.id);
      } else if (c.by === 0) {
        if (!this.state.fires.some((f) => dist(this.map.fires[f.i], c) <= NEAR_CRATE)) { this.burnt.delete(i); continue; }
        const t = (this.burnt.get(i) ?? 0) + DT;
        this.burnt.set(i, t);
        if (t >= SHIP.crate) { c.by = -2; this.host.ev({ e: 'burnt', i }); }
      }
    }
  }

  work(k: UseKind, id: number, p: Player): number {
    if (this.over || !p.active) return 0;
    if (k === 'fire') {
      const f = this.state.fires.find((q) => q.i === id);
      if (!f) return 0;
      f.hp -= DT / SHIP.douse; this.doused.add(id);
      if (f.hp > 1e-9) return 1 - f.hp;
      this.out(id);
      return 1;
    }
    if (k === 'leak') {
      if (!this.state.leaks.includes(id)) return 0;
      const t = (this.patch.get(id) ?? 0) + DT / SHIP.patch;
      this.patch.set(id, t);
      if (t < 1 - 1e-9) return t;
      this.patch.delete(id);
      this.state.leaks = this.state.leaks.filter((l) => l !== id);
      this.host.ev({ e: 'patched', i: id });
      return 1;
    }
    return 0;
  }
  crate(i: number, p: Player): void {
    if (this.over || !p.active) return;
    if (this.state.crates.some((c) => c.by === p.id)) { this.letgo(p); return; }
    const c = this.state.crates[i];
    if (c && c.by === 0 && dist(c, p.m) <= REACH + 0.6) c.by = p.id;
  }
  letgo(p: Player): void {
    const i = this.state.crates.findIndex((c) => c.by === p.id);
    if (i < 0) return;
    const c = this.state.crates[i];
    if (dist(p.m, POD) <= POD.r) { this.stow(i, p.id); return; }
    const b = { x: p.m.x + Math.sin(p.m.yaw) * 0.7, z: p.m.z + Math.cos(p.m.yaw) * 0.7, vx: 0, vz: 0 };
    this.host.world.push(b, 0.35, 0);
    c.by = 0; c.x = b.x; c.z = b.z;
  }
  launch(): void {
    const on = this.host.players().filter((p) => !p.awaySince);
    if (on.length && on.every((p) => within(p.m, ROOMS.bay))) this.over = true;
  }
  loot(): number[] {
    const out = Array<number>(N_ITEMS).fill(0);
    for (const c of this.state.crates) {
      if (c.by !== -1) continue;
      for (const [id, n] of Object.entries(CRATES[c.k].items)) out[itemIndex(id as ItemId)] += n;
    }
    return out;
  }
}
