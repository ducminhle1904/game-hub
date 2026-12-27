// Thế giới va chạm: hộp quay quanh trục y + dốc, lưới băm 4m, raycast, và bước di chuyển dùng chung client/server.
import { BTN } from './types.ts';
import type { Input, MapData, MoveState, V3, Zone } from './types.ts';
import { DT, MOVE } from './config.ts';
import { hitBoxesOf, shapesOf, sizeOf } from './catalog.ts';

export interface Solid {
  x: number; z: number; y0: number; y1: number; hx: number; hz: number; c: number; s: number;
  ramp: boolean; on: boolean;
  /** 'p' = placed[i], 'i' = interact id, 'w' = tường/khối tĩnh */ kind: 'p' | 'i' | 'w'; ref: number;
  stamp: number;
  /** 0 = cản cả người lẫn đạn, 1 = chỉ cản người, 2 = chỉ cản đạn/tầm nhìn */ use: 0 | 1 | 2;
  /** Hộp con khít hình; có thì hộp này chỉ là bao ngoài để lọc nhanh. */ parts?: Solid[];
}
export interface Body { radius: number; height: number }
export interface RayHit { t: number; x: number; y: number; z: number; solid: Solid | null }

const CELL = 4;
const key = (cx: number, cz: number) => (cx + 512) * 1024 + (cz + 512);
const RAD = Math.PI / 180;

export function makeSolid(x: number, z: number, y0: number, y1: number, hx: number, hz: number, yaw: number, kind: Solid['kind'], ref: number, ramp = false): Solid {
  return { x, z, y0, y1, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), ramp, on: true, kind, ref, stamp: 0, use: 0 };
}
/** Các hộp của một model đặt tại (x,y,z), quay yaw rad, scale. */
export function solidsOfModel(m: string, x: number, y: number, z: number, yaw: number, scale: number, kind: Solid['kind'], ref: number): Solid[] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return shapesOf(m).map((b) => makeSolid(x + (b.x * c + b.z * s) * scale, z + (-b.x * s + b.z * c) * scale, y + b.y0 * scale, y + b.y1 * scale, b.hx * scale, b.hz * scale, b.ramp ? yaw + Math.PI : yaw, kind, ref, b.ramp)); // model cầu thang cao dần về phía -z
}
/** Độ cao mặt trên tại toạ độ cục bộ lz. */
const topAt = (o: Solid, lz: number) => (o.ramp ? o.y0 + (o.y1 - o.y0) * Math.min(1, Math.max(0, (lz + o.hz) / (2 * o.hz))) : o.y1);

/** Tia vs hộp quay (hoặc chùm hộp con); trả t vào hoặc Infinity. */
export function rayBox(o: V3, d: V3, b: Solid, maxT: number): number {
  if (!b.parts) return raySlab(o, d, b, maxT);
  if (raySlab(o, d, b, maxT) === Infinity) return Infinity;
  let best = Infinity;
  for (const p of b.parts) best = Math.min(best, raySlab(o, d, p, Math.min(best, maxT)));
  return best;
}
function raySlab(o: V3, d: V3, b: Solid, maxT: number): number {
  const rx = o.x - b.x, rz = o.z - b.z;
  const ox = rx * b.c - rz * b.s, oz = rx * b.s + rz * b.c;
  const dx = d.x * b.c - d.z * b.s, dz = d.x * b.s + d.z * b.c;
  let t0 = 0, t1 = maxT;
  const slab = (p: number, v: number, lo: number, hi: number) => {
    if (Math.abs(v) < 1e-9) return p >= lo - 1e-9 && p <= hi + 1e-9; // bay sát mặt hộp: cầu phép cộng dồn từng nhịp nên lệch vài phần 1e-16
    let a = (lo - p) / v, e = (hi - p) / v;
    if (a > e) { const q = a; a = e; e = q; }
    if (a > t0) t0 = a;
    if (e < t1) t1 = e;
    return t0 <= t1;
  };
  if (!slab(ox, dx, -b.hx, b.hx) || !slab(oz, dz, -b.hz, b.hz) || !slab(o.y, d.y, b.y0, b.y1)) return Infinity;
  if (b.ramp) {
    // Cắt thêm mặt nghiêng: y - y0 - k*(z+hz) <= 0
    const k = (b.y1 - b.y0) / (2 * b.hz);
    const f0 = o.y - b.y0 - k * (oz + b.hz), fv = d.y - k * dz;
    if (Math.abs(fv) < 1e-9) { if (f0 > 0) return Infinity; }
    else { const t = -f0 / fv; if (fv < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 > t1) return Infinity; }
  }
  return t0;
}

export class World {
  readonly solids: Solid[] = [];
  private grid = new Map<number, Solid[]>();
  private stamp = 1;
  private near: Solid[] = [];
  readonly map: MapData;
  private byRef = new Map<string, Solid[]>();
  constructor(map: MapData) {
    this.map = map;
    map.placed.forEach((p, i) => {
      if (!p.solid) return;
      // Model có hộp trúng đạn: đạn/tầm nhìn dùng bộ đó, hộp va chạm chỉ còn để cản người
      const hit = hitBoxesOf(p.m) ? hitOf(p.m, p.x, p.y, p.z, p.r * RAD, p.s, i) : null;
      for (const s of solidsOfModel(p.m, p.x, p.y, p.z, p.r * RAD, p.s, 'p', i)) { if (hit) s.use = 1; this.add(s); }
      if (hit) { hit.use = 2; this.add(hit); }
    });
    for (const b of map.blocks) if (b.solid) this.add(makeSolid(b.x, b.z, b.y, b.y + b.h, b.w / 2, b.d / 2, b.r * RAD, 'w', -1, b.shape === 'ramp'));
    for (const s of map.solids) this.add(makeSolid(s.x, s.z, s.y0, s.y1, s.hx, s.hz, s.r * RAD, 'w', -1));
    for (const it of map.interact) if (it.m) {
      for (const s of solidsOfModel(it.m, it.x, it.y, it.z, it.r * RAD, it.s, 'i', it.id)) { s.on = !(it.kind === 'door' && it.init === 1); this.add(s); }
    }
  }
  private add(s: Solid): void {
    this.solids.push(s);
    const ex = Math.abs(s.hx * s.c) + Math.abs(s.hz * s.s), ez = Math.abs(s.hx * s.s) + Math.abs(s.hz * s.c);
    for (let cx = Math.floor((s.x - ex) / CELL); cx <= Math.floor((s.x + ex) / CELL); cx++)
      for (let cz = Math.floor((s.z - ez) / CELL); cz <= Math.floor((s.z + ez) / CELL); cz++) {
        const k = key(cx, cz);
        const l = this.grid.get(k);
        if (l) l.push(s); else this.grid.set(k, [s]);
      }
    if (s.kind !== 'w') { const k = s.kind + s.ref; const l = this.byRef.get(k); if (l) l.push(s); else this.byRef.set(k, [s]); }
  }
  /** Bật/tắt va chạm của placed[i] ('p') hoặc interactable ('i'). */
  setOn(kind: 'p' | 'i', ref: number, on: boolean): void { for (const s of this.byRef.get(kind + ref) ?? []) s.on = on; }
  /** Cập nhật trạng thái interactable: cửa mở thì hết chắn. */
  setInteract(id: number, st: 0 | 1): void { if (this.map.interact.find((i) => i.id === id)?.kind === 'door') this.setOn('i', id, st === 0); }

  query(x: number, z: number, r: number): Solid[] {
    const out = this.near; out.length = 0;
    const st = ++this.stamp;
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
      for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) {
        const l = this.grid.get(key(cx, cz));
        if (l) for (const s of l) if (s.on && s.use !== 2 && s.stamp !== st) { s.stamp = st; out.push(s); }
      }
    return out;
  }
  /** Mặt đứng cao nhất dưới chân (≤ maxY) tại (x,z) với bán kính r. */
  groundAt(x: number, z: number, r: number, maxY: number, extra?: Solid[]): number {
    let g = 0;
    const test = (o: Solid) => {
      const rx = x - o.x, rz = z - o.z;
      const lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;
      if (Math.abs(lx) > o.hx + r || Math.abs(lz) > o.hz + r) return;
      const dx = Math.max(0, Math.abs(lx) - o.hx), dz = Math.max(0, Math.abs(lz) - o.hz);
      if (dx * dx + dz * dz > r * r) return;
      const top = topAt(o, o.ramp ? lz + r * 0.5 : lz);
      if (top <= maxY && top > g) g = top;
    };
    for (const o of this.query(x, z, r)) test(o);
    if (extra) for (const o of extra) test(o);
    return g;
  }
  /** Chỗ (x,z) ở độ cao y có trống cho thân hình này không. */
  isFree(x: number, y: number, z: number, body: Body, extra?: Solid[]): boolean {
    const b = this.map.bounds, r = body.radius;
    if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return false;
    const hit = (o: Solid) => {
      if (o.y0 >= y + body.height) return false;
      const rx = x - o.x, rz = z - o.z;
      const lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;
      const dx = Math.max(0, Math.abs(lx) - o.hx), dz = Math.max(0, Math.abs(lz) - o.hz);
      if (dx * dx + dz * dz >= r * r) return false;
      return topAt(o, lz) > y + 0.05;
    };
    for (const o of this.query(x, z, r)) if (hit(o)) return false;
    if (extra) for (const o of extra) if (hit(o)) return false;
    return true;
  }
  /** Tia (d chuẩn hoá) vào thế giới tĩnh, gồm cả mặt đất y=0. */
  raycast(o: V3, d: V3, maxT: number, ignore?: (s: Solid) => boolean): RayHit {
    let best = maxT, solid: Solid | null = null;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) best = t; }
    const st = ++this.stamp;
    // Đi qua các ô lưới bằng DDA
    let cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL);
    const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
    const tdx = Math.abs(d.x) > 1e-9 ? CELL / Math.abs(d.x) : Infinity, tdz = Math.abs(d.z) > 1e-9 ? CELL / Math.abs(d.z) : Infinity;
    let tx = Math.abs(d.x) > 1e-9 ? ((sx > 0 ? (cx + 1) * CELL : cx * CELL) - o.x) / d.x : Infinity;
    let tz = Math.abs(d.z) > 1e-9 ? ((sz > 0 ? (cz + 1) * CELL : cz * CELL) - o.z) / d.z : Infinity;
    for (let entry = 0; entry <= best;) {
      const l = this.grid.get(key(cx, cz));
      if (l) for (const s of l) {
        if (!s.on || s.use === 1 || s.stamp === st) continue;
        s.stamp = st;
        if (ignore?.(s)) continue;
        if (!s.parts) { const t = raySlab(o, d, s, best); if (t < best) { best = t; solid = s; } }
        else if (raySlab(o, d, s, best) !== Infinity) for (const q of s.parts) { const t = raySlab(o, d, q, best); if (t < best) { best = t; solid = q; } }
      }
      if (tx < tz) { entry = tx; tx += tdx; cx += sx; } else { entry = tz; tz += tdz; cz += sz; }
      if (entry === Infinity) break;
    }
    return { t: best, x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best, solid };
  }
  /** Nhìn thấy nhau (không vật nào chắn) giữa a và b. */
  los(a: V3, b: V3, ignore?: (s: Solid) => boolean): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return true;
    return this.raycast(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.05, ignore).solid === null;
  }
}

export const newMove = (p: V3, yaw = 0): MoveState => ({
  x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, yaw, ground: true, stamina: 1, dash: 0, dashCd: 0, held: 0, air: 0, stun: 0, slow: 0, fast: 0,
});
const inZone = (z: Zone, m: MoveState) => Math.abs(m.x - z.x) <= z.hx && Math.abs(m.z - z.z) <= z.hz && m.y >= z.y0 - 0.05 && m.y <= z.y1;
const approach = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));

export interface StepOpts {
  body: Body; hunter: boolean;
  /** Vật cản động: prop giả dạng + mồi nhử, chỉ áp dụng cho thợ săn. */ extra?: Solid[];
  /** Khoá di chuyển (thợ săn trong giai đoạn trốn). */ frozen?: boolean;
}
/** Sự kiện sinh ra trong một bước, để phát tiếng/hiệu ứng. */
export interface StepOut { jumped: boolean; padded: boolean; dashed: boolean; landed: number }

/** Một bước cố định 1/60s. Sửa trực tiếp m. Phải tất định: cùng m + input ⇒ cùng kết quả. */
export function step(w: World, m: MoveState, inp: Input, o: StepOpts): StepOut {
  const out: StepOut = { jumped: false, padded: false, dashed: false, landed: 0 };
  const { radius: r, height: h } = o.body;
  const locked = o.frozen || m.stun > 0;
  m.stun = Math.max(0, m.stun - DT); m.slow = Math.max(0, m.slow - DT); m.fast = Math.max(0, m.fast - DT); m.dashCd = Math.max(0, m.dashCd - DT);
  if (!locked) m.yaw = inp.yaw;
  let wx = locked ? 0 : inp.mx, wz = locked ? 0 : inp.mz;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const pressed = locked ? 0 : inp.b & ~m.held;
  m.held = inp.b;

  let grip = 1, speedMul = (m.fast > 0 ? MOVE.fast : 1) * (m.slow > 0 ? MOVE.slow : 1), windX = 0, windZ = 0, pad = 0;
  for (const z of w.map.zones) {
    if (!inZone(z, m)) continue;
    if (z.kind === 'mud' || z.kind === 'water') speedMul *= 0.6;
    else if (z.kind === 'ice') grip = 0.12;
    else if (z.kind === 'wind') { windX += (z.dx ?? 0) * z.power; windZ += (z.dz ?? 0) * z.power; }
    else if (z.kind === 'pad' && m.ground) pad = Math.max(pad, z.power);
  }
  const sprint = !!(inp.b & BTN.SPRINT) && wl > 0.1 && m.stamina > 0.02 && !locked;
  m.stamina = Math.min(1, Math.max(0, m.stamina + (sprint ? -MOVE.staminaUse : MOVE.staminaGain) * DT));
  const speed = (sprint ? MOVE.sprint : MOVE.walk) * speedMul;

  if (pressed & BTN.DASH && m.dashCd <= 0) {
    const l = wl > 0.1 ? Math.hypot(wx, wz) : 0;
    const dx = l ? wx / l : Math.sin(m.yaw), dz = l ? wz / l : Math.cos(m.yaw);
    m.dash = MOVE.dashTime; m.dashCd = o.hunter ? MOVE.dashCdHunter : MOVE.dashCdProp;
    m.vx = dx * MOVE.dashSpeed; m.vz = dz * MOVE.dashSpeed; if (m.vy < 0) m.vy = 0;
    out.dashed = true;
  }
  if (m.dash > 0) {
    m.dash -= DT;
    if (m.dash <= 0) { m.dash = 0; const v = Math.hypot(m.vx, m.vz) || 1, k = Math.min(1, speed / v); m.vx *= k; m.vz *= k; }
  } else {
    const a = (m.ground ? (wl > 0.05 ? MOVE.accel : MOVE.friction) * grip : MOVE.airAccel) * DT;
    const tx = wx * speed, tz = wz * speed, ex = tx - m.vx, ez = tz - m.vz, e = Math.hypot(ex, ez);
    if (e <= a) { m.vx = tx; m.vz = tz; } else { m.vx += (ex / e) * a; m.vz += (ez / e) * a; }
    m.vy -= w.map.gravity * DT;
  }
  if (pad) { m.vy = pad; m.ground = false; m.air = 0; out.padded = true; }
  else if (pressed & BTN.JUMP) {
    if (m.ground) { m.vy = MOVE.jump; m.ground = false; m.air = 0; out.jumped = true; }
    else if (m.air < 1) { m.vy = MOVE.airJump; m.air++; out.jumped = true; }
  }

  // Ngang: tối đa 2 bước con để cú lướt không xuyên tường mỏng
  const dx = (m.vx + windX) * DT, dz = (m.vz + windZ) * DT;
  const sub = Math.hypot(dx, dz) > r * 0.8 ? 2 : 1;
  const b = w.map.bounds;
  for (let i = 0; i < sub; i++) {
    m.x += dx / sub; m.z += dz / sub;
    for (let it = 0; it < 3; it++) if (!pushOut(w, m, r, h, o.extra)) break;
    m.x = Math.min(b.x1 - r, Math.max(b.x0 + r, m.x)); m.z = Math.min(b.z1 - r, Math.max(b.z0 + r, m.z));
  }
  // Dọc
  const wasGround = m.ground, foot = m.y;
  m.y += m.vy * DT;
  if (m.vy > 0) {
    let ceil = Infinity;
    const chk = (s: Solid) => { if (s.y0 >= foot + h - 0.01 && s.y0 < ceil && overlap(s, m.x, m.z, r * 0.8)) ceil = s.y0; };
    for (const s of w.query(m.x, m.z, r)) chk(s);
    if (o.extra) for (const s of o.extra) chk(s);
    if (m.y + h > ceil) { m.y = Math.max(foot, ceil - h); m.vy = 0; }
    m.ground = false;
  } else {
    const g = w.groundAt(m.x, m.z, r * 0.7, foot + (wasGround ? MOVE.step : 0.08), o.extra);
    // Đang đứng thì bám theo bậc/dốc đi xuống
    if (m.y <= g || (wasGround && m.dash <= 0 && foot - g < 0.35 && foot >= g)) {
      if (!wasGround) out.landed = -m.vy;
      m.y = g; m.vy = 0; m.ground = true; m.air = 0;
    } else m.ground = false;
  }
  return out;
}
function overlap(o: Solid, x: number, z: number, r: number): boolean {
  const rx = x - o.x, rz = z - o.z;
  const dx = Math.max(0, Math.abs(rx * o.c - rz * o.s) - o.hx), dz = Math.max(0, Math.abs(rx * o.s + rz * o.c) - o.hz);
  return dx * dx + dz * dz < r * r;
}
function pushOut(w: World, m: MoveState, r: number, h: number, extra?: Solid[]): boolean {
  let moved = false;
  const stepH = m.ground ? MOVE.step : 0.12;
  const solve = (o: Solid) => {
    if (o.y0 >= m.y + h - 0.02 || o.y1 <= m.y + 0.001) return;
    const rx = m.x - o.x, rz = m.z - o.z;
    const lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;
    const qx = Math.min(o.hx, Math.max(-o.hx, lx)), qz = Math.min(o.hz, Math.max(-o.hz, lz));
    let nx = lx - qx, nz = lz - qz;
    const d2 = nx * nx + nz * nz;
    if (d2 >= r * r) return;
    if (topAt(o, qz) <= m.y + stepH) return; // bước lên được
    let push: number;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); nx /= d; nz /= d; push = r - d; }
    else { // tâm nằm trong hộp: đẩy ra cạnh gần nhất
      const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz);
      if (px < pz) { nx = lx < 0 ? -1 : 1; nz = 0; push = px + r; } else { nx = 0; nz = lz < 0 ? -1 : 1; push = pz + r; }
    }
    const gx = nx * o.c + nz * o.s, gz = -nx * o.s + nz * o.c;
    m.x += gx * push; m.z += gz * push;
    const vn = m.vx * gx + m.vz * gz;
    if (vn < 0) { m.vx -= gx * vn; m.vz -= gz * vn; }
    moved = true;
  };
  for (const o of w.query(m.x, m.z, r + 0.05)) solve(o);
  if (extra) for (const o of extra) solve(o);
  return moved;
}
export { approach };
/** Hộp trúng đạn của người chơi: giả dạng → hộp model quay theo yaw, người → trụ xấp xỉ bằng hộp. */
export function hitSolid(x: number, y: number, z: number, yaw: number, size: [number, number, number] | null, ref: number): Solid {
  return size ? makeSolid(x, z, y, y + size[1], size[0] / 2 + 0.04, size[2] / 2 + 0.04, yaw, 'p', ref) : makeSolid(x, z, y, y + 2.2, 0.55, 0.55, yaw, 'p', ref);
}
/** Khung bao của hộp trúng đạn, để lọc nhanh. Phải trùm hết hộp con: chúng làm tròn lên từng cm nên nhô quá cỡ model, tia lướt qua phần nhô mà bị khung loại thì đạn xuyên qua món. */
export function hitBound(m: string, x: number, y: number, z: number, yaw: number, scale: number, ref: number): Solid {
  const [w, h, d] = sizeOf(m), pad = hitPad(m, scale);
  let e = extents.get(m);
  if (!e) { const b = hitBoxesOf(m) ?? []; extents.set(m, (e = [Math.max(0, ...b.flatMap((q) => [-q[0], q[3]])), Math.max(h, ...b.map((q) => q[4])), Math.max(0, ...b.flatMap((q) => [-q[2], q[5]]))])); }
  return makeSolid(x, z, y, y + e[1] * scale, Math.max((w * scale) / 2 + 0.04, e[0] * scale + pad), Math.max((d * scale) / 2 + 0.04, e[2] * scale + pad), yaw, 'p', ref);
}
/** Tầm vươn của hộp con mỗi model: |x|, đỉnh y, |z|. */
const extents = new Map<string, [number, number, number]>();
const hitPad = (m: string, scale: number) => (Math.max(...sizeOf(m)) * scale < 0.6 ? 0.04 : 0); // món nhỏ nới thêm cho dễ trúng
/** Hộp trúng đạn khít hình của một model: đồ thật, người giả dạng, mồi nhử, tia chuột dùng chung. */
export function hitOf(m: string, x: number, y: number, z: number, yaw: number, scale: number, ref: number): Solid {
  const pad = hitPad(m, scale), bound = hitBound(m, x, y, z, yaw, scale, ref), c = bound.c, s = bound.s;
  bound.parts = hitBoxesOf(m)?.map(([x0, y0, z0, x1, y1, z1]) => {
    const lx = ((x0 + x1) / 2) * scale, lz = ((z0 + z1) / 2) * scale;
    return makeSolid(x + lx * c + lz * s, z - lx * s + lz * c, y + y0 * scale, y + y1 * scale, ((x1 - x0) / 2) * scale + pad, ((z1 - z0) / 2) * scale + pad, yaw, 'p', ref);
  });
  return bound;
}
/** Vị trí của mover tại thời điểm t (giây server). */
export function moverAt(mv: { path: [number, number][]; loop: boolean; speed: number }, t: number): { x: number; z: number; yaw: number } {
  const pts = mv.loop ? [...mv.path, mv.path[0]] : [...mv.path, ...mv.path.slice(0, -1).reverse()];
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let d = (t * mv.speed) % total;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz);
    if (d <= l && l > 0) return { x: pts[i - 1][0] + (dx * d) / l, z: pts[i - 1][1] + (dz * d) / l, yaw: Math.atan2(dx, dz) };
    d -= l;
  }
  return { x: pts[0][0], z: pts[0][1], yaw: 0 };
}
