// Va chạm phẳng của một tầng và bước di chuyển, client và server chạy cùng một hàm nên dự đoán khớp.
import { BTN } from './types.ts';
import type { Box, FloorData, Input, MoveState, ObjDef, ObjState, V2 } from './types.ts';
import { DT, MOVE, SMOKE } from './config.ts';
import { trunkBox } from './fell.ts';
import { henPace, tickHen } from './smoke.ts';
import { grooveAt } from './tide.ts';

export interface Solid { x: number; z: number; hx: number; hz: number; c: number; s: number; low: boolean; obj: number; on: boolean; stamp: number; /** bịt miệng lỗ chui: gà đi lọt */ hole?: boolean }
const CELL = 4, key = (cx: number, cz: number) => (cx + 512) * 1024 + (cz + 512);
/** Thân bán kính r ở (x,z) có chạm hộp không. */
export const touches = (o: Solid, x: number, z: number, r: number): boolean => {
  const rx = x - o.x, rz = z - o.z, dx = Math.max(0, Math.abs(rx * o.c - rz * o.s) - o.hx), dz = Math.max(0, Math.abs(rx * o.s + rz * o.c) - o.hz);
  return dx * dx + dz * dz < r * r;
};
/** Nửa bề rộng khung bao thẳng trục của hộp. */
export const extent = (o: Solid): V2 => ({ x: Math.abs(o.hx * o.c) + Math.abs(o.hz * o.s), z: Math.abs(o.hx * o.s) + Math.abs(o.hz * o.c) });

export class World {
  readonly floor: FloorData;
  readonly solids: Solid[] = [];
  private grid = new Map<number, Solid[]>();
  private stamp = 0;
  private near: Solid[] = [];
  constructor(floor: FloorData) {
    this.floor = floor;
    for (const b of floor.solids) this.add(b);
    for (const o of floor.objs) this.setObj([o.id, o.st, o.v, o.x, o.z]);
  }
  private add(b: Box): Solid {
    const a = (b.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const o: Solid = { x: b.x, z: b.z, hx: b.hx, hz: b.hz, c, s, low: !!b.low, obj: b.obj ?? -1, on: true, stamp: 0 };
    if (this.floor.smoke && o.obj >= 0 && this.floor.objs.find((q) => q.id === o.obj)?.kind === 'burrow') o.hole = true;
    this.solids.push(o);
    this.place(o);
    return o;
  }
  private place(o: Solid): void {
    const { x: ex, z: ez } = extent(o);
    for (let cx = Math.floor((o.x - ex) / CELL); cx <= Math.floor((o.x + ex) / CELL); cx++)
      for (let cz = Math.floor((o.z - ez) / CELL); cz <= Math.floor((o.z + ez) / CELL); cz++) {
        const l = this.grid.get(key(cx, cz));
        if (l) l.push(o); else this.grid.set(key(cx, cz), [o]);
      }
  }
  /** Trạng thái món tương tác đổi: hộp gắn với món đó chỉ chặn khi cửa khoá hay song sắt đóng (door, grate st 1), tường nứt chưa vỡ (crack st 0), hoặc món chưa mất (st khác 2). Thùng, bình bị ném đi thì hộp đi theo. Cây đổ thì hộp gốc thành hộp thân nằm. Khấc đá đã có thân gác (notch st 1) thì dải nước dưới cầu hết chặn. */
  setObj([id, st, v, x, z]: ObjState): void {
    const def = this.floor.objs.find((o) => o.id === id), kind = def?.kind;
    if (kind === 'tree') return this.setTree(def!, st, v);
    const on = kind === 'door' || kind === 'grate' || kind === 'bamboo' ? st === 1 : kind === 'crack' ? st === 0 : kind === 'notch' ? st !== 1 : st !== 2 && !((kind === 'crate' || kind === 'oil' || kind === 'barrel') && st === 1);
    for (const s of this.solids) if (s.obj === id) {
      s.on = on;
      if ((kind === 'crate' || kind === 'oil' || kind === 'barrel') && (s.x !== x || s.z !== z)) {
        this.lift(s);
        s.x = x; s.z = z; this.place(s);
      }
    }
  }
  private setTree(o: ObjDef, st: number, v: number): void {
    const i = this.solids.findIndex((s) => s.obj === o.id), s = this.solids[i];
    if (!s) return;
    const down = st === 3, b = down ? trunkBox(this.floor, o, v) : this.floor.solids[i], a = (b.r * Math.PI) / 180;
    this.lift(s);
    s.x = b.x; s.z = b.z; s.hx = b.hx; s.hz = b.hz; s.c = Math.cos(a); s.s = Math.sin(a); s.low = !!b.low;
    s.on = down ? !this.floor.fell?.soft.includes(o.id) : st !== 2;
    this.place(s);
  }
  private lift(o: Solid): void { for (const l of this.grid.values()) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } }
  /** Chạy `fn` như thể có thêm các hộp này và món `without` (-1 = không món nào) không chặn gì, xong trả lại y như cũ. */
  suppose<T>(boxes: readonly Box[], without: number, fn: (added: readonly Solid[]) => T): T {
    const n = this.solids.length, off = without < 0 ? [] : this.solids.filter((s) => s.obj === without && s.on);
    for (const s of off) s.on = false;
    const added = boxes.map((b) => this.add(b));
    try { return fn(added); } finally {
      for (const s of added) this.lift(s);
      this.solids.length = n;
      for (const s of off) s.on = true;
    }
  }
  private query(x: number, z: number, r: number): Solid[] {
    const out = this.near; out.length = 0; const st = ++this.stamp;
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
      for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
        for (const s of this.grid.get(key(cx, cz)) ?? []) if (s.on && s.stamp !== st) { s.stamp = st; out.push(s); }
    return out;
  }
  /** Chỗ này trống cho thân bán kính r. */
  free(x: number, z: number, r: number): boolean {
    const b = this.floor.bounds;
    if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return false;
    for (const o of this.query(x, z, r)) if (touches(o, x, z, r)) return false;
    return true;
  }
  /** Đẩy thân ra khỏi vật cản, bỏ phần vận tốc đâm vào tường. Trả true nếu có chạm. hen = đang là gà, chui lọt lỗ. */
  push(m: { x: number; z: number; vx: number; vz: number }, r: number, hen = false): boolean {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const o of this.query(m.x, m.z, r + 0.05)) {
        if (hen && o.hole) continue;
        const rx = m.x - o.x, rz = m.z - o.z, lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;
        const qx = Math.min(o.hx, Math.max(-o.hx, lx)), qz = Math.min(o.hz, Math.max(-o.hz, lz));
        let nx = lx - qx, nz = lz - qz, d = nx * nx + nz * nz, out: number;
        if (d >= r * r) continue;
        if (d > 1e-8) { d = Math.sqrt(d); nx /= d; nz /= d; out = r - d; }
        else {
          const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz);
          if (px < pz) { nx = lx < 0 ? -1 : 1; nz = 0; out = px + r; } else { nx = 0; nz = lz < 0 ? -1 : 1; out = pz + r; }
        }
        const gx = nx * o.c + nz * o.s, gz = -nx * o.s + nz * o.c, vn = m.vx * gx + m.vz * gz;
        m.x += gx * out; m.z += gz * out;
        if (vn < 0) { m.vx -= gx * vn; m.vz -= gz * vn; }
        moved = hit = true;
      }
      if (!moved) break;
    }
    const b = this.floor.bounds;
    m.x = Math.min(b.x1 - r, Math.max(b.x0 + r, m.x)); m.z = Math.min(b.z1 - r, Math.max(b.z0 + r, m.z));
    return hit;
  }
  /** Tia ngang từ (x,z) theo hướng đơn vị: trả quãng đường tới vật cản cao, tối đa max. pad = bề dày tia. */
  ray(x: number, z: number, dx: number, dz: number, max: number, pad = 0): number {
    let best = max;
    const st = ++this.stamp;
    for (let t = 0; t <= best + CELL; t += CELL / 2) {
      const cx = Math.floor((x + dx * Math.min(t, max)) / CELL), cz = Math.floor((z + dz * Math.min(t, max)) / CELL);
      // quét cả ô kề để không lọt vật nằm sát mép ô
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.grid.get(key(cx + i, cz + j)) ?? []) {
        if (!o.on || o.low || o.stamp === st) continue;
        o.stamp = st;
        const rx = x - o.x, rz = z - o.z, ox = rx * o.c - rz * o.s, oz = rx * o.s + rz * o.c, vx = dx * o.c - dz * o.s, vz = dx * o.s + dz * o.c;
        let t0 = 0, t1 = best;
        for (const [p, v, h] of [[ox, vx, o.hx + pad], [oz, vz, o.hz + pad]]) {
          if (Math.abs(v) < 1e-9) { if (Math.abs(p) > h) t0 = Infinity; continue; }
          const a = (-h - p) / v, b = (h - p) / v;
          t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
        }
        if (t0 <= t1 && t0 < best) best = t0;
      }
    }
    return best;
  }
  /** Không có vật cao nào chắn giữa hai điểm. */
  los(a: V2, b: V2): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    return l < 1e-3 || this.ray(a.x, a.z, dx / l, dz / l, l) >= l - 1e-3;
  }
}

export const newMove = (p: V2, yaw = 0): MoveState => ({ x: p.x, y: 0, z: p.z, vx: 0, vz: 0, yaw, held: 0, dash: 0, dashCd: 0, stun: 0, slow: 0, kx: 0, kz: 0 });
export interface StepOpts { /** hệ số tốc độ: khiên, khiêng đồ, phép */ pace: number; /** không cho đi (đang gục hẳn, đang chọn phép) */ locked: boolean; /** không cho lướt (đang gục, đang khiêng) */ noDash: boolean; /** hệ số hồi lướt */ dashCd: number }
export interface StepOut { dashed: boolean }

/** Một bước 1/60 giây, sửa trực tiếp m. Tất định: cùng m và input thì cùng kết quả. */
export function step(w: World, m: MoveState, i: Input, o: StepOpts): StepOut {
  const out: StepOut = { dashed: false }, still = o.locked || m.stun > 0;
  m.stun = Math.max(0, m.stun - DT); m.slow = Math.max(0, m.slow - DT); m.dashCd = Math.max(0, m.dashCd - DT);
  if (!still) m.yaw = i.yaw;
  let wx = still ? 0 : i.mx, wz = still ? 0 : i.mz;
  const l = Math.hypot(wx, wz);
  if (l > 1) { wx /= l; wz /= l; }
  const pressed = still ? 0 : i.b & ~m.held;
  m.held = i.b;
  if (m.hen || m.flap) tickHen(m);
  const hen = (m.hen ?? 0) > 0, speed = MOVE.speed * o.pace * (m.slow > 0 ? MOVE.slow : 1) * henPace(m);
  if (pressed & BTN.DASH && m.dashCd <= 0 && !o.noDash) {
    const dx = l > 0.1 ? wx / Math.hypot(wx, wz) : Math.sin(m.yaw), dz = l > 0.1 ? wz / Math.hypot(wx, wz) : Math.cos(m.yaw);
    m.vx = dx * MOVE.dashSpeed; m.vz = dz * MOVE.dashSpeed; m.dash = MOVE.dashTime; m.dashCd = MOVE.dashCd * o.dashCd; m.kx = m.kz = 0;
    out.dashed = true;
  }
  if (m.dash > 0) {
    m.dash = Math.max(0, m.dash - DT);
    if (m.dash === 0) { const v = Math.hypot(m.vx, m.vz) || 1, k = Math.min(1, speed / v); m.vx *= k; m.vz *= k; }
  } else {
    const a = (l > 0.05 ? MOVE.accel : MOVE.friction) * DT, ex = wx * speed - m.vx, ez = wz * speed - m.vz, e = Math.hypot(ex, ez);
    if (e <= a) { m.vx += ex; m.vz += ez; } else { m.vx += (ex / e) * a; m.vz += (ez / e) * a; }
  }
  const damp = Math.max(0, 1 - MOVE.knockDamp * DT);
  // chia bước con để cú lướt và cú hất không xuyên tường
  const dx = (m.vx + m.kx) * DT, dz = (m.vz + m.kz) * DT, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (MOVE.radius * 0.7)));
  for (let k = 0; k < n; k++) { m.x += dx / n; m.z += dz / n; w.push(m, hen ? SMOKE.hero.r : MOVE.radius, hen); }
  m.kx *= damp; m.kz *= damp;
  if (Math.abs(m.kx) + Math.abs(m.kz) < 0.05) m.kx = m.kz = 0;
  return out;
}
/** Húc khiên: lao theo hướng mặt tới hết tầm hoặc tới tường. Lực hất tắt dần theo knockDamp nên quãng đường = vận tốc / knockDamp. */
export function bash(w: World, m: MoveState, range: number): void {
  const dx = Math.sin(m.yaw), dz = Math.cos(m.yaw), v = w.ray(m.x, m.z, dx, dz, range) * MOVE.knockDamp;
  m.kx = dx * v; m.kz = dz * v;
}
/**
 * Chỗ đáp của cú bay: đi từ chỗ đứng về phía điểm ngắm (tối đa `range`), dừng trước tường, vực, vách tre đang mọc, rãnh nước, lưới chông và lưới khăn.
 * Server và máy người bay gọi cùng hàm nên đoán khớp.
 */
export function dropSpot(w: World, from: V2, to: V2, range: number): V2 {
  const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz), far = Math.min(l, range);
  const grids = w.floor.rooms.flatMap((r) => (r.puzzle?.kind === 'seer' || r.puzzle?.kind === 'veil' ? [r.puzzle] : []));
  const ok = (x: number, z: number) => w.free(x, z, MOVE.radius) && !(w.floor.tide && grooveAt(w.floor, x, z))
    && !grids.some((g) => x > g.x0 && x < g.x0 + g.nx * g.size && z > g.z0 && z < g.z0 + g.nz * g.size);
  let at: V2 = { x: from.x, z: from.z };
  for (let d = 0.25; d < far + 0.25; d += 0.25) {
    const k = Math.min(d, far) / l, x = from.x + dx * k, z = from.z + dz * k;
    if (!ok(x, z)) break;
    at = { x, z };
  }
  return at;
}
/** Cất mình bay tới `to`: trong `dur` giây không điều khiển được, lực hất tắt dần đưa người tới đúng chỗ. */
export function soar(m: MoveState, to: V2, dur: number): void {
  m.vx = m.vz = m.dash = 0;
  m.kx = (to.x - m.x) * MOVE.knockDamp; m.kz = (to.z - m.z) * MOVE.knockDamp;
  m.stun = dur;
}
