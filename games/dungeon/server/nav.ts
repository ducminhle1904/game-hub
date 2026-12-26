// Tìm đường trên lưới 1 m: mỗi đích một trường khoảng cách, cả bầy quái và bot dùng chung.
import type { V2 } from '../shared/types.ts';
import type { Sim } from './sim.ts';

const BODY = 0.45, TRY = [0, -0.3, 0.3], REFRESH = 0.25, MAX_FIELDS = 24, DIRECT = 14, FAR = 0x7fffffff;
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1];

interface Field { dist: Int32Array; goal: number; at: number; ver: number }

export class Nav {
  private w = 0; private h = 0; private x0 = 0; private z0 = 0;
  private open!: Uint8Array;
  /** điểm đứng được trong mỗi ô (không nhất thiết là tâm, để lọt khe hẹp) và các hướng đi tiếp được */
  private px!: Float64Array; private pz!: Float64Array; private edge!: Uint8Array;
  private fields = new Map<number, Field>();
  private movable: number[] = [];
  private sig = NaN; private ver = 0; private checked = -1;
  private buckets: number[][] = Array.from({ length: 64 }, () => []);
  private s: Sim;
  constructor(s: Sim) {
    this.s = s;
    const b = s.floor.bounds;
    this.x0 = b.x0; this.z0 = b.z0;
    this.w = Math.ceil(b.x1 - b.x0); this.h = Math.ceil(b.z1 - b.z0);
    for (const o of s.floor.objs) if (['door', 'crack', 'crate', 'oil', 'barrel'].includes(o.kind)) this.movable.push(o.id);
  }
  /** Cửa mở đóng, thùng bị dời thì dựng lại lưới. */
  private refresh(): void {
    if (this.s.now - this.checked < 0.2 && this.sig === this.sig) return;
    this.checked = this.s.now;
    let sig = 0;
    for (const id of this.movable) { const o = this.s.obj(id); sig = (sig * 31 + o.st * 7 + Math.round(o.x * 2) * 3 + Math.round(o.z * 2) + id) % 1000000007; }
    if (sig === this.sig) return;
    this.sig = sig; this.ver++;
    const n = this.w * this.h;
    if (!this.open) { this.open = new Uint8Array(n); this.edge = new Uint8Array(n); this.px = new Float64Array(n); this.pz = new Float64Array(n); }
    for (let c = 0; c < n; c++) {
      const x = this.x0 + (c % this.w) + 0.5, z = this.z0 + Math.floor(c / this.w) + 0.5;
      this.open[c] = 0;
      for (let i = 0; i < 9 && !this.open[c]; i++) {
        const ax = x + TRY[i % 3], az = z + TRY[Math.floor(i / 3)];
        if (this.s.world.free(ax, az, BODY)) { this.open[c] = 1; this.px[c] = ax; this.pz[c] = az; }
      }
    }
    for (let c = 0; c < n; c++) {
      this.edge[c] = 0;
      if (!this.open[c]) continue;
      for (let k = 0; k < 8; k++) {
        const m = this.near(c, k);
        if (m >= 0 && this.open[m] && this.clear(this.px[c], this.pz[c], this.px[m], this.pz[m])) this.edge[c] |= 1 << k;
      }
    }
  }
  private near(c: number, k: number): number {
    const x = (c % this.w) + NX[k], z = Math.floor(c / this.w) + NZ[k];
    return x < 0 || z < 0 || x >= this.w || z >= this.h ? -1 : z * this.w + x;
  }
  private cell(x: number, z: number): number {
    const i = Math.min(this.w - 1, Math.max(0, Math.floor(x - this.x0))), j = Math.min(this.h - 1, Math.max(0, Math.floor(z - this.z0)));
    return j * this.w + i;
  }
  /** Đường thẳng đi bộ được (không chỉ nhìn thấy). */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25);
    for (let k = 1; k < n; k++) if (!this.s.world.free(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, BODY)) return false;
    return true;
  }
  private fill(f: Field): void {
    const { dist } = f, b = this.buckets;
    dist.fill(FAR);
    for (const l of b) l.length = 0;
    let left = 0;
    const seed = (c: number, d: number) => { if (d < dist[c]) { dist[c] = d; b[d % 64].push(c); left++; } };
    const gx = f.goal % this.w, gz = Math.floor(f.goal / this.w);
    // đích nằm trong vật cản (cần gạt, gương) thì loang từ các ô trống quanh nó
    for (let r = 0; r <= 3 && !left; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const x = gx + i, z = gz + j;
      if (x >= 0 && z >= 0 && x < this.w && z < this.h && this.open[z * this.w + x]) seed(z * this.w + x, Math.round(Math.hypot(i, j) * 10));
    }
    for (let d = 0; left > 0; d++) {
      const l = b[d % 64];
      for (let i = 0; i < l.length; i++) {
        const c = l[i];
        left--;
        if (dist[c] !== d) continue;
        for (let k = 0; k < 8; k++) if (this.edge[c] & (1 << k)) seed(this.near(c, k), d + (k < 4 ? 10 : 14));
      }
      l.length = 0;
    }
  }
  private field(key: number, goal: number): Field {
    let f = this.fields.get(key);
    if (f && f.ver === this.ver && (f.goal === goal || this.s.now - f.at < REFRESH)) return f;
    if (!f) {
      if (this.fields.size >= MAX_FIELDS) {
        let old = 0, at = Infinity;
        for (const [k, v] of this.fields) if (v.at < at) { at = v.at; old = k; }
        f = this.fields.get(old)!; this.fields.delete(old);
      } else f = { dist: new Int32Array(this.w * this.h), goal, at: 0, ver: 0 };
      this.fields.set(key, f);
    }
    f.goal = goal; f.at = this.s.now; f.ver = this.ver;
    this.fill(f);
    return f;
  }
  /** Hướng đơn vị nên đi để từ (x,z) tới đích. `key` > 0 cho đích đang di chuyển (id người chơi) để tính thưa nhịp. */
  dir(x: number, z: number, gx: number, gz: number, out: V2, key = 0): V2 {
    this.refresh();
    let tx = gx, tz = gz;
    if (Math.hypot(gx - x, gz - z) > DIRECT || !this.clear(x, z, gx, gz)) {
      const goal = this.cell(gx, gz), f = this.field(key > 0 ? key : -1 - goal, goal), c = this.cell(x, z);
      let best = this.open[c] ? f.dist[c] : FAR, to = -1;
      for (let k = 0; k < 8; k++) {
        const n = this.near(c, k);
        if (n < 0 || f.dist[n] >= best) continue;
        // đang đứng ở ô kẹt thì nhận ô kề nào đi thẳng tới được
        if (this.open[c] ? this.edge[c] & (1 << k) : this.open[n] && this.clear(x, z, this.px[n], this.pz[n])) { best = f.dist[n]; to = n; }
      }
      if (to >= 0) {
        // chưa thấy thẳng ô kế thì về điểm đứng của ô mình trước
        if (this.open[c] && !this.clear(x, z, this.px[to], this.pz[to]) && Math.hypot(this.px[c] - x, this.pz[c] - z) > 0.1) to = c;
        tx = this.px[to]; tz = this.pz[to];
      }
    }
    const l = Math.hypot(tx - x, tz - z);
    out.x = l > 1e-3 ? (tx - x) / l : 0; out.z = l > 1e-3 ? (tz - z) / l : 0;
    return out;
  }
}
