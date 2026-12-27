// Va chạm và bước đi của một người, client dự đoán và server quyết định gọi cùng hàm.
import { clamp, wrap } from '@hub/core/math.ts';
import { BODY, CORE, DT, MOVE } from './config.ts';
import { WORLD_R } from './map.ts';
import type { Circle, MapData } from './map.ts';
import { BTN } from './types.ts';
import type { Input, MoveState, V2, V3 } from './types.ts';

export interface StepOpts { /** free: tay không; drag: kéo lõi; duo: khiêng đôi; down: gục */ mode: 'free' | 'drag' | 'duo' | 'down'; /** chỗ người khiêng cùng */ px: number; pz: number; /** lõi đang nằm đất hay đã cắm: vật cản tròn bán kính CORE.r */ core?: V2 | null }
export interface StepOut { jumped: boolean; /** tốc độ rơi lúc chạm đất, 0 = không vừa đáp */ landed: number }

interface Solid extends Circle { top: number }
const CELL = 4, key = (cx: number, cz: number) => (cx + 512) * 1024 + (cz + 512);
/** đứng được trên một vật khi chân cao hơn đỉnh, chừa sai số */
const LIP = 0.05;
/** xuống dốc hụt chừng này mỗi tick vẫn bám đất */
const SNAP = 0.22;
/** khiêng đôi: lệch quá chừng này thì không đi xa thêm được; phần lệch kéo về mỗi giây */
const SLACK = 0.5, TUG = 1.5;
/** lõi cao chừng này, nhảy lên đứng được; mỗi tick chỉ đẩy người ra tối đa chừng này (bị lăn trúng thì dạt nhẹ, không văng) */
const CORE_TOP = 1, NUDGE = 0.12;
const q5 = (v: number) => Math.round(v * 1e5) / 1e5;

export class World {
  readonly map: MapData;
  private grid = new Map<number, Solid[]>();
  private solids: Solid[];
  constructor(map: MapData) {
    this.map = map;
    this.solids = map.solids.map((c) => ({ ...c, top: map.height(c.x, c.z) + c.h }));
    // mỗi vật ghi vào mọi ô mà nó cộng 1 m chạm tới: tra một ô là đủ cho thân bán kính dưới 1 m
    for (const s of this.solids) {
      const e = s.r + 1;
      for (let cx = Math.floor((s.x - e) / CELL); cx <= Math.floor((s.x + e) / CELL); cx++)
        for (let cz = Math.floor((s.z - e) / CELL); cz <= Math.floor((s.z + e) / CELL); cz++) {
          const l = this.grid.get(key(cx, cz));
          if (l) l.push(s); else this.grid.set(key(cx, cz), [s]);
        }
    }
  }
  /** vật cản quanh một điểm */
  near(x: number, z: number): readonly Solid[] { return this.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []; }
  /** mặt đứng được dưới chân người đang ở độ cao y */
  floor(x: number, z: number, y: number): number {
    let g = this.map.height(x, z);
    for (const s of this.near(x, z)) if (s.top > g && y >= s.top - LIP && Math.hypot(x - s.x, z - s.z) < s.r + BODY.r / 2) g = s.top;
    return g;
  }
  /** Đẩy thân tròn ra khỏi vật cản cao hơn chân; phần vận tốc đâm vào bị bỏ (bounce 0) hoặc dội lại. */
  push(m: { x: number; z: number; vx: number; vz: number }, r: number, y: number, bounce = 0): void {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of this.near(m.x, m.z)) {
        if (y >= s.top - LIP) continue;
        let nx = m.x - s.x, nz = m.z - s.z;
        const d = Math.hypot(nx, nz), min = s.r + r;
        if (d >= min - 1e-6) continue;
        if (d > 1e-6) { nx /= d; nz /= d; } else { nx = 1; nz = 0; }
        m.x = s.x + nx * min; m.z = s.z + nz * min;
        const vn = m.vx * nx + m.vz * nz;
        if (vn < 0) { m.vx -= nx * vn * (1 + bounce); m.vz -= nz * vn * (1 + bounce); }
        moved = true;
      }
      if (!moved) break;
    }
  }
  /** Quãng từ o theo hướng đơn vị d tới mặt đất hoặc vật cản, tối đa max. */
  rayGround(o: V3, d: V3, max: number): number {
    let best = max;
    const a = d.x * d.x + d.z * d.z;
    for (const s of this.solids) {
      const ox = o.x - s.x, oz = o.z - s.z;
      let t0 = 0, t1 = best;
      if (a > 1e-9) {
        const b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - s.r * s.r);
        if (disc <= 0) continue;
        const k = Math.sqrt(disc);
        t0 = Math.max(t0, (-b - k) / a); t1 = Math.min(t1, (-b + k) / a);
      } else if (ox * ox + oz * oz > s.r * s.r) continue;
      if (Math.abs(d.y) < 1e-9) { if (o.y > s.top) continue; }
      else if (d.y < 0) t0 = Math.max(t0, (s.top - o.y) / d.y);
      else t1 = Math.min(t1, (s.top - o.y) / d.y);
      if (t0 <= t1 && t0 < best) best = t0;
    }
    const under = (t: number) => o.y + d.y * t < this.map.height(o.x + d.x * t, o.z + d.z * t);
    for (let prev = 0, t = 0.5; prev < best; prev = t, t += 0.5) {
      const at = Math.min(t, best);
      if (!under(at)) continue;
      let lo = prev, hi = at;
      for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (under(mid)) hi = mid; else lo = mid; }
      return hi;
    }
    return best;
  }
}

export const newMove = (p: V2): MoveState => ({ x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, yaw: 0, air: 0, stun: 0 });

/** Một tick, sửa trực tiếp m. Trạng thái được làm tròn 5 số ngay tại đây nên bản gửi qua mạng chạy tiếp ra đúng từng bit. */
export function step(w: World, m: MoveState, i: Input, o: StepOpts): StepOut {
  const out: StepOut = { jumped: false, landed: 0 };
  const still = o.mode === 'down' || m.stun > 0;
  m.stun = Math.max(0, m.stun - DT);
  let wx = still ? 0 : i.mx, wz = still ? 0 : i.mz;
  let l = Math.hypot(wx, wz);
  if (l > 1) { wx /= l; wz /= l; l = 1; }
  const aiming = !still && o.mode === 'free' && !!(i.b & (BTN.AIM | BTN.FIRE));
  const run = !still && o.mode !== 'drag' && !!(i.b & BTN.RUN);
  const speed = aiming ? MOVE.aim : (run ? MOVE.run : MOVE.walk) * (o.mode === 'drag' ? CORE.drag : o.mode === 'duo' ? CORE.duo : 1);
  if (aiming) m.yaw = i.yaw;
  else if (l > 0.05) m.yaw = wrap(m.yaw + wrap(Math.atan2(wx, wz) - m.yaw) * Math.min(1, 12 * DT));

  if (o.mode === 'down') m.vx = m.vz = 0;
  else if (!m.air || l > 0.05) {
    const a = (m.air ? MOVE.air : l > 0.05 ? MOVE.accel : MOVE.brake) * DT, ex = wx * speed - m.vx, ez = wz * speed - m.vz, e = Math.hypot(ex, ez);
    if (e <= a) { m.vx += ex; m.vz += ez; } else { m.vx += (ex / e) * a; m.vz += (ez / e) * a; }
  }
  // dốc quá đứng: không leo được, trượt xuống
  const y0 = m.y, h = w.map.height;
  if (y0 <= h(m.x, m.z) + SNAP) {
    const gx = (h(m.x + 0.2, m.z) - h(m.x - 0.2, m.z)) / 0.4, gz = (h(m.x, m.z + 0.2) - h(m.x, m.z - 0.2)) / 0.4, g = Math.hypot(gx, gz);
    if (g > MOVE.steep) {
      const up = Math.max(0, (m.vx * gx + m.vz * gz) / g), slide = MOVE.gravity * DT;
      m.vx -= (gx / g) * (up + slide); m.vz -= (gz / g) * (up + slide);
    }
  }

  let dx = m.vx * DT, dz = m.vz * DT;
  if (o.mode === 'duo') {
    let ux = o.px - m.x, uz = o.pz - m.z;
    const d = Math.hypot(ux, uz);
    if (d > 1e-6) { ux /= d; uz /= d; } else { ux = 1; uz = 0; }
    const over = d > CORE.far ? d - CORE.far : d < CORE.near ? d - CORE.near : 0;
    if (over) {
      // dir = chiều (theo u) làm lệch thêm
      const dir = over > 0 ? -1 : 1, worse = (dx * ux + dz * uz) * dir, cut = Math.max(0, worse) * Math.min(1, Math.abs(over) / SLACK);
      dx -= ux * cut * dir; dz -= uz * cut * dir;
      dx += ux * over * TUG * DT; dz += uz * over * TUG * DT;
    }
  }
  m.x += dx; m.z += dz;

  if (!m.air && !still && o.mode === 'free' && i.b & BTN.JUMP) { m.vy = MOVE.jump; m.air = 1; out.jumped = true; }
  if (m.air) { m.vy -= MOVE.gravity * DT; m.y += m.vy * DT; }
  const feet = Math.max(y0, m.y);
  w.push(m, BODY.r, feet);
  const c = o.core, top = c ? w.map.height(c.x, c.z) + CORE_TOP : 0;
  if (c && feet < top - LIP) {
    let nx = m.x - c.x, nz = m.z - c.z;
    const d = Math.hypot(nx, nz), over = CORE.r + BODY.r - d;
    if (over > 0) {
      if (d > 1e-6) { nx /= d; nz /= d; } else { nx = 1; nz = 0; }
      m.x += nx * Math.min(over, NUDGE); m.z += nz * Math.min(over, NUDGE);
      const vn = m.vx * nx + m.vz * nz;
      if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; }
    }
  }
  const r = Math.hypot(m.x, m.z);
  if (r > WORLD_R) { m.x *= WORLD_R / r; m.z *= WORLD_R / r; }
  let g = w.floor(m.x, m.z, feet);
  if (c && top > g && feet >= top - LIP && Math.hypot(m.x - c.x, m.z - c.z) < CORE.r + BODY.r / 2) g = top;
  if (m.air) {
    if (m.y <= g) {
      if (m.vy <= 0) { out.landed = -m.vy; m.vy = 0; m.air = 0; }
      m.y = g;
    }
  } else if (m.y - g > SNAP) { m.air = 1; m.vy = 0; }
  else m.y = g;

  m.x = q5(m.x); m.y = q5(m.y); m.z = q5(m.z); m.vx = q5(m.vx); m.vy = q5(m.vy); m.vz = q5(m.vz); m.yaw = q5(m.yaw); m.stun = q5(clamp(m.stun, 0, 9));
  return out;
}
