// Tìm đường trên lưới 1 m: mỗi đích một trường khoảng cách, cả bầy quái và bot dùng chung.
import type { Box, FloorRoom, V2 } from '../shared/types.ts';
import { extent, touches } from '../shared/world.ts';
import type { Solid } from '../shared/world.ts';
import type { Sim } from './sim.ts';

const BODY = 0.45, TRY = [0, -0.3, 0.3], REFRESH = 0.25, MAX_FIELDS = 24, DIRECT = 14, FAR = 0x7fffffff;
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** nửa bề rộng lối qua cửa và bề sâu phải trống trước cửa, m */
const MOUTH = 1.3, MOUTH_D = 1;

/** khung ô [i0, j0, i1, j1], kể cả hai đầu */
type Frame = [number, number, number, number];
/** Lối đi của một phòng nếu đặt thêm vật: mọi cửa (và tường nứt) còn tới được nhau, số ô bị cắt rời thêm, trước cửa nào cũng còn trống 1 m. */
export interface Passage { ok: boolean; linked: boolean; sealed: number; mouths: boolean }
interface Gate { x: number; z: number; nx: number; nz: number }
interface Field { dist: Int32Array; goal: number; at: number; ver: number }

export class Nav {
  private w = 0; private h = 0; private x0 = 0; private z0 = 0;
  private open!: Uint8Array;
  /** điểm đứng được trong mỗi ô (không nhất thiết là tâm, để lọt khe hẹp) và các hướng đi tiếp được */
  private px!: Float64Array; private pz!: Float64Array; private edge!: Uint8Array;
  private fields = new Map<number, Field>();
  /** hộp của mọi món tương tác, đúng như lúc lưới được dựng */
  private seen = new Map<Solid, Solid>();
  /** Trụ Sấm: hộp chỉ tắt 0,8 giây lúc phóng, nên tự nó không làm dựng lại lưới, chỉ được cập nhật cùng món khác */
  private brief: Set<number>;
  private ver = 0; private checked = -1;
  private buckets: number[][] = Array.from({ length: 64 }, () => []);
  private s: Sim; private body: number;
  /** bước dò dọc đường đi, m: tầng có cây đổ nhiều khe sát nút, dò thưa thì khe 0,88 m vẫn tính là lọt rồi cả người lẫn quái kẹt ở đó */ private pitch: number;
  /** body: nửa bề ngang thân mà lối phải lọt; lưới dò lối cho cây đổ lấy rộng hơn người để khe sát nút không tính là lối */
  constructor(s: Sim, body = BODY) {
    this.s = s; this.body = body; this.pitch = s.floor.fell ? 0.1 : 0.25;
    const b = s.floor.bounds;
    this.x0 = b.x0; this.z0 = b.z0;
    this.w = Math.ceil(b.x1 - b.x0); this.h = Math.ceil(b.z1 - b.z0);
    this.brief = new Set(s.floor.objs.filter((o) => o.kind === 'pylon').map((o) => o.id));
  }
  /** Hộp của món nào đổi (cửa mở đóng, thùng bị dời, cây nằm xuống) thì dựng lại lưới quanh hộp cũ và hộp mới của nó. */
  private refresh(): void {
    if (this.open && this.s.now - this.checked < 0.2) return;
    this.checked = this.s.now;
    this.sync();
  }
  /** số lần vật chắn đã đổi; gọi lúc vào tầng thì cũng là dựng lưới trước, khỏi dồn vào nhịp đầu tiên cần tới nó */ version(): number { this.sync(); return this.ver; }
  private sync(): void {
    const first = !this.open, dirty: Frame[] = [], brief: Solid[] = [];
    let moved = first;
    if (first) {
      const n = this.w * this.h;
      this.open = new Uint8Array(n); this.edge = new Uint8Array(n); this.px = new Float64Array(n); this.pz = new Float64Array(n);
      dirty.push([0, 0, this.w - 1, this.h - 1]);
    }
    const note = (o: Solid, was = this.seen.get(o)) => {
      if (!first) { if (was?.on) dirty.push(this.frame(was)); if (o.on) dirty.push(this.frame(o)); }
      this.seen.set(o, { ...o });
    };
    for (const o of this.s.world.solids) {
      if (o.obj < 0) continue;
      const was = this.seen.get(o);
      if (was && was.on === o.on && was.x === o.x && was.z === o.z && was.hx === o.hx && was.hz === o.hz && was.c === o.c && was.s === o.s) continue;
      if (this.brief.has(o.obj)) { brief.push(o); continue; }
      note(o);
      moved = true;
    }
    if (!moved) return;
    for (const o of brief) note(o);
    // món đang được khiêng hay trôi mà dời chỗ thì lưới không đổi, nhưng đường đi vẫn tính lại theo chỗ mới của đích
    this.ver++;
    this.scan(dirty);
  }
  private frame(o: Solid): Frame {
    const e = extent(o);
    return [Math.floor(o.x - e.x - this.x0), Math.floor(o.z - e.z - this.z0), Math.floor(o.x + e.x - this.x0), Math.floor(o.z + e.z - this.z0)];
  }
  /** Hộp đổi chỗ đứng của ô cách nó 1 ô, và đường nối của ô cách nó 3 ô. */
  private scan(frames: Frame[]): void {
    for (const f of frames) this.each(f, 1, (c) => this.spot(c));
    for (const f of frames) this.each(f, 3, (c) => this.link(c));
  }
  private each([i0, j0, i1, j1]: Frame, grow: number, fn: (c: number) => void): void {
    for (let j = Math.max(0, j0 - grow); j <= Math.min(this.h - 1, j1 + grow); j++)
      for (let i = Math.max(0, i0 - grow); i <= Math.min(this.w - 1, i1 + grow); i++) fn(j * this.w + i);
  }
  private spot(c: number): void {
    const x = this.x0 + (c % this.w) + 0.5, z = this.z0 + Math.floor(c / this.w) + 0.5;
    this.open[c] = 0;
    for (let i = 0; i < 9 && !this.open[c]; i++) {
      const ax = x + TRY[i % 3], az = z + TRY[Math.floor(i / 3)];
      if (this.s.world.free(ax, az, this.body)) { this.open[c] = 1; this.px[c] = ax; this.pz[c] = az; }
    }
  }
  private link(c: number): void {
    this.edge[c] = 0;
    if (!this.open[c]) return;
    for (let k = 0; k < 8; k++) {
      const m = this.near(c, k);
      if (m >= 0 && this.open[m] && this.clear(this.px[c], this.pz[c], this.px[m], this.pz[m], this.body)) this.edge[c] |= 1 << k;
    }
  }
  /**
   * Thử đúng một phương án: nếu đặt thêm `boxes` vào phòng và cất hộp của món `without` (cây đang đứng) thì lối đi ra sao.
   * Không đổi gì trong lưới hay va chạm. Mất khoảng 1 ms nên mỗi nhịp chỉ nên thử một phương án.
   */
  probe(room: FloorRoom, boxes: readonly Box[], without = -1): Passage {
    this.sync();
    const gates = this.gates(room), starts = gates.map((g) => this.sill(g));
    const before = this.reach(room, starts.flat());
    const kept = [this.open.slice(), this.edge.slice(), this.px.slice(), this.pz.slice()] as const;
    const out = this.s.world.suppose(boxes, without, (added) => {
      this.scan([...added, ...this.s.world.solids.filter((o) => without >= 0 && o.obj === without)].map((o) => this.frame(o)));
      const first = this.reach(room, starts[0] ?? []), after = this.reach(room, starts.flat());
      let sealed = 0;
      // ô vốn đã bị cắt rời từ trước thì không tính
      this.each(this.inside(room), 0, (c) => { if (this.open[c] && !after.has(c) && !(kept[0][c] && !before.has(c))) sealed++; });
      const linked = starts.every((l) => l.some((c) => first.has(c)));
      const mouths = gates.every((g) => {
        for (let t = -MOUTH; t <= MOUTH + 0.01; t += 0.2) for (let d = 0; d <= MOUTH_D; d += 0.2)
          if (added.some((o) => touches(o, g.x + g.nx * d + g.nz * t, g.z + g.nz * d - g.nx * t, 0.1))) return false;
        return true;
      });
      return { ok: linked && !sealed && mouths, linked, sealed, mouths };
    });
    [this.open, this.edge, this.px, this.pz] = kept;
    return out;
  }
  /**
   * Dùng sau khi có vật vừa chắn: trả hàm hỏi một thân bán kính r đang ở (x,z) phải dời đi đâu, null = đứng yên được.
   * Đứng được là không chạm vật nào và bước được sang một ô còn tới được cửa phòng.
   */
  haven(room: FloorRoom): (x: number, z: number, r: number) => V2 | null {
    this.sync();
    const ok = this.reach(room, this.gates(room).flatMap((g) => this.sill(g))), w = this.s.world;
    return (x, z, r) => {
      const c = this.cell(x, z);
      if (w.free(x, z, r - 0.03)) for (let k = -1; k < 8; k++) {
        const m = k < 0 ? c : this.near(c, k);
        if (m >= 0 && ok.has(m) && this.clear(x, z, this.px[m], this.pz[m])) return null;
      }
      let best = -1, bd = Infinity;
      for (const m of ok) {
        const d = Math.hypot(this.px[m] - x, this.pz[m] - z);
        if (d < bd && (r <= BODY || w.free(this.px[m], this.pz[m], r))) { bd = d; best = m; }
      }
      return best < 0 ? null : { x: this.px[best], z: this.pz[best] };
    };
  }
  /** Các lối của phòng: (x,z) giữa lối ở mép trong của phòng, (nx,nz) hướng vào phòng. Cây chắn phòng giấu cũng là một lối. */
  private gates(room: FloorRoom): Gate[] {
    const hide = this.s.floor.fell?.hide;
    return this.s.floor.objs.filter((o) => room.doors.includes(o.id) || (o.room === room.id && (o.kind === 'crack' || hide?.includes(o.id)))).map((o) => {
      const x = Math.min(room.x1, Math.max(room.x0, o.x)), z = Math.min(room.z1, Math.max(room.z0, o.z)), l = Math.hypot(x - o.x, z - o.z) || 1;
      return { x, z, nx: (x - o.x) / l, nz: (z - o.z) / l };
    });
  }
  /** hai ô ngay giữa lối: lấy rộng hơn thì có ô nằm bên kia thân cây vẫn tính là tới được cửa */
  private sill(g: Gate): number[] { return [-0.5, 0.5].map((t) => this.cell(g.x + g.nx * 0.9 + g.nz * t, g.z + g.nz * 0.9 - g.nx * t)); }
  private inside(r: FloorRoom): Frame { return [Math.floor(r.x0 - this.x0), Math.floor(r.z0 - this.z0), Math.floor(r.x1 - this.x0), Math.floor(r.z1 - this.z0)]; }
  /** Các ô đi bộ tới được từ `from` mà không ra khỏi phòng. */
  private reach(room: FloorRoom, from: number[]): Set<number> {
    const [i0, j0, i1, j1] = this.inside(room), seen = new Set(from.filter((c) => this.open[c]));
    for (const c of seen) for (let k = 0; k < 8; k++) {
      if (!(this.edge[c] & (1 << k))) continue;
      const m = this.near(c, k), i = m % this.w, j = Math.floor(m / this.w);
      if (i >= i0 && i <= i1 && j >= j0 && j <= j1) seen.add(m);
    }
    return seen;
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
  clear(ax: number, az: number, bx: number, bz: number, body = BODY): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / this.pitch);
    for (let k = 1; k < n; k++) if (!this.s.world.free(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, body)) return false;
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
