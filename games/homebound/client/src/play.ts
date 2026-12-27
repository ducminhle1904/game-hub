// Phần thuần của client: ngắm trên thế giới cong, dự đoán cầm và thả lõi, câu việc tiếp theo. Không DOM, test được.
import { clamp, wrap } from '@hub/core/math.ts';
import { BODY, CORE, DOWN, FOE, GUN } from '../../shared/config.ts';
import { CAMP_R } from '../../shared/map.ts';
import { BTN } from '../../shared/types.ts';
import type { Input, MoveState, SnapCore, SnapFoe, SnapPlayer, V3 } from '../../shared/types.ts';
import { step } from '../../shared/world.ts';
import type { StepOpts, StepOut, World } from '../../shared/world.ts';
import { flatAt } from './render/bend.ts';

/** 0,15 lúc đầu, tới 0,75 sau 8 phút */
export const nightAt = (age: number): number => 0.15 + 0.6 * clamp(age / 480, 0, 1);
/** dương = bên phải màn hình, khi camera nhìn theo yaw */
export const bearing = (from: { x: number; z: number }, to: { x: number; z: number }, yaw: number): number => -wrap(Math.atan2(to.x - from.x, to.z - from.z) - yaw);

export type Mode = StepOpts['mode'];
export function modeFor(c: SnapCore, id: number, down: boolean): Mode {
  if (down) return 'down';
  if (c.a !== id && c.b !== id) return 'free';
  return c.a && c.b ? 'duo' : 'drag';
}
/** Cú bấm E này sẽ làm gì theo đúng luật server; null = không đổi cách đi. */
export function predictUse(c: SnapCore, id: number, m: V3, mateDown: boolean): Mode | null {
  if (c.a === id || c.b === id) return 'free';
  if (mateDown || c.docked || (c.a && c.b) || Math.hypot(m.x - c.x, m.z - c.z) > CORE.grab || Math.abs(m.y - c.y) > 1.8) return null;
  return c.a ? 'duo' : 'drag';
}

/** Cách đi cho từng input khi chạy lại: theo snapshot mới nhất, riêng input sau cú bấm E chưa được xác nhận thì theo dự đoán. */
export interface Plan { opts: StepOpts; next: { q: number; mode: Mode } | null }
export function stepPlanned(w: World, m: MoveState, i: Input, p: Plan): StepOut {
  return step(w, m, i, p.next && i.q > p.next.q ? { ...p.opts, mode: p.next.mode, core: p.next.mode === 'free' ? p.opts.core : null } : p.opts);
}

/** quãng tia (thế giới phẳng) trúng thân quái, Infinity nếu trượt */
export function rayFoe(o: V3, d: V3, f: V3): number {
  const ox = o.x - f.x, oz = o.z - f.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - FOE.r * FOE.r);
  if (a < 1e-9 || disc <= 0) return Infinity;
  const k = Math.sqrt(disc);
  let t0 = Math.max(0, (-b - k) / a), t1 = (-b + k) / a;
  if (Math.abs(d.y) < 1e-9) { if (o.y < f.y || o.y > f.y + FOE.h) return Infinity; }
  else {
    const u = (f.y - o.y) / d.y, v = (f.y + FOE.h - o.y) / d.y;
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
    return foes.some((f) => f.st !== 5 && p.y >= f.y && p.y <= f.y + FOE.h && Math.hypot(p.x - f.x, p.z - f.z) < FOE.r);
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
/** đường đạn như server tính (không tản), để vẽ ngay lúc bấm */
export function shotPath(w: World, m: V3, yaw: number, pit: number, foes: readonly SnapFoe[]): { to: V3; hit: 'foe' | 'ground' | 'none' } {
  const o = { x: m.x, y: m.y + BODY.muzzle, z: m.z }, d = { x: Math.sin(yaw) * Math.cos(pit), y: Math.sin(pit), z: Math.cos(yaw) * Math.cos(pit) };
  let t = w.rayGround(o, d, GUN.range), hit: 'foe' | 'ground' | 'none' = t < GUN.range ? 'ground' : 'none';
  for (const f of foes) {
    const k = f.st === 5 ? Infinity : rayFoe(o, d, f);
    if (k < t) { t = k; hit = 'foe'; }
  }
  return { to: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, hit };
}

export interface Task { goal: string; /** đích để chỉ hướng; null = không chỉ */ to: V3 | { x: number; z: number } | null; prompt: string | null; /** người gục đang đứng gần để giữ E cứu */ help: number }
/** Câu việc tiếp theo, đích và lời nhắc E. */
export function task(c: SnapCore, me: SnapPlayer, players: readonly SnapPlayer[], names: (id: number) => string, start: { x: number; z: number }, down: boolean): Task {
  const dist = (p: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z);
  const fallen = players.filter((p) => p.id !== me.id && p.f & 8).sort((a, b) => dist(a) - dist(b))[0];
  const holding = c.a === me.id || c.b === me.id, near = !!fallen && dist(fallen) <= DOWN.range;
  let prompt: string | null = null, help = 0;
  if (down) return { goal: 'Đợi đồng đội tới cứu', to: null, prompt, help };
  if (holding) prompt = 'Thả lõi';
  else if (near) { prompt = `Giữ để kéo ${names(fallen.id)} dậy`; help = fallen.id; }
  else if (predictUse(c, me.id, me, false)) prompt = c.a ? 'Đỡ đầu kia' : 'Cầm lõi';
  if (fallen) return { goal: `Cứu ${names(fallen.id)}`, to: fallen, prompt, help };
  if (c.docked) return { goal: 'Trại đã sáng đèn. Cả đội về nhà rồi!', to: null, prompt, help };
  if (holding) return { goal: c.b ? 'Đi cùng nhịp, đưa lõi lò về trại' : 'Đưa lõi lò về trại', to: { x: 0, z: 0 }, prompt, help };
  if (c.a) return { goal: c.b ? 'Hộ tống lõi lò về trại' : `Đỡ lõi cùng ${names(c.a)}`, to: c, prompt, help };
  const home = Math.hypot(c.x - start.x, c.z - start.z) < 4;
  return { goal: home ? (Math.hypot(me.x, me.z) < CAMP_R ? 'Theo lối mòn tới khoang rơi lấy lõi lò' : 'Tới khoang rơi lấy lõi lò') : 'Quay lại chỗ lõi lò', to: c, prompt, help };
}
/** bit nút đang giữ chuột phải hoặc trái */
export const aiming = (b: number): boolean => !!(b & (BTN.AIM | BTN.FIRE));
