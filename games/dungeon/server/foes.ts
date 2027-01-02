// Cá tính sáu loài quái. Mọi đòn đều báo trước bằng tele nên né được.
import { CHAPTER_DMG, ENEMIES, LEAP, LEVEL, MAX_FOES, MOVE, SCALE, SMOKE, STATUS, hardOf } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { isHen } from '../shared/smoke.ts';
import { onRaft } from '../shared/raft.ts';
import { angDiff, yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import { grooveAt } from '../shared/tide.ts';
import type { EnemyKind, GameEvent, V2 } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Nav } from './nav.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim, TeleOpts } from './sim.ts';

export const SPAWN_GRACE = 0.8;
const MELEE_SLOTS = 3, REVIVE_TIME = 2, REVIVE_EVERY = 11, REVIVE_MAX = 3, SKULL_R = 2.4, SKULL_FOE_DMG = 40;

export const helpless = (f: Foe, now: number) => f.stun > now || f.frozen > now || f.groggy > now || (f.lull ?? 0) > now;

/** đang trong cú nhảy, kể cả lúc khuỵu lấy đà: không ai đẩy được */
const flying = (f: Foe, now: number) => !!f.leap && now < f.leap.t1;
/** Chỗ trống gần (x,z) nhất cho thân con này, trong phòng của nó; không có thì trả `back`. */
export function footing(s: { world: World; room(id: number): { x0: number; z0: number; x1: number; z1: number } }, f: Foe, x: number, z: number, back: V2): V2 {
  const r = s.room(f.room), pad = Math.min(f.r, 0.9);
  for (let d = 0; d <= 8; d += 0.25) for (let i = 0; i < (d ? 24 : 1); i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = Math.min(r.x1 - pad, Math.max(r.x0 + pad, x + Math.sin(a) * d)), pz = Math.min(r.z1 - pad, Math.max(r.z0 + pad, z + Math.cos(a) * d));
    if (s.world.free(px, pz, pad)) return { x: px, z: pz };
  }
  return { x: back.x, z: back.z };
}

/** Bỏ người đang đội Mũ Hades; không còn ai thì: quái thường chịu thua, trùm và quái do tầng lái (`must`) vẫn thấy. Người đang là gà cũng không bị nhắm, trừ khi cả nhóm đều là gà. */
export function visible(list: Player[], now: number, must = true): Player[] {
  if (list.some((p) => isHen(p.m)) && !list.every((p) => isHen(p.m))) list = list.filter((p) => !isHen(p.m));
  const seen = list.filter((p) => !(p.hiddenUntil > now));
  return seen.length || !must ? seen : list;
}

export class Foes implements Part {
  private ids = 1;
  private out: V2 = { x: 0, z: 0 };
  private up: Player[] = [];
  private corpses: { room: number; x: number; z: number }[] = [];
  private s: Sim;
  private nav: Nav;
  /** loài do bộ phận của tầng lái: thay cho phần cá tính bên dưới, vẫn được lo choáng, hất và chen nhau */
  readonly brains = new Map<EnemyKind, (f: Foe, p: Player | null, dt: number) => void>();
  /** luật của tầng kéo quái thường tới một chỗ thay vì đuổi người (kiệu hoa); null = đánh người như mọi khi */ drawn?: (f: Foe, p: Player | null) => V2 | null;
  constructor(s: Sim, nav: Nav) { this.s = s; this.nav = nav; }

  /** quiet: không báo sự kiện hiện hình (kẻ đội lốt, bóng ẩn) */
  spawn(kind: EnemyKind, x: number, z: number, room: number, quiet = false): Foe {
    const s = this.s, d = ENEMIES[kind], hp = Math.round(d.hp * (d.boss ? SCALE.boss : SCALE.hp)[s.size - 1]);
    const f: Foe = {
      id: this.ids++, kind, x, z, yaw: 0, vx: 0, vz: 0, kx: 0, kz: 0, hp, mhp: hp, r: d.r, room, act: ACT.IDLE, dead: false,
      wet: 0, oiled: 0, burn: 0, frozen: 0, mark: 0, chill: 0, stun: 0, groggy: 0, spawn: s.now + SPAWN_GRACE, wetBy: 0, oiledBy: 0, frozenBy: 0, markBy: 0, burnBy: 0,
      stagger: 0, immune: false, block: false, taunt: 0, tauntUntil: 0, hist: [],
      ai: { state: 'idle', until: 0, next: s.now + SPAWN_GRACE + s.rand() * 0.8, n: Math.floor(s.rand() * 3), side: s.rand() < 0.5 ? 1 : -1, target: 0, stuck: 0, px: x, pz: z, unstick: 0, revive: s.now + 6, revives: 0, haste: SCALE.haste[s.size - 1] * (d.boss ? LEVEL.bossCd : LEVEL.cd)[s.level] * hardOf('cd', s.chapter, s.level, s.size) },
    };
    // hiện ra đã quay mặt về người gần nhất
    let near = Infinity;
    for (const p of s.alive(s.realmOf(room))) {
      const d = Math.hypot(p.m.x - x, p.m.z - z);
      if (d < near) { near = d; f.yaw = yawTo(x, z, p.m.x, p.m.z); }
    }
    s.foes.set(f.id, f);
    if (!quiet) s.ev({ k: 'spawn', id: f.id, kind, x, z, yaw: f.yaw });
    return f;
  }

  /** Đổi id (và chỗ trong snapshot) của một con: Kẻ Dắt Hồn chia bóng, con thật không được lộ qua số thứ tự. */
  renumber(f: Foe): void { this.s.foes.delete(f.id); f.id = this.ids++; this.s.foes.set(f.id, f); }

  /** Đòn của người chơi trúng quái: ghi xác, ai hất, và ngắt phép dựng xác. */
  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    const f = this.s.foes.get(e.id);
    if (!f) return;
    if (e.by) f.ai.lastBy = e.by;
    // trên bè thì xác trôi mất: không con nào đứng dậy giữa bè
    if (e.kill && !f.ai.revived && !onRaft(this.s.floor, f.room) && (f.kind === 'minion' || f.kind === 'shooter' || f.kind === 'guard')) this.corpses.push({ room: f.room, x: f.x, z: f.z });
    if (e.heavy && !e.blocked && f.ai.state === 'revive') { this.s.cancel(f); f.ai.state = 'idle'; f.act = ACT.IDLE; }
  }
  clearRoom(room: number): void {
    for (const f of this.s.foes.values()) if (f.room === room) { this.s.cancel(f); this.s.foes.delete(f.id); }
    this.corpses = this.corpses.filter((c) => c.room !== room);
  }

  tick(dt: number): void {
    this.up = this.s.up();
    for (const f of this.s.foes.values()) {
      if (f.dead || ENEMIES[f.kind].boss || f.kind === 'pile') continue;
      // đang ngủ hay do bộ phận khác lái (Điện Ngủ)
      if (f.ai.hold || f.held) continue;
      this.think(f, dt);
      if (flying(f, this.s.now)) {
        const at = leapAt(f.leap!, this.s.now);
        f.x = at.x; f.z = at.z; f.kx = f.kz = 0;
      } else this.knock(f, dt);
    }
    this.separate();
  }

  /** Người còn đứng cùng cõi với con này. */
  private around(f: Foe): Player[] { return this.s.alive(this.s.realmOf(f.room)); }
  /** Người bị nhắm: ai đang khiêu khích, không thì người gần nhất (giữ mục tiêu cũ cho đỡ lắc). */
  target(f: Foe): Player | null {
    const s = this.s;
    let best: Player | null = null, bd = Infinity;
    for (const p of visible(this.around(f), s.now, !!ENEMIES[f.kind].boss || this.brains.has(f.kind) || !!f.ai.hold)) {
      if (f.tauntUntil > s.now && p.id === f.taunt) return p;
      const d = Math.hypot(p.m.x - f.x, p.m.z - f.z) - (p.id === f.ai.target ? 2 : 0);
      if (d < bd) { bd = d; best = p; }
    }
    f.ai.target = best?.id ?? 0;
    return best;
  }
  turn(f: Foe, x: number, z: number, rate: number, dt: number): void {
    const d = angDiff(yawTo(f.x, f.z, x, z), f.yaw);
    f.yaw = angDiff(f.yaw + Math.max(-rate * dt, Math.min(rate * dt, d)), 0);
  }
  /** Đi theo hướng (dx,dz) đơn vị với phần tốc độ k. */
  step(f: Foe, dx: number, dz: number, k: number, dt: number): void {
    const s = this.s, ai = f.ai;
    if ((f.snare ?? 0) > s.now) return;
    let v = ENEMIES[f.kind].speed * k;
    if (f.chill > s.now) v *= STATUS.chillSlow;
    if (f.oiled > s.now) v *= STATUS.oilSlow;
    v *= f.pace ?? 1;
    // đứng ì một chỗ thì lách ngang một quãng
    ai.stuck += dt;
    if (ai.stuck >= 0.6) {
      if (Math.hypot(f.x - ai.px, f.z - ai.pz) < v * 0.15) { ai.unstick = s.now + 0.45; ai.side = -ai.side; }
      ai.stuck = 0; ai.px = f.x; ai.pz = f.z;
    }
    if (ai.unstick > s.now) { const t = dx; dx = -dz * ai.side; dz = t * ai.side; }
    f.x += dx * v * dt; f.z += dz * v * dt; f.vx = dx * v; f.vz = dz * v;
    f.act = ACT.MOVE;
    s.world.push(f, Math.min(f.r, 0.9));
  }
  /** hướng đi vòng vật cản tới `to` */
  path(f: Foe, to: V2): V2 { return this.nav.dir(f.x, f.z, to.x, to.z, this.out); }
  go(f: Foe, p: Player, k: number, dt: number): void {
    const d = this.nav.dir(f.x, f.z, p.m.x, p.m.z, this.out, p.id);
    this.step(f, d.x, d.z, k, dt);
  }
  private knock(f: Foe, dt: number): void {
    if (!f.kx && !f.kz) return;
    const n = Math.max(1, Math.ceil(Math.hypot(f.kx, f.kz) * dt / 0.3));
    for (let i = 0; i < n; i++) { f.x += (f.kx * dt) / n; f.z += (f.kz * dt) / n; this.s.world.push(f, Math.min(f.r, 0.9)); }
    const damp = Math.max(0, 1 - MOVE.knockDamp * dt);
    f.kx *= damp; f.kz *= damp;
    if (Math.abs(f.kx) + Math.abs(f.kz) < 0.05) f.kx = f.kz = 0;
  }
  private separate(): void {
    const list = this.s.foes;
    for (const a of list.values()) {
      if (a.dead || a.kind === 'pile' || a.ai.hold || a.held || a.kind === 'moth' || flying(a, this.s.now)) continue;
      let moved = false;
      const ox = a.x, oz = a.z;
      for (const b of list.values()) {
        if (a === b || b.dead || b.held || b.kind === 'moth' || flying(b, this.s.now)) continue;
        const dx = a.x - b.x, dz = a.z - b.z, min = (a.r + b.r) * 0.9, d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2), k = ((min - d) * ENEMIES[b.kind].mass) / (ENEMIES[a.kind].mass + ENEMIES[b.kind].mass) * 0.5;
        const nx = d > 1e-4 ? dx / d : Math.cos(a.id), nz = d > 1e-4 ? dz / d : Math.sin(a.id);
        a.x += nx * k; a.z += nz * k; moved = true;
      }
      for (const p of this.up) {
        const dx = a.x - p.m.x, dz = a.z - p.m.z, min = a.r + MOVE.radius * 0.8, d = Math.hypot(dx, dz);
        if (d < min && d > 1e-4) { a.x += (dx / d) * (min - d); a.z += (dz / d) * (min - d); moved = true; }
      }
      // chồng sâu vào nhau (vừa đáp giữa đám đông, người lướt vào giữa thân vua) thì giãn ra qua vài tick, không văng cả mét trong một tick
      const far = Math.hypot(a.x - ox, a.z - oz), cap: number = a.ai.slide ?? 0.5;
      if (far > cap) { a.x = ox + (a.x - ox) * cap / far; a.z = oz + (a.z - oz) * cap / far; }
      if (moved) this.s.world.push(a, Math.min(a.r, 0.9));
      // to xác như vua có thể bị ngai hay cột đẩy lọt tường: giữ trong phòng
      const r = this.s.room(a.room), pad = Math.min(a.r, 0.9);
      a.x = Math.min(r.x1 - pad, Math.max(r.x0 + pad, a.x)); a.z = Math.min(r.z1 - pad, Math.max(r.z0 + pad, a.z));
    }
  }

  /** Bắt đầu một đòn: gồng, báo trước, rồi hồi thế `recover` giây. */
  attack(f: Foe, n: number, o: Omit<TeleOpts, 'foe' | 'kind'> & { kind?: TeleOpts['kind'] }, recover: number): { tid: number; delay: number } {
    const s = this.s, t: TeleOpts = { kind: 'danger', ...o, foe: f };
    // vòng dựng xác (ally) không phải đòn đánh người nên giữ nguyên giờ
    if (t.kind !== 'ally') t.delay *= LEVEL.windup[s.level];
    t.dmg *= CHAPTER_DMG[s.chapter]?.[f.kind] ?? 1;
    const tid = s.tele(t);
    s.ev({ k: 'eatk', id: f.id, n, dur: t.delay });
    f.ai.state = 'wind'; f.ai.until = s.now + t.delay; f.ai.rec = recover; f.act = ACT.WINDUP;
    return { tid, delay: t.delay };
  }
  /** true = đang bận với đòn, chưa làm gì khác được. */
  busy(f: Foe): boolean {
    const s = this.s, ai = f.ai;
    if (ai.state === 'idle') return false;
    if (s.now < ai.until) { if (ai.state === 'rec' && ai.until - s.now < ai.rec - 0.25) f.act = ACT.IDLE; return true; }
    if (ai.state === 'wind' || ai.state === 'revive') {
      ai.state = 'rec'; ai.until = s.now + ai.rec; f.act = ACT.STRIKE; ai.next = s.now + ENEMIES[f.kind].cd * (ai.haste ?? 1);
      return true;
    }
    ai.state = 'idle';
    return false;
  }

  /** lợn, gà chạy loạn: không ra khỏi phòng, không xuống vực, xuống nước */
  private pig(f: Foe, dt: number, pace = 1.1): void {
    const s = this.s, ai = f.ai, r = s.room(f.room);
    if (s.now >= (ai.pigTurn ?? 0)) { ai.pigTurn = s.now + 0.4 + s.rand() * 0.5; ai.pigYaw = s.rand() * Math.PI * 2; }
    const dx = Math.sin(ai.pigYaw), dz = Math.cos(ai.pigYaw), x = f.x + dx * 0.6, z = f.z + dz * 0.6, pad = Math.min(f.r, 0.9);
    if (x < r.x0 + pad || x > r.x1 - pad || z < r.z0 + pad || z > r.z1 - pad || !s.world.free(x, z, pad) || (s.floor.tide && grooveAt(s.floor, x, z))) { ai.pigTurn = 0; f.act = ACT.IDLE; return; }
    f.yaw = ai.pigYaw;
    this.step(f, dx, dz, pace, dt);
  }
  /** cả nhóm là gà: chỉ lẽo đẽo đuổi theo chứ không đánh */
  private tail(f: Foe, p: Player, dt: number): void {
    if (Math.hypot(p.m.x - f.x, p.m.z - f.z) > 2.4 + f.r) this.go(f, p, 1, dt);
    this.turn(f, p.m.x, p.m.z, 9, dt);
  }
  /** bị dụ: đi tới điểm dụ rồi quẩn quanh đó */
  private lured(f: Foe, dt: number): void {
    const l = f.lure!;
    if (Math.hypot(l.x - f.x, l.z - f.z) > 1.2 + f.r) { const d = this.path(f, l); this.step(f, d.x, d.z, 1, dt); }
    this.turn(f, l.x, l.z, 6, dt);
  }

  private think(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai;
    f.vx = f.vz = 0;
    if (f.spawn > s.now || helpless(f, s.now)) {
      if (ai.state !== 'idle') { s.cancel(f); ai.state = 'idle'; }
      f.act = ACT.IDLE; f.block = false; ai.skull = undefined;
      return;
    }
    const hen = (f.hen ?? 0) > s.now, pig = (f.pig ?? 0) > s.now || hen;
    if (pig || (f.lure && s.now < f.lure.until)) {
      if (ai.state !== 'idle') { s.cancel(f); ai.state = 'idle'; }
      f.act = ACT.IDLE; f.block = false; ai.skull = undefined;
      return pig ? this.pig(f, dt, hen ? SMOKE.foe.pace : undefined) : this.lured(f, dt);
    }
    const p = this.target(f), own = this.brains.get(f.kind);
    if (p && isHen(p.m)) {
      if (ai.state !== 'idle') { s.cancel(f); ai.state = 'idle'; }
      f.act = ACT.IDLE; f.block = false; ai.skull = undefined;
      return this.tail(f, p, dt);
    }
    if (own) return own(f, p, dt);
    if (f.kind === 'skull') return this.skull(f, p, dt);
    if (f.kind === 'guard') f.block = ai.state === 'idle';
    if (this.busy(f)) return;
    const prize = this.drawn?.(f, p);
    if (prize) {
      f.act = ACT.IDLE;
      if (Math.hypot(prize.x - f.x, prize.z - f.z) > 1.6 + f.r) { const v = this.path(f, prize); this.step(f, v.x, v.z, 1, dt); }
      this.turn(f, prize.x, prize.z, 8, dt);
      return;
    }
    if (!p) { f.act = ACT.IDLE; return; }
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), def = ENEMIES[f.kind], ready = s.now >= ai.next;
    const yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
    f.act = ACT.IDLE;
    switch (f.kind) {
      // xương đội lốt đã lộ mặt và bóng ẩn đánh như lính
      case 'watch': // Mõ Canh đã gọi xong thì đánh yếu như lính
      case 'mimic': case 'lurker': case 'minion': {
        // chỉ ba con gần nhất được áp sát, số còn lại lượn vòng ngoài
        let rank = 0, winding = 0;
        for (const o of s.foes.values()) {
          if (o === f || o.dead || o.kind !== f.kind || o.ai.target !== p.id) continue;
          const od = Math.hypot(p.m.x - o.x, p.m.z - o.z);
          if (od < d || (od === d && o.id < f.id)) rank++;
          if (o.ai.state === 'wind') winding++;
        }
        if (rank < MELEE_SLOTS && winding < MELEE_SLOTS) {
          if (d > def.reach - 0.4) this.go(f, p, 1, dt);
          this.turn(f, p.m.x, p.m.z, 9, dt);
          if (ready && d <= def.reach) { f.yaw = yaw; this.attack(f, 0, { shape: { k: 'cone', r: def.reach, a: 1.6 }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: def.dmg }, 0.5); }
        } else {
          const a = f.id * 2.4 + s.now * 0.25 * ai.side, gx = p.m.x + Math.sin(a) * 3.6, gz = p.m.z + Math.cos(a) * 3.6;
          if (Math.hypot(gx - f.x, gz - f.z) > 0.5) { const v = this.nav.dir(f.x, f.z, gx, gz, this.out); this.step(f, v.x, v.z, d > 6 ? 1 : 0.55, dt); }
          this.turn(f, p.m.x, p.m.z, 9, dt);
        }
        break;
      }
      case 'shooter': {
        const see = s.world.los(f, p.m);
        if (!see || d > 11) this.go(f, p, 1, dt);
        else if (d < 6) this.retreat(f, p.m, dt);
        this.turn(f, p.m.x, p.m.z, 7, dt);
        if (ready && see && d <= def.reach) {
          f.yaw = yaw;
          const l = s.world.ray(f.x, f.z, Math.sin(yaw), Math.cos(yaw), def.reach + 2);
          this.attack(f, 0, { shape: { k: 'line', l, w: 0.7 }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: 0, then: () => s.shoot(f, { yaw, speed: 18, range: def.reach + 3, dmg: def.dmg, look: 'bolt' }) }, 0.5);
        }
        break;
      }
      case 'guard': {
        this.turn(f, p.m.x, p.m.z, 2.4, dt);
        if (d > def.reach - 0.8) this.go(f, p, 1, dt);
        if (ready && d <= def.reach) { f.block = false; this.attack(f, 0, { shape: { k: 'circle', r: def.reach + 0.2 }, x: f.x, z: f.z, delay: def.windup, dmg: def.dmg, push: 7 }, 1.8); }
        break;
      }
      case 'caster': {
        this.turn(f, p.m.x, p.m.z, 7, dt);
        const corpse = ai.revives < REVIVE_MAX && s.now >= ai.revive && s.foes.size < MAX_FOES ? this.corpses.findIndex((c) => c.room === f.room) : -1;
        if (corpse >= 0) {
          const c = this.corpses.splice(corpse, 1)[0];
          ai.revive = s.now + REVIVE_EVERY; ai.revives++;
          this.attack(f, 1, { kind: 'ally', shape: { k: 'circle', r: 1 }, x: c.x, z: c.z, delay: REVIVE_TIME, dmg: 0, then: () => { if (s.foes.size < MAX_FOES) this.spawn('minion', c.x, c.z, f.room).ai.revived = true; } }, 0.4);
          ai.state = 'revive'; f.act = ACT.CAST;
          break;
        }
        const see = s.world.los(f, p.m);
        if (!see || d > 10) this.go(f, p, 1, dt);
        else if (d < 6) this.retreat(f, p.m, dt);
        if (ready && d <= def.reach) this.attack(f, 0, { shape: { k: 'circle', r: 2.2 }, x: p.m.x, z: p.m.z, delay: def.windup, dmg: def.dmg }, 0.6);
        break;
      }
      case 'brute': this.brute(f, p, d, yaw, ready, dt); break;
    }
  }
  retreat(f: Foe, from: V2, dt: number): void {
    const d = Math.hypot(f.x - from.x, f.z - from.z) || 1;
    let dx = (f.x - from.x) / d, dz = (f.z - from.z) / d;
    // lưng chạm tường thì trượt ngang
    if (!this.s.world.free(f.x + dx, f.z + dz, f.r)) { const t = dx; dx = -dz * f.ai.side; dz = t * f.ai.side; }
    this.step(f, dx, dz, 0.8, dt);
  }
  private brute(f: Foe, p: Player, d: number, yaw: number, ready: boolean, dt: number): void {
    const s = this.s, def = ENEMIES.brute, ai = f.ai;
    this.turn(f, p.m.x, p.m.z, 4, dt);
    // kẹt sau vật cản thì cũng nhảy, khỏi đứng nhìn nhau
    const leap = ready && !((f.snare ?? 0) > s.now) && d < 11 && (ai.n % 3 === 2 || d > 6 || !s.world.los(f, p.m));
    if (!leap && d > def.reach - 0.8) this.go(f, p, 1, dt);
    if (leap) {
      // chỗ đáp chốt trước khi báo: vòng báo, sát thương và thân cùng một điểm
      const { x, z } = footing(s, f, p.m.x, p.m.z, f);
      f.yaw = yawTo(f.x, f.z, x, z); ai.n = 0; f.kx = f.kz = 0;
      // trừ một chút để sai số cộng dồn của đồng hồ không đẩy lúc đáp sang tick sau
      const { tid, delay } = this.attack(f, 2, { shape: { k: 'circle', r: 3 }, x, z, delay: LEAP.delay - 1e-6, dmg: def.dmg, push: 8, then: () => { f.x = x; f.z = z; s.world.push(f, 0.9); } }, 0.9);
      const up = Math.min(LEAP.maxUp, LEAP.up + Math.hypot(x - f.x, z - f.z) * LEAP.perM);
      f.leap = { fx: f.x, fz: f.z, x, z, t0: s.now + delay * (LEAP.crouch / LEAP.delay), t1: s.now + delay, up };
      s.ev({ k: 'leap', id: f.id, tid, ...f.leap });
    } else if (ready && d <= def.reach) {
      f.yaw = yaw;
      const n = ai.n++ % 2;
      this.attack(f, n, { shape: n === 0 ? { k: 'line', l: def.reach + 1.2, w: 1.8 } : { k: 'cone', r: def.reach, a: 3.4 }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: n === 0 ? def.dmg * 1.2 : def.dmg, push: n === 0 ? 4 : 9 }, 0.8);
    }
  }
  private skull(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, def = ENEMIES.skull;
    const fuse = def.windup * LEVEL.windup[s.level];
    const boom = (): TeleOpts => ({
      kind: 'danger', shape: { k: 'circle', r: SKULL_R }, x: f.x, z: f.z, delay: fuse, dmg: def.dmg, push: 8, foe: f,
      then: () => {
        const by = s.all().find((q) => q.id === ai.lastBy) ?? null;
        f.dead = true; f.hp = 0;
        s.ev({ k: 'boom', x: f.x, z: f.z, r: SKULL_R });
        for (const o of s.foes.values()) if (o !== f && !o.dead && Math.hypot(o.x - f.x, o.z - f.z) <= SKULL_R + o.r) s.hurtFoe(o, { by, dmg: SKULL_FOE_DMG, chained: true });
      },
    });
    if (ai.skull) {
      f.act = ACT.WINDUP;
      // bị hất đi thì vòng nổ dời theo: huỷ ngay, dừng lại thì gồng lại từ đầu
      if (ai.lit && Math.hypot(f.x - ai.skull.x, f.z - ai.skull.z) > 0.6) { s.cancel(f); ai.lit = false; }
      if (!ai.lit && Math.abs(f.kx) + Math.abs(f.kz) < 2) { ai.skull = boom(); s.tele(ai.skull); ai.lit = true; }
      return;
    }
    if (!p) { f.act = ACT.IDLE; return; }
    this.turn(f, p.m.x, p.m.z, 10, dt);
    if (Math.hypot(p.m.x - f.x, p.m.z - f.z) > def.reach + 0.2) return this.go(f, p, 1, dt);
    ai.skull = boom(); ai.lit = true;
    s.tele(ai.skull);
    s.ev({ k: 'eatk', id: f.id, n: 0, dur: fuse });
    f.act = ACT.WINDUP;
  }
}
