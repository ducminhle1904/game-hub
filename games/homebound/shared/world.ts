// Va chạm và bước đi của một người, client dự đoán và server quyết định gọi cùng hàm.
import { clamp, wrap } from '@hub/core/math.ts';
import { BODY, CORE, DT, HOP, MOVE, SHIP } from './config.ts';
import type { Box, Circle, MapData } from './map.ts';
import { BTN } from './types.ts';
import type { Input, MoveState, V2, V3 } from './types.ts';

export interface StepOpts {
  /** free: tay không; drag: kéo đồ nặng; duo: khiêng đôi; down: gục; crate: ôm thùng; busy: nằm, ngồi, đang làm việc */ mode: 'free' | 'drag' | 'duo' | 'down' | 'crate' | 'busy';
  /** chỗ người khiêng cùng */ px: number; pz: number; /** đồ nặng đang nằm đất hay đã cắm: vật cản tròn bán kính CORE.r; y = chỗ nó nằm, thiếu thì mặt đất */ cores?: readonly (V2 & { y?: number })[];
}
export interface StepOut { jumped: boolean; /** tốc độ rơi lúc chạm đất, 0 = không vừa đáp */ landed: number; /** vừa giẫm nấm nhún */ bounced: boolean }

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
/** tốc độ bị cuốn ngay sát chỗ thủng */
const DRIFT = SHIP.suck * 0.3;
const q5 = (v: number) => Math.round(v * 1e5) / 1e5;

interface Wall extends Box { top: number }
type Grid<T> = Map<number, T[]>;
const NONE: readonly never[] = [];
/** ghi vật vào mọi ô mà hộp bao của nó, cộng 1 m, chạm tới: tra một ô là đủ cho thân bán kính dưới 1 m */
function file<T>(grid: Grid<T>, v: T, x: number, z: number, ex: number, ez: number, base?: Grid<T>): void {
  for (let cx = Math.floor((x - ex - 1) / CELL); cx <= Math.floor((x + ex + 1) / CELL); cx++)
    for (let cz = Math.floor((z - ez - 1) / CELL); cz <= Math.floor((z + ez + 1) / CELL); cz++) {
      const k = key(cx, cz), l = grid.get(k);
      if (l) l.push(v); else grid.set(k, [...(base?.get(k) ?? []), v]);
    }
}
/** đoạn [t0, t1] của tia nằm dưới đỉnh `top`: trả quãng vào nếu còn đoạn, không thì Infinity */
function under(o: V3, d: V3, t0: number, t1: number, top: number): number {
  if (Math.abs(d.y) < 1e-9) { if (o.y > top) return Infinity; }
  else if (d.y < 0) t0 = Math.max(t0, (top - o.y) / d.y);
  else t1 = Math.min(t1, (top - o.y) / d.y);
  return t0 <= t1 ? t0 : Infinity;
}
function raySolid(o: V3, d: V3, s: Solid, max: number): number {
  const a = d.x * d.x + d.z * d.z, ox = o.x - s.x, oz = o.z - s.z;
  if (a <= 1e-9) return ox * ox + oz * oz > s.r * s.r ? Infinity : under(o, d, 0, max, s.top);
  const b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - s.r * s.r);
  if (disc <= 0) return Infinity;
  const k = Math.sqrt(disc);
  return under(o, d, Math.max(0, (-b - k) / a), Math.min(max, (-b + k) / a), s.top);
}
function rayWall(o: V3, d: V3, w: Wall, max: number): number {
  let t0 = 0, t1 = max;
  if (Math.abs(d.x) < 1e-9) { if (Math.abs(o.x - w.x) > w.hx) return Infinity; }
  else { const u = (w.x - w.hx - o.x) / d.x, v = (w.x + w.hx - o.x) / d.x; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  if (Math.abs(d.z) < 1e-9) { if (Math.abs(o.z - w.z) > w.hz) return Infinity; }
  else { const u = (w.z - w.hz - o.z) / d.z, v = (w.z + w.hz - o.z) / d.z; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  return under(o, d, t0, t1, w.top);
}

export class World {
  readonly map: MapData;
  private grid: Grid<Solid> = new Map();
  private walls: Grid<Wall> = new Map();
  /** chỉ những ô có vật động: đã gồm cả vật đứng yên của ô đó */
  private moved: Grid<Solid> = new Map();
  private hops: readonly V2[] = NONE;
  private pulls: readonly V2[] = NONE;
  constructor(map: MapData) {
    this.map = map;
    for (const c of map.solids) file(this.grid, this.solid(c), c.x, c.z, c.r, c.r);
    for (const w of map.walls) file(this.walls, { ...w, top: map.height(w.x, w.z) + w.h }, w.x, w.z, w.hx, w.hz);
  }
  private solid(c: Circle): Solid { return { ...c, top: this.map.height(c.x, c.z) + c.h }; }
  /** Vật cản đổi theo trạng thái (dynamicSolids): thay cả danh sách mỗi lần. */
  setDynamic(list: readonly Circle[]): void {
    this.moved = new Map();
    for (const c of list) file(this.moved, this.solid(c), c.x, c.z, c.r, c.r, this.grid);
  }
  /** nấm nhún đã đặt */
  setHops(list: readonly V2[]): void { this.hops = list; }
  /** lỗ thủng trên vỏ tàu đang hút người */
  setPulls(list: readonly V2[]): void { this.pulls = list; }
  /** bị cuốn về phía các lỗ trong tầm, sửa trực tiếp m */
  pull(m: { x: number; z: number }): void {
    for (const l of this.pulls) {
      const dx = l.x - m.x, dz = l.z - m.z, d = Math.hypot(dx, dz);
      if (d >= SHIP.suckR || d < 0.3) continue;
      const k = (DRIFT * (1 - d / SHIP.suckR) * DT) / d;
      m.x += dx * k; m.z += dz * k;
    }
  }
  /** nấm nhún dưới chân người đứng ở m */
  onHop(m: V3): boolean { return this.hops.some((h) => Math.hypot(m.x - h.x, m.z - h.z) < HOP.r && m.y < this.map.height(h.x, h.z) + 0.3); }
  /** vật cản quanh một điểm */
  near(x: number, z: number): readonly Solid[] {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    return this.moved.get(k) ?? this.grid.get(k) ?? NONE;
  }
  /** mặt đứng được dưới chân người đang ở độ cao y */
  floor(x: number, z: number, y: number): number {
    let g = this.map.height(x, z);
    for (const s of this.near(x, z)) if (s.top > g && y >= s.top - LIP && Math.hypot(x - s.x, z - s.z) < s.r + BODY.r / 2) g = s.top;
    return g;
  }
  /** Đẩy thân tròn ra khỏi vật cản cao hơn chân; phần vận tốc đâm vào bị bỏ (bounce 0) hoặc dội lại. */
  push(m: { x: number; z: number; vx: number; vz: number }, r: number, y: number, bounce = 0): void {
    const out = (nx: number, nz: number, by: number) => {
      m.x += nx * by; m.z += nz * by;
      const vn = m.vx * nx + m.vz * nz;
      if (vn < 0) { m.vx -= nx * vn * (1 + bounce); m.vz -= nz * vn * (1 + bounce); }
    };
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of this.near(m.x, m.z)) {
        if (y >= s.top - LIP) continue;
        let nx = m.x - s.x, nz = m.z - s.z;
        const d = Math.hypot(nx, nz), min = s.r + r;
        if (d >= min - 1e-6) continue;
        if (d > 1e-6) { nx /= d; nz /= d; } else { nx = 1; nz = 0; }
        out(nx, nz, min - d);
        moved = true;
      }
      for (const w of this.walls.get(key(Math.floor(m.x / CELL), Math.floor(m.z / CELL))) ?? NONE as readonly Wall[]) {
        if (y >= w.top - LIP) continue;
        const dx = m.x - w.x, dz = m.z - w.z, qx = dx - clamp(dx, -w.hx, w.hx), qz = dz - clamp(dz, -w.hz, w.hz), d = Math.hypot(qx, qz);
        if (d >= r - 1e-6) continue;
        if (d > 1e-6) out(qx / d, qz / d, r - d);
        // tâm lọt vào trong tường: ra theo cạnh gần nhất
        else if (w.hx - Math.abs(dx) < w.hz - Math.abs(dz)) out(dx < 0 ? -1 : 1, 0, w.hx - Math.abs(dx) + r);
        else out(0, dz < 0 ? -1 : 1, w.hz - Math.abs(dz) + r);
        moved = true;
      }
      if (!moved) break;
    }
  }
  /** Quãng từ o theo hướng đơn vị d tới mặt đất hoặc vật cản, tối đa max. */
  rayGround(o: V3, d: V3, max: number): number {
    let best = max;
    // đi từng ô lưới theo tia, dừng khi ô kế đã xa hơn chỗ trúng
    let cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL);
    const sx = Math.sign(d.x), sz = Math.sign(d.z), dtx = sx ? CELL / Math.abs(d.x) : Infinity, dtz = sz ? CELL / Math.abs(d.z) : Infinity;
    let tx = sx ? ((cx + (sx > 0 ? 1 : 0)) * CELL - o.x) / d.x : Infinity, tz = sz ? ((cz + (sz > 0 ? 1 : 0)) * CELL - o.z) / d.z : Infinity;
    for (;;) {
      const k = key(cx, cz);
      for (const s of this.moved.get(k) ?? this.grid.get(k) ?? NONE as readonly Solid[]) { const t = raySolid(o, d, s, best); if (t < best) best = t; }
      for (const w of this.walls.get(k) ?? NONE as readonly Wall[]) { const t = rayWall(o, d, w, best); if (t < best) best = t; }
      if (Math.min(tx, tz) >= best) break;
      if (tx < tz) { cx += sx; tx += dtx; } else { cz += sz; tz += dtz; }
    }
    const below = (t: number) => o.y + d.y * t < this.map.height(o.x + d.x * t, o.z + d.z * t);
    for (let prev = 0, t = 0.5; prev < best; prev = t, t += 0.5) {
      const at = Math.min(t, best);
      if (!below(at)) continue;
      let lo = prev, hi = at;
      for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (below(mid)) hi = mid; else lo = mid; }
      return hi;
    }
    return best;
  }
}

export const newMove = (p: V2): MoveState => ({ x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, yaw: 0, air: 0, stun: 0 });

/** Một tick, sửa trực tiếp m. Trạng thái được làm tròn 5 số ngay tại đây nên bản gửi qua mạng chạy tiếp ra đúng từng bit. */
export function step(w: World, m: MoveState, i: Input, o: StepOpts): StepOut {
  const out: StepOut = { jumped: false, landed: 0, bounced: false };
  const frozen = o.mode === 'down' || o.mode === 'busy', still = frozen || m.stun > 0;
  m.stun = Math.max(0, m.stun - DT);
  let wx = still ? 0 : i.mx, wz = still ? 0 : i.mz;
  let l = Math.hypot(wx, wz);
  if (l > 1) { wx /= l; wz /= l; l = 1; }
  const aiming = !still && o.mode === 'free' && !!(i.b & (BTN.AIM | BTN.FIRE));
  const run = !still && o.mode !== 'drag' && !!(i.b & BTN.RUN);
  const pond = w.map.water, wet = !!pond && Math.hypot(m.x - pond.x, m.z - pond.z) < pond.r && w.map.height(m.x, m.z) < pond.y;
  const speed = (aiming ? MOVE.aim : (run ? MOVE.run : MOVE.walk) * (o.mode === 'drag' ? CORE.drag : o.mode === 'duo' ? CORE.duo : o.mode === 'crate' ? MOVE.crate : 1)) * (wet ? MOVE.wade : 1);
  if (aiming) m.yaw = i.yaw;
  else if (l > 0.05) m.yaw = wrap(m.yaw + wrap(Math.atan2(wx, wz) - m.yaw) * Math.min(1, 12 * DT));

  if (frozen) m.vx = m.vz = 0;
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
  // step() hãm vận tốc mỗi tick nên lực hút dời thẳng người
  if (!frozen) w.pull(m);

  if (!m.air && !still && (o.mode === 'free' || o.mode === 'crate') && i.b & BTN.JUMP) { m.vy = MOVE.jump; m.air = 1; out.jumped = true; }
  if (m.air) { m.vy -= MOVE.gravity * DT; m.y += m.vy * DT; }
  const feet = Math.max(y0, m.y);
  w.push(m, BODY.r, feet);
  const cores = o.cores ?? NONE;
  const base = (c: V2 & { y?: number }) => c.y ?? w.map.height(c.x, c.z);
  for (const c of cores) {
    if (feet >= base(c) + CORE_TOP - LIP || feet < base(c) - BODY.h) continue;
    let nx = m.x - c.x, nz = m.z - c.z;
    const d = Math.hypot(nx, nz), over = CORE.r + BODY.r - d;
    if (over <= 0) continue;
    if (d > 1e-6) { nx /= d; nz /= d; } else { nx = 1; nz = 0; }
    m.x += nx * Math.min(over, NUDGE); m.z += nz * Math.min(over, NUDGE);
    const vn = m.vx * nx + m.vz * nz;
    if (vn < 0) { m.vx -= nx * vn; m.vz -= nz * vn; }
  }
  const r = Math.hypot(m.x, m.z), max = w.map.radius;
  if (r > max) { m.x *= max / r; m.z *= max / r; }
  let g = w.floor(m.x, m.z, feet);
  for (const c of cores) {
    const top = base(c) + CORE_TOP;
    if (top > g && feet >= top - LIP && Math.hypot(m.x - c.x, m.z - c.z) < CORE.r + BODY.r / 2) g = top;
  }
  if (m.air) {
    if (m.y <= g) {
      if (m.vy <= 0) { out.landed = -m.vy; m.vy = 0; m.air = 0; }
      m.y = g;
    }
  } else if (m.y - g > SNAP) { m.air = 1; m.vy = 0; }
  else m.y = g;
  if (!m.air && !still && (o.mode === 'free' || o.mode === 'crate') && w.onHop(m)) { m.vy = MOVE.hop; m.air = 1; out.bounced = true; }

  m.x = q5(m.x); m.y = q5(m.y); m.z = q5(m.z); m.vx = q5(m.vx); m.vy = q5(m.vy); m.vz = q5(m.vz); m.yaw = q5(m.yaw); m.stun = q5(clamp(m.stun, 0, 9));
  return out;
}
