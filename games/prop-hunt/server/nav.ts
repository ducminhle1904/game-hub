// Lưới đi bộ cho bot: A* 8 hướng trên World.isFree, làm thẳng đường.
import type { World } from '../shared/world.ts';
import type { Mover, V3 } from '../shared/types.ts';
import { sizeOf } from '../shared/catalog.ts';

const CELL = 0.75;
const BODY = { radius: 0.42, height: 1.6 };
/** Giá thêm cho ô nguy hiểm: vùng gây sát thương né hẳn nếu có đường khác, làn xe chỉ băng qua. */
const HURT = 30, LANE = 2;

/** Khoảng cách từ (x,z) tới đường chạy của xe. */
export function laneDist(v: Mover, x: number, z: number): number {
  const pts = v.loop ? [...v.path, v.path[0]] : v.path;
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
}
/** Bán kính xe tông (như Game.environment, chưa cộng thân người). */
export function moverReach(v: Mover): number { const [w, , d] = sizeOf(v.m); return (Math.max(w, d) / 2) * v.s * 0.8; }

export class Nav {
  readonly w: number; readonly h: number;
  private x0: number; private z0: number;
  private free: Uint8Array; private extra: Uint8Array; private gy: Float32Array; private comp: Int32Array;
  private g: Float32Array; private from: Int32Array; private mark: Int32Array; private run = 0;
  /** ô → id cửa nằm trên ô đó */ readonly doorAt = new Map<number, number>();

  constructor(world: World) {
    const b = world.map.bounds;
    this.x0 = b.x0; this.z0 = b.z0;
    this.w = Math.max(1, Math.ceil((b.x1 - b.x0) / CELL)); this.h = Math.max(1, Math.ceil((b.z1 - b.z0) / CELL));
    const n = this.w * this.h;
    this.free = new Uint8Array(n); this.extra = new Uint8Array(n); this.gy = new Float32Array(n); this.comp = new Int32Array(n);
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n);
    // Tạm mở mọi cửa khi dựng lưới
    const doors = world.solids.filter((s) => s.kind === 'i' && world.map.interact.some((i) => i.id === s.ref && i.kind === 'door'));
    const was = doors.map((s) => s.on);
    for (const s of doors) { const i = world.map.interact.find((t) => t.id === s.ref)!; s.on = !!i.locked && !i.init; } // cổng cần gạt: bot đi vòng
    for (let c = 0; c < n; c++) {
      const x = this.cx(c), z = this.cz(c);
      const g = world.groundAt(x, z, 0.3, 1.2);
      this.gy[c] = g;
      this.free[c] = world.isFree(x, g + 0.1, z, BODY) ? 1 : 0;
      if (world.map.zones.some((o) => o.kind === 'hurt' && Math.abs(x - o.x) <= o.hx + 0.45 && Math.abs(z - o.z) <= o.hz + 0.45 && g <= o.y1)) this.extra[c] = HURT;
      else if (world.map.movers.some((v) => laneDist(v, x, z) < moverReach(v) + BODY.radius)) this.extra[c] = LANE;
    }
    doors.forEach((s, i) => (s.on = was[i]));
    for (const s of doors) {
      const r = Math.max(s.hx, s.hz) + 0.3;
      for (let c = 0; c < n; c++) {
        const rx = this.cx(c) - s.x, rz = this.cz(c) - s.z;
        if (Math.abs(rx) > r || Math.abs(rz) > r) continue;
        if (Math.abs(rx * s.c - rz * s.s) < s.hx + 0.3 && Math.abs(rx * s.s + rz * s.c) < s.hz + 0.3) this.doorAt.set(c, s.ref);
      }
    }
    // Gán vùng liên thông
    let id = 0;
    for (let c = 0; c < n; c++) {
      if (!this.free[c] || this.comp[c]) continue;
      this.comp[c] = ++id;
      const stack = [c];
      while (stack.length) for (const [d] of this.next(stack.pop()!)) if (!this.comp[d]) { this.comp[d] = id; stack.push(d); }
    }
  }
  /** Ô nằm trong vùng gây sát thương. */
  hurts(x: number, z: number): boolean { return this.extra[this.cellAt(x, z)] === HURT; }
  private cx(c: number) { return this.x0 + ((c % this.w) + 0.5) * CELL; }
  private cz(c: number) { return this.z0 + (Math.floor(c / this.w) + 0.5) * CELL; }
  point(c: number): V3 { return { x: this.cx(c), y: this.gy[c], z: this.cz(c) }; }
  cellAt(x: number, z: number): number {
    const i = Math.min(this.w - 1, Math.max(0, Math.floor((x - this.x0) / CELL))), j = Math.min(this.h - 1, Math.max(0, Math.floor((z - this.z0) / CELL)));
    return j * this.w + i;
  }
  /** Ô trống gần (x,z) nhất, -1 nếu không có. comp > 0: chỉ lấy ô cùng vùng. */
  nearest(x: number, z: number, comp = 0, max = 8, safe = false): number {
    const c = this.cellAt(x, z), ci = c % this.w, cj = Math.floor(c / this.w);
    for (let r = 0; r <= max; r++) {
      let best = -1, bd = Infinity;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = ci + i, b = cj + j;
        if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue;
        const d = b * this.w + a;
        if (!this.free[d] || (comp && this.comp[d] !== comp) || (safe && this.extra[d])) continue;
        const l = Math.hypot(this.cx(d) - x, this.cz(d) - z);
        if (l < bd) { bd = l; best = d; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  compAt(x: number, z: number): number { const c = this.nearest(x, z); return c < 0 ? 0 : this.comp[c]; }
  /** Số ô bị chắn quanh ô c (0..8), dùng để tìm góc khuất. */
  walls(c: number): number { return 8 - this.next(c).length; }
  private next(c: number): [number, number][] {
    const i = c % this.w, j = Math.floor(c / this.w), out: [number, number][] = [];
    const ok = (a: number, b: number) => a >= 0 && b >= 0 && a < this.w && b < this.h && this.free[b * this.w + a] === 1 && Math.abs(this.gy[b * this.w + a] - this.gy[c]) <= 0.9;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if ((!di && !dj) || !ok(i + di, j + dj)) continue;
      if (di && dj && (!ok(i + di, j) || !ok(i, j + dj))) continue;
      out.push([(j + dj) * this.w + i + di, di && dj ? 1.414 : 1]);
    }
    return out;
  }
  private straight(a: V3, b: V3): boolean {
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / (CELL * 0.4));
    let y = this.gy[this.cellAt(a.x, a.z)];
    // Không làm thẳng xuyên qua chỗ đắt hơn hai đầu
    const top = Math.max(this.extra[this.cellAt(a.x, a.z)], this.extra[this.cellAt(b.x, b.z)]);
    const px = l ? (-(b.z - a.z) / l) * 0.3 : 0, pz = l ? ((b.x - a.x) / l) * 0.3 : 0;
    for (let k = 1; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n;
      for (const s of [-1, 0, 1]) { const c = this.cellAt(x + px * s, z + pz * s); if (!this.free[c] || this.extra[c] > top) return false; }
      const g = this.gy[this.cellAt(x, z)];
      if (Math.abs(g - y) > 0.55) return false;
      y = g;
    }
    return true;
  }
  /** Đường từ a tới b (không gồm a). Rỗng nếu không tới được. */
  path(a: V3, b: V3): V3[] {
    const s = this.nearest(a.x, a.z);
    if (s < 0) return [];
    // Đích ưu tiên ô an toàn ngay gần đó
    let t = this.nearest(b.x, b.z, this.comp[s], 3, true);
    if (t < 0) t = this.nearest(b.x, b.z, this.comp[s], 14);
    if (t < 0) return [];
    const run = ++this.run, heap: [number, number][] = [[0, s]];
    const h = (c: number) => Math.hypot((c % this.w) - (t % this.w), Math.floor(c / this.w) - Math.floor(t / this.w));
    const push = (f: number, c: number) => {
      let i = heap.push([f, c]) - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; }
      heap[i] = [f, c];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) {
          let k = i * 2 + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[k][0] >= last[0]) break;
          heap[i] = heap[k]; i = k;
        }
        heap[i] = last;
      }
      return top;
    };
    this.mark[s] = run; this.g[s] = 0; this.from[s] = -1;
    while (heap.length) {
      const [f, c] = pop();
      if (c === t) break;
      if (f > this.g[c] + h(c) + 1e-3) continue;
      for (const [d, cost] of this.next(c)) {
        const g = this.g[c] + cost * (1 + this.extra[d]);
        if (this.mark[d] === run && this.g[d] <= g) continue;
        this.mark[d] = run; this.g[d] = g; this.from[d] = c;
        push(g + h(d), d);
      }
    }
    if (this.mark[t] !== run) return [];
    const cells: V3[] = [];
    for (let c = t; c >= 0 && c !== s; c = this.from[c]) cells.push(this.point(c));
    cells.reverse();
    const out: V3[] = [];
    let at: V3 = { x: a.x, y: a.y, z: a.z };
    for (let i = 0; i < cells.length;) {
      let j = i;
      while (j + 1 < cells.length && j - i < 16 && this.straight(at, cells[j + 1])) j++;
      out.push((at = cells[j]));
      i = j + 1;
    }
    return out;
  }
}
