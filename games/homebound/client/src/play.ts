// Phần thuần của client: dự đoán (StepOpts như server), ngắm trên thế giới cong, giờ trời, HUD, bản lưu. Không DOM, test được.
import { clamp, damp, wrap } from '@hub/core/math.ts';
import { BODY, BOSS, CORE, FLY, FOE, GUN, PUMP_R, THIEF } from '../../shared/config.ts';
import { CAMP_R } from '../../shared/map.ts';
import { goal } from '../../shared/story.ts';
import type { ShipMap } from '../../shared/ship.ts';
import { built, clockAt, dynamicSolids, nightOf, stormOf } from '../../shared/state.ts';
import { BTN, F } from '../../shared/types.ts';
import type { CampState, Input, MoveState, SaveData, SelfState, SnapFoe, SnapLoad, SnapPlayer, V2, V3 } from '../../shared/types.ts';
import { useTarget } from '../../shared/use.ts';
import type { UsePlayer, UseTarget } from '../../shared/use.ts';
import { step } from '../../shared/world.ts';
import type { StepOpts, StepOut, World } from '../../shared/world.ts';
import type { HudState, Sky } from './contracts.ts';
import { flatAt } from './render/bend.ts';

/** dương = bên phải màn hình, khi camera nhìn theo yaw */
export const bearing = (from: V2, to: V2, yaw: number): number => -wrap(Math.atan2(to.x - from.x, to.z - from.z) - yaw);

// ── dự đoán ──
export type Mode = StepOpts['mode'];
/** Những gì client biết từ server mới nhất, đủ để dựng đúng StepOpts và đích phím E. */
export interface Seen {
  me: number; self: SelfState; players: readonly SnapPlayer[]; loads: readonly SnapLoad[]; camp: CampState;
  /** đang chiếu đoạn phim: server đứng yên mọi người */ cine: boolean;
}
type Core = V2 & { y?: number };
/** đồ nặng đang nằm đất hay đã cắm (trừ phần tàu đã vào bệ): vật cản tròn, đúng như Game.stepOpts */
export const coresOf = (loads: readonly SnapLoad[]): Core[] => loads.filter((l) => !l.a && !l.b && (!l.docked || !l.k)).map((l) => ({ x: l.x, z: l.z, y: l.y }));
const heldBy = (loads: readonly SnapLoad[], id: number) => loads.find((l) => l.a === id || l.b === id);
const resting = (s: Seen) => s.cine || s.camp.beds.includes(s.me) || s.camp.seats.includes(s.me);

/** Cách đi theo snapshot; việc đang giữ E tính riêng theo từng input (xem Predict). */
export function baseOpts(s: Seen): StepOpts {
  const held = heldBy(s.loads, s.me), mate = held && s.players.find((p) => p.id === (held.a === s.me ? held.b : held.a));
  const mode: Mode = s.self.wake > 0 ? 'down' : resting(s) ? 'busy' : held ? (mate ? 'duo' : 'drag') : s.self.crate >= 0 ? 'crate' : 'free';
  return { mode, px: mate ? mate.x : 0, pz: mate ? mate.z : 0, cores: coresOf(s.loads) };
}
export const usePlayers = (s: Seen, m: MoveState): UsePlayer[] =>
  s.players.map((p) => (p.id === s.me ? { id: p.id, x: m.x, y: m.y, z: m.z, o2: p.o2, f: p.f } : p));
export function targetOf(w: World, s: Seen, m: MoveState): UseTarget | null {
  return useTarget(w, s.camp, { id: s.me, m, pack: s.self.pack, crate: s.self.crate }, s.loads, usePlayers(s, m));
}

/** Đổi cách đi vì cú bấm E chưa được server xác nhận: áp cho input sau q. */
interface Press { q: number; mode: Mode; cores: Core[]; px: number; pz: number }
export class Predict {
  opts: StepOpts = { mode: 'free', px: 0, pz: 0 };
  private next: Press | null = null;
  private acting = false; private held = 0;
  /** input nào được đoán là đang giữ E làm việc (đứng yên) hoặc vừa bắt đầu (khựng lại) */
  private readonly marks = new Map<number, { busy: boolean; stop: boolean }>();

  reset(): void { this.opts = { mode: 'free', px: 0, pz: 0 }; this.next = null; this.acting = false; this.held = 0; this.marks.clear(); }
  /** gọi mỗi snapshot, trước khi hoà giải */
  sync(s: Seen, ack: number): void {
    this.opts = baseOpts(s);
    if (this.next && ack >= this.next.q) this.next = null;
    for (const q of this.marks.keys()) if (q <= ack) this.marks.delete(q); else break;
  }
  /** cách đi của input q (bản phát lại và bản mới tạo dùng chung) */
  optsFor(q: number): StepOpts {
    const n = this.next, o = n && q > n.q ? { ...this.opts, mode: n.mode, cores: n.cores, px: n.px, pz: n.pz } : this.opts;
    return this.marks.get(q)?.busy && o.mode !== 'down' ? { ...o, mode: 'busy' } : o;
  }
  get mode(): Mode { return this.next?.mode ?? this.opts.mode; }
  /** trước khi bước input mới */
  begin(i: Input): void { this.marks.set(i.q, { busy: this.acting && !!(i.b & BTN.USE), stop: false }); }
  step(w: World, m: MoveState, i: Input): StepOut {
    const out = step(w, m, i, this.optsFor(i.q));
    if (this.marks.get(i.q)?.stop) m.vx = m.vz = 0;
    return out;
  }
  /** sau khi bước input mới: phím E làm gì, theo đúng Game.use. Trả đích nếu vừa bấm một việc bấm. */
  end(w: World, s: Seen, m: MoveState, i: Input): UseTarget | null {
    const pressed = i.b & ~this.held;
    this.held = i.b;
    if (!(i.b & BTN.USE) || s.self.wake > 0 || s.cine) { this.acting = false; return null; }
    const t = targetOf(w, s, m), mark = this.marks.get(i.q)!;
    if (!t || t.hold <= 0 || m.air || m.stun > 0) {
      this.acting = false;
      if (!t || t.hold !== 0 || !pressed) return null;
      this.press(w, s, m, i.q, t);
      return t;
    }
    if (!this.acting) { mark.stop = true; m.vx = m.vz = 0; this.acting = true; }
    return null;
  }
  private press(w: World, s: Seen, m: MoveState, q: number, t: UseTarget): void {
    const base = this.next ?? { mode: this.opts.mode, cores: [...(this.opts.cores ?? [])], px: this.opts.px, pz: this.opts.pz };
    const set = (mode: Mode, o: Partial<Press> = {}) => { this.next = { ...base, mode, ...o, q }; };
    const held = heldBy(s.loads, s.me);
    switch (t.k) {
      case 'letgo': {
        // buông đồ nặng: nó thành vật cản ngay tại chỗ, trừ khi còn người cầm đầu kia
        const alone = held && !(held.a && held.b);
        set('free', alone ? { cores: [...coresOf(s.loads), { x: held.x, z: held.z, y: w.floor(held.x, held.z, held.y) }] } : {});
        break;
      }
      case 'load': {
        const l = s.loads.find((c) => c.k === t.id);
        if (!l || Math.hypot(m.x - l.x, m.z - l.z) > 2) break;
        const mate = s.players.find((p) => p.id === l.a);
        set(mate ? 'duo' : 'drag', { cores: coresOf(s.loads.filter((c) => c.k !== l.k)), px: mate?.x ?? 0, pz: mate?.z ?? 0 });
        break;
      }
      case 'crate': set('crate'); break;
      case 'bed': set(s.camp.beds.includes(s.me) ? 'free' : 'busy'); break;
      case 'seat': set(s.camp.seats.includes(s.me) ? 'free' : 'busy'); break;
    }
  }
}

/** Vật cản, nấm nhún và lỗ hút đổi theo trạng thái: gọi mỗi khi có tin `w`, giống server. */
export function applyWorld(w: World, s: CampState): void {
  w.setDynamic(dynamicSolids(w.map, s));
  w.setHops(s.laid.filter((l) => l.k === 'hop'));
  w.setPulls(s.ship ? s.ship.leaks.map((i) => (w.map as ShipMap).leaks[i]) : []);
}

/** Người khiêng cùng: vị trí mới nhất đẩy tới hiện tại theo vận tốc, dùng cho cả dự đoán và hình. */
export class Mate {
  x = 0; z = 0; id = 0;
  /** người đang cầm cùng theo snapshot, hoặc theo cú bấm đỡ đầu kia vừa đoán */
  who(s: Seen, predict: Predict, m: V2): SnapPlayer | undefined {
    const l = heldBy(s.loads, s.me);
    const id = l ? (l.a === s.me ? l.b : l.a) : predict.mode === 'duo' ? s.loads.find((c) => c.a && !c.b && Math.hypot(c.x - m.x, c.z - m.z) < CORE.grab + 0.5)?.a ?? 0 : 0;
    return s.players.find((p) => p.id === id);
  }
  /** ahead: giây từ lúc snapshot tới giờ; dt 0 = nhảy thẳng tới */
  track(s: Seen, predict: Predict, m: V2, ahead: number, dt: number): void {
    const p = this.who(s, predict, m);
    if (!p) { this.id = 0; return; }
    const t = clamp(ahead, 0, 0.3), k = this.id === p.id && dt ? damp(14, dt) : 1;
    this.x += (p.x + p.vx * t - this.x) * k; this.z += (p.z + p.vz * t - this.z) * k; this.id = p.id;
    this.apply(predict);
  }
  apply(predict: Predict): void { if (this.id) { predict.opts.px = this.x; predict.opts.pz = this.z; } }
}

// ── ngắm và đạn ──
/** cỡ thân quái theo SnapFoe.k (FOES) */
export const FOE_SIZE: readonly { r: number; h: number }[] = [FOE, FLY, THIEF, BOSS];
const sizeOf = (f: SnapFoe) => FOE_SIZE[f.k] ?? FOE;

/** quãng tia (thế giới phẳng) trúng thân quái, Infinity nếu trượt */
export function rayFoe(o: V3, d: V3, f: SnapFoe): number {
  const { r, h } = sizeOf(f), ox = o.x - f.x, oz = o.z - f.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - r * r);
  if (a < 1e-9 || disc <= 0) return Infinity;
  const k = Math.sqrt(disc);
  let t0 = Math.max(0, (-b - k) / a), t1 = (-b + k) / a;
  if (Math.abs(d.y) < 1e-9) { if (o.y < f.y || o.y > f.y + h) return Infinity; }
  else {
    const u = (f.y - o.y) / d.y, v = (f.y + h - o.y) / d.y;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1 ? t0 : Infinity;
}
/** Điểm mà tâm màn hình đang chỉ: đi theo tia nhìn cong từ quãng `from` (qua khỏi người chơi) tới khi chạm đất, vật hay quái. */
export function aimPoint(w: World, eye: V3, dir: V3, from: number, foes: readonly SnapFoe[]): V3 {
  const p = { x: 0, y: 0, z: 0 };
  const hit = (t: number) => {
    flatAt(p, eye, dir, t);
    if (p.y < w.map.height(p.x, p.z)) return true;
    for (const s of w.near(p.x, p.z)) if (p.y < w.map.height(s.x, s.z) + s.h && Math.hypot(p.x - s.x, p.z - s.z) < s.r) return true;
    for (const b of w.map.walls) if (p.y < b.h && Math.abs(p.x - b.x) < b.hx && Math.abs(p.z - b.z) < b.hz) return true;
    return foes.some((f) => { const z = sizeOf(f); return f.st !== 5 && p.y >= f.y && p.y <= f.y + z.h && Math.hypot(p.x - f.x, p.z - f.z) < z.r; });
  };
  const max = from + GUN.range;
  for (let prev = from, t = from; t <= max; prev = t, t += 0.25) {
    if (!hit(t)) continue;
    let lo = prev, hi = t;
    for (let k = 0; k < 8; k++) { const mid = (lo + hi) / 2; if (hit(mid)) hi = mid; else lo = mid; }
    return flatAt(p, eye, dir, hi);
  }
  return flatAt(p, eye, dir, max);
}
/** yaw, pit từ nòng súng của người đứng ở m tới điểm đích */
export function aimAngles(m: V3, to: V3): { yaw: number; pit: number; dist: number } {
  const dx = to.x - m.x, dy = to.y - m.y - BODY.muzzle, dz = to.z - m.z, flat = Math.hypot(dx, dz);
  return { yaw: Math.atan2(dx, dz), pit: clamp(Math.atan2(dy, flat), -1.5, 1.5), dist: Math.hypot(flat, dy) };
}
export const aimDir = (yaw: number, pit: number): V3 => ({ x: Math.sin(yaw) * Math.cos(pit), y: Math.sin(pit), z: Math.cos(yaw) * Math.cos(pit) });
/** đường đạn như server tính (không tản), để vẽ ngay lúc bấm */
export function shotPath(w: World, m: V3, yaw: number, pit: number, foes: readonly SnapFoe[]): { to: V3; hit: 'foe' | 'ground' | 'none' } {
  const o = { x: m.x, y: m.y + BODY.muzzle, z: m.z }, d = aimDir(yaw, pit);
  let t = w.rayGround(o, d, GUN.range), hit: 'foe' | 'ground' | 'none' = t < GUN.range ? 'ground' : 'none';
  for (const f of foes) {
    const k = f.st === 5 ? Infinity : rayFoe(o, d, f);
    if (k < t) { t = k; hit = 'foe'; }
  }
  return { to: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, hit };
}
/** bit nút đang giữ chuột phải hoặc trái */
export const aiming = (b: number): boolean => !!(b & (BTN.AIM | BTN.FIRE));

// ── trời, HUD ──
export function skyOf(s: CampState | null, now: number, out: Sky): Sky {
  const inside = !s || s.place === 'ship', clock = inside ? 0.2 : clockAt(s, now);
  out.clock = clock; out.night = inside ? 0 : nightOf(clock); out.storm = inside ? 0 : stormOf(s, now); out.inside = inside;
  return out;
}
/** chỗ có oxy: trong tàu, ở trại, ở trạm đã dựng */
export function hasAir(w: World, s: CampState, p: V2): boolean {
  if (s.place === 'ship' || Math.hypot(p.x, p.z) <= CAMP_R) return true;
  return (['pump1', 'pump2', 'pump3'] as const).some((id) => built(s, id) && Math.hypot(p.x - w.map.sites[id].x, p.z - w.map.sites[id].z) <= PUMP_R);
}
export interface HudIn {
  w: World; s: Seen; foes: readonly SnapFoe[]; m: MoveState; now: number; yaw: number; en: number;
  names: (id: number) => string; aiming: boolean; blocked: boolean; target: UseTarget | null;
}
/** Đổi trạng thái thành HudState; `goal` rỗng khi đang gục. */
export function hudOf(i: HudIn): HudState {
  const { w, s, m, now } = i, c = s.camp, my = s.players.find((p) => p.id === s.me), down = s.self.wake > 0;
  const g = goal(c, w.map, { id: s.me, m, pack: s.self.pack, crate: s.self.crate }, s.loads, usePlayers(s, m), i.names);
  const held = heldBy(s.loads, s.me), boss = i.foes.find((f) => f.k === 3), st = c.storm;
  const ship = c.ship && c.place === 'ship' ? c.ship : null;
  return {
    hp: my?.hp ?? 100, o2: my?.o2 ?? 100, en: Math.round(i.en), air: hasAir(w, c, m),
    goal: down ? '' : g.text, goalDir: g.to ? bearing(m, g.to, i.yaw) : 0, goalDist: g.to ? Math.hypot(g.to.x - m.x, g.to.z - m.z) : 0,
    prompt: down ? null : i.target?.label ?? null, hold: down ? s.self.rev : s.self.act?.t ?? 0,
    aiming: i.aiming, blocked: i.blocked, strain: held?.a && held.b ? held.strain : -1,
    down: down ? Math.max(0.1, s.self.wake - now) : 0, pack: s.self.pack,
    day: c.day, /** -1: trong tàu, giao diện ẩn đồng hồ, thời tiết, khay đồ */ clock: c.place === 'ship' ? -1 : clockAt(c, now), storm: !st || now >= st.until ? -1 : Math.max(0, st.at - now), stormLeft: st ? Math.max(0, st.until - now) : 0,
    raid: c.raid, boss: boss && boss.st !== 5 ? boss.hp : -1, shield: built(c, 'shield') ? c.shield : -1,
    count: ship ? Math.max(0, ship.until - now) : c.launch === 1 ? c.left : -1, countText: ship ? 'Tàu nổ sau' : c.launch === 1 ? 'Đang hâm máy' : '',
  };
}
/** đang giữ E làm gì theo cờ: đào mạch thì có mảnh văng */
export const digging = (f: number): boolean => !!(f & F.DIG);

// ── bản lưu ──
export const MAX_SAVES = 3;
/** bản mới thế chỗ bản cùng hành trình, mới nhất đứng trước */
export const mergeSaves = (list: readonly SaveData[], s: SaveData): SaveData[] => [s, ...list.filter((x) => x.id !== s.id)].slice(0, MAX_SAVES);
/** đọc bộ nhớ: bản hỏng thì bỏ đúng bản đó */
export function readSaves(raw: string | null, parse: (v: unknown) => SaveData | null): SaveData[] {
  let list: unknown;
  try { list = JSON.parse(raw ?? '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.flatMap((v) => { try { const s = parse(v); return s ? [s] : []; } catch { return []; } }).sort((a, b) => b.at - a.at).slice(0, MAX_SAVES);
}
