// Bày đồ cho vỏ rừng: bụi và đá lồi ra ở mép, tảng đá che đạn giữa sân, đèn lồng. Luật khe: giữa hai vật cản phải từ 1,9 m hoặc dưới 0,9 m,
// vì lưới tìm đường dùng thân 0,45 m cho mọi con còn quái to rộng 1,8 m: khe ở giữa thì lưới bảo đi được mà thân không lọt.
import type { Box, ClumpKind, V2 } from '../types.ts';
import type { Kit, Room, Slot } from './kit.ts';
import { mid, spots } from './rooms.ts';
import type { Plan } from './rooms.ts';

const SLIM = 0.45, WIDE = 0.95, STEP = 0.25;
/** [thân nhỏ, thân to, sai số của lưới dò]: luật, và bản chặt hơn để dùng lúc đặt vật */
const LOOSE = [SLIM, WIDE, 0.1] as const, TIGHT = [0.36, 1.12, 0] as const;

const discs = new Map<string, { di: Int8Array; dj: Int8Array; far: Float32Array }>();
/** các ô trong tầm wide + slack, gần trước xa sau */
function disc([, wide, slack]: readonly [number, number, number], step: number): { di: Int8Array; dj: Int8Array; far: Float32Array } {
  const key = `${wide},${slack},${step}`, had = discs.get(key);
  if (had) return had;
  const reach = Math.ceil((wide + slack) / step), l: [number, number, number][] = [];
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const d = Math.hypot(i, j) * step; if (d <= wide + slack) l.push([i, j, d]); }
  l.sort((a, b) => a[2] - b[2]);
  const out = { di: Int8Array.from(l, (o) => o[0]), dj: Int8Array.from(l, (o) => o[1]), far: Float32Array.from(l, (o) => o[2]) };
  discs.set(key, out);
  return out;
}

/** Lưới khoảng cách tới vật cản của một khung sân, thêm dần từng hộp. */
export class Yard {
  readonly w: number; readonly h: number;
  private free: Float32Array;
  /** những ô đã hỏng sẵn từ vỏ phòng, không tính cho vật đặt thêm */ private was: { loose: Uint8Array; tight: Uint8Array; lost: Uint8Array; far: Uint8Array } | null = null;
  private todo?: Int32Array; private tmp?: Uint8Array; private near?: Uint8Array; private back?: Float32Array;
  readonly x0: number; readonly z0: number; /** bước lưới, m */ readonly step: number;
  constructor(boxes: readonly Box[], x0: number, z0: number, x1: number, z1: number, step = STEP) {
    this.x0 = x0; this.z0 = z0; this.step = step;
    this.w = Math.ceil((x1 - x0) / step) + 1; this.h = Math.ceil((z1 - z0) / step) + 1;
    this.free = new Float32Array(this.w * this.h).fill(9);
    for (const b of boxes) this.lay(b);
  }
  /** Sân của một phòng, kể cả bề dày hàng cây; cửa coi như đang mở. */
  static of(k: Kit, r: Room, step = STEP): Yard { return new Yard(k.solids.filter((b) => b.obj === undefined || k.objs[b.obj].kind !== 'door'), r.x0 - 0.75, r.z0 - 0.75, r.x1 + 0.75, r.z1 + 0.75, step); }
  /** khung ô mà hộp này có thể đổi khoảng cách, nới thêm `pad` mét */
  private span(b: Box, pad: number): [number, number, number, number] {
    const a = (b.r * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), ex = b.hx * c + b.hz * s + pad, ez = b.hx * s + b.hz * c + pad;
    return [Math.max(0, Math.ceil((b.x - ex - this.x0) / this.step)), Math.max(0, Math.ceil((b.z - ez - this.z0) / this.step)), Math.min(this.w - 1, Math.floor((b.x + ex - this.x0) / this.step)), Math.min(this.h - 1, Math.floor((b.z + ez - this.z0) / this.step))];
  }
  private lay(b: Box): void {
    const a = (b.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), [i0, j0, i1, j1] = this.span(b, 1.5);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const rx = this.x0 + i * this.step - b.x, rz = this.z0 + j * this.step - b.z, dx = Math.max(0, Math.abs(rx * c - rz * s) - b.hx), dz = Math.max(0, Math.abs(rx * s + rz * c) - b.hz), d = Math.sqrt(dx * dx + dz * dz), k = j * this.w + i;
      if (d < this.free[k]) this.free[k] = d;
    }
  }
  /** Những chỗ thân `slim` đứng được mà thân `wide` không tới sát được (chỉ số ô); slack = sai số của lưới dò. `old`: ô đã hỏng sẵn thì bỏ qua, gặp ô hỏng mới là dừng. */
  private narrow([i0, j0, i1, j1]: readonly number[], rule: readonly [number, number, number], old?: Uint8Array): number[] {
    const { w, h, free, step } = this, [slim, wide] = rule, { di, dj, far } = disc(rule, step), n = far.length, out: number[] = [];
    let hit = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * w + i, c = free[k];
      if (c < slim || c >= wide || old?.[k]) continue;
      // ô bên cạnh vừa tìm thấy ở hướng nào thì hướng đó thường còn đúng
      const ha = i + di[hit], hb = j + dj[hit];
      if (ha >= 0 && hb >= 0 && ha < w && hb < h && free[hb * w + ha] >= wide) continue;
      // khoảng cách đổi không nhanh hơn bước đi, nên chỗ đủ rộng không thể gần hơn wide - c
      let d = 0, top = n;
      while (d < top) { const m = (d + top) >> 1; if (far[m] < wide - c - 1e-4) d = m + 1; else top = m; }
      for (; d < n; d++) { const a = i + di[d], b = j + dj[d]; if (a >= 0 && b >= 0 && a < w && b < h && free[b * w + a] >= wide) break; }
      if (d < n) hit = d;
      else { out.push(k); if (old) return out; }
    }
    return out;
  }
  /** Các khe kẹt theo luật, cả sân. */
  pinches(): V2[] { return this.narrow([0, 0, this.w - 1, this.h - 1], LOOSE).map((k) => ({ x: this.x0 + (k % this.w) * this.step, z: this.z0 + Math.floor(k / this.w) * this.step })); }
  /** 1 = thân cỡ `r` đứng được mà không đi tới được từ chỗ rộng nhất của sân */
  private cut(r: number, out: Uint8Array = new Uint8Array(this.free.length)): Uint8Array {
    const { w, free } = this, n = free.length, todo = (this.todo ??= new Int32Array(n));
    let top = 0, from = 0;
    for (let k = 0; k < n; k++) { out[k] = free[k] >= r ? 1 : 0; if (free[k] > free[from]) from = k; }
    if (out[from]) { out[from] = 0; todo[top++] = from; }
    while (top) {
      const c = todo[--top], i = c % w;
      if (i && out[c - 1]) { out[c - 1] = 0; todo[top++] = c - 1; }
      if (i < w - 1 && out[c + 1]) { out[c + 1] = 0; todo[top++] = c + 1; }
      if (c >= w && out[c - w]) { out[c - w] = 0; todo[top++] = c - w; }
      if (c + w < n && out[c + w]) { out[c + w] = 0; todo[top++] = c + w; }
    }
    return out;
  }
  /** Hộp vừa đặt có tách rời chỗ nào không. Các ô sát phần vừa mất còn thông nhau ngay quanh hộp thì chắc chắn không; khác thì mới loang cả sân. */
  private parts(r: number, old: Uint8Array, back: Float32Array, [i0, j0, i1, j1]: readonly number[]): boolean {
    const { w, free } = this, W = i1 - i0 + 1, H = j1 - j0 + 1, mark = (this.near ??= new Uint8Array(free.length)).fill(0, 0, W * H), todo = (this.todo ??= new Int32Array(free.length));
    let first = -1, left = 0, top = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = (j0 + j) * w + i0 + i;
      if (free[k] < r) continue;
      // sát một ô vừa mất
      if ((i && back[k - 1] >= r && free[k - 1] < r) || (i < W - 1 && back[k + 1] >= r && free[k + 1] < r) || (j && back[k - w] >= r && free[k - w] < r) || (j < H - 1 && back[k + w] >= r && free[k + w] < r)) { mark[j * W + i] = 2; left++; if (first < 0) first = j * W + i; } else mark[j * W + i] = 1;
    }
    if (!left) return false;
    todo[top++] = first; left--; mark[first] = 0;
    while (top && left) {
      const c = todo[--top], i = c % W;
      for (let d = 0; d < 4; d++) {
        const q = d === 0 ? (i ? c - 1 : -1) : d === 1 ? (i < W - 1 ? c + 1 : -1) : d === 2 ? c - W : c + W;
        if (q >= 0 && q < W * H && mark[q]) { if (mark[q] === 2) left--; mark[q] = 0; todo[top++] = q; }
      }
    }
    if (!left) return false;
    const now = this.cut(r, (this.tmp ??= new Uint8Array(this.free.length)));
    for (let k = 0; k < now.length; k++) if (now[k] && !old[k]) return true;
    return false;
  }
  /** Thêm hộp nếu nó không sinh khe kẹt, không cắt rời góc nào với cả thân nhỏ lẫn quái to (cổ chai ngắn); không được thì giữ nguyên và trả false. Xét thêm một lượt chặt hơn luật để bù bước dò. */
  add(b: Box): boolean {
    const mark = (l: number[]) => { const m = new Uint8Array(this.free.length); for (const k of l) m[k] = 1; return m; }, all = [0, 0, this.w - 1, this.h - 1];
    const was = (this.was ??= { loose: mark(this.narrow(all, LOOSE)), tight: mark(this.narrow(all, TIGHT)), lost: this.cut(SLIM), far: this.cut(WIDE) }), area = this.span(b, 2.6), back = (this.back ??= new Float32Array(this.free.length));
    const [i0, j0, i1, j1] = area, copy = (from: Float32Array, to: Float32Array) => { for (let j = j0; j <= j1; j++) for (let k = j * this.w + i0; k <= j * this.w + i1; k++) to[k] = from[k]; };
    copy(this.free, back);
    this.lay(b);
    if (!this.narrow(area, TIGHT, was.tight).length && !this.narrow(area, LOOSE, was.loose).length && !this.parts(SLIM, was.lost, back, area) && !this.parts(WIDE, was.far, back, area)) return true;
    copy(back, this.free);
    return false;
  }
  /** chỗ này còn cách mọi vật từ r trở lên */
  clear(x: number, z: number, r: number): boolean {
    const i = Math.round((x - this.x0) / this.step), j = Math.round((z - this.z0) / this.step);
    return i >= 0 && j >= 0 && i < this.w && j < this.h && this.free[j * this.w + i] >= r;
  }
}

const TALL: ReadonlySet<ClumpKind> = new Set(['boulder']);
export function clump(k: Kit, y: Yard, kind: ClumpKind, x: number, z: number, hx: number, hz: number, r: number): boolean {
  const box: Box = { x, z, hx, hz, r, ...(!TALL.has(kind) && { low: true }) };
  if (!y.add(box)) return false;
  k.solids.push(box); k.wild!.clumps.push({ kind, x, z, hx, hz, r });
  return true;
}
/** Dò quanh chỗ muốn đặt tới khi trống và không tạo khe kẹt; không có chỗ thì thôi. */
export function put(y: Yard, x: number, z: number, e: number, add: (x: number, z: number) => boolean): boolean {
  for (let d = 0; d <= 4; d += 0.5) for (let i = 0; i < (d ? 8 : 1); i++) {
    const a = (i / 8) * Math.PI * 2, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
    if (y.clear(px, pz, e + 0.05) && add(px, pz)) return true;
  }
  return false;
}
/** Rương dựa mép, xa cửa, ở chỗ nó không tạo khe kẹt với vật bên cạnh. */
export function coffer(k: Kit, r: Room, slots: Slot[], y: Yard): void {
  const far = (x: number, z: number) => Math.min(...r.doors.map((d) => Math.hypot(k.objs[d].x - x, k.objs[d].z - z)));
  const spot = slots.flatMap((s) => [-1.2, -0.6, 0, 0.6, 1.2].map((t) => ({ s, x: s.x + s.nz * t + s.nx * 0.8, z: s.z - s.nx * t + s.nz * 0.8, r: (Math.atan2(s.nx, s.nz) * 180) / Math.PI, o: k.rand() })));
  spot.sort((a, b) => a.o - b.o);
  for (const min of [5.5, 3]) for (const p of spot) {
    if (far(p.x, p.z) < min || !y.clear(p.x, p.z, 0.6) || !y.add({ x: p.x, z: p.z, hx: 0.85, hz: 0.65, r: p.r })) continue;
    p.s.used = true;
    k.obj('chest', p.x, p.z, p.r, r.id);
    return;
  }
}
/** Sân đánh trong rừng: bốn tảng đá che đạn, thùng nổ, dầu, thùng gỗ, hai đèn lồng, một rương ở mép. */
function glade(k: Kit, r: Room, slots: Slot[], y: Yard): void {
  const c = mid(r), hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, s = k.rand() < 0.5 ? 1 : -1;
  coffer(k, r, slots, y);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const kind = k.rand() < 0.7 ? 'boulder' : 'stump', e = kind === 'boulder' ? 0.9 : 0.6, turn = k.pick([0, 20, 45, 70]);
    put(y, c.x + x * hx * k.range(0.36, 0.48), c.z + z * hz * k.range(0.32, 0.45), e, (px, pz) => clump(k, y, kind, px, pz, e, e, turn));
  }
  const obj = (kind: 'barrel' | 'oil' | 'crate', x: number, z: number) => put(y, c.x + x, c.z + z, 0.5, (px, pz) => {
    const e = kind === 'crate' ? 0.45 : 0.5, turn = k.pick([0, 30, 60, 90]);
    if (!y.add({ x: px, z: pz, hx: e, hz: e, r: turn })) return false;
    k.obj(kind, px, pz, turn, r.id);
    return true;
  });
  obj('barrel', s * (hx - 3), -hz * 0.15); obj('barrel', s * (hx - 3), -hz * 0.15 + 1.3); obj('barrel', -s * hx * 0.42, hz * 0.38 + 2);
  obj('oil', -s * (hx - 3), hz * 0.2); obj('crate', -hx * 0.42 - 1.8, -hz * 0.38); obj('crate', hx * 0.42 + 1.8, hz * 0.38);
  for (const d of [-1, 1]) lantern(k, y, c.x + d * s * hx * 0.5, c.z + d * (hz - 2.6));
}
/** đèn lồng trên cọc: ánh ấm duy nhất của rừng, thay đuốc */
export function lantern(k: Kit, y: Yard, x: number, z: number): void {
  put(y, x, z, 0.3, (px, pz) => { k.prop('hall/lantern_standing', px, pz, 0, { s: 1.4 }); k.light(px, 1.6, pz, 0xffb060, 4, 9); return true; });
}
/** Mép lồi lõm: mỗi đoạn mép một bụi hay tảng đá nhô ra 0,5 đến 1,3 m, dính liền hàng cây. */
function fringe(k: Kit, r: Room, slots: Slot[], y: Yard): void {
  const tight = r.x1 - r.x0 < 12 || r.z1 - r.z0 < 12;
  for (const s of slots) {
    if (s.used || k.rand() > (tight ? 0.45 : 0.8)) continue;
    const t = k.range(-1.1, 1.1), out = k.range(0.5, tight ? 0.8 : 1.3), half = k.range(0.8, 1.5), kind: ClumpKind = k.rand() < 0.68 ? 'bush' : k.rand() < 0.6 ? 'rock' : 'log';
    // vật nằm vắt qua mép trong của hàng cây nên không có kẽ phía sau
    const x = s.x + s.nz * t + s.nx * (out / 2 - 0.1), z = s.z - s.nx * t + s.nz * (out / 2 - 0.1), yaw = (Math.atan2(s.nx, s.nz) * 180) / Math.PI;
    if (k.objs.some((o) => o.room === r.id && Math.hypot(o.x - x, o.z - z) < (o.kind === 'shrine' ? 3.6 : 2.2))) continue;
    clump(k, y, kind, x, z, half, out / 2 + 0.1, yaw);
  }
}
/** Lượt soát cuối trên lưới mịn gấp đôi: khe nào lọt qua bước dò 0,25 m thì bỏ bụi hay đá gần nó nhất. */
function sweep(k: Kit, r: Room, first: number): void {
  for (let left = 6; left; left--) {
    const at = Yard.of(k, r, STEP / 2).pinches(), list = k.wild!.clumps.slice(first);
    const gap = at.map((p) => ({ p, c: list.map((c) => ({ c, d: Math.hypot(c.x - p.x, c.z - p.z) })).sort((a, b) => a.d - b.d)[0] })).find((o) => o.c && o.c.d < 3);
    if (!gap) return;
    const c = gap.c.c;
    k.wild!.clumps.splice(k.wild!.clumps.indexOf(c), 1);
    k.solids.splice(k.solids.findIndex((b) => b.obj === undefined && b.x === c.x && b.z === c.z && b.hx === c.hx), 1);
  }
}
/** Bày một phòng của tầng rừng, thay cho `furnish` và `dress` của hầm. */
export function furnishWild(k: Kit, r: Room, slots: Slot[], own?: Plan['furnish']): void {
  if (r.deck) return;
  const c = mid(r), y = Yard.of(k, r), first = k.wild!.clumps.length;
  if (r.own) own?.(k, r, slots, y);
  if (r.kind === 'fight' && !r.own) { glade(k, r, slots, y); r.spots = spots(r); }
  for (const p of r.rocks ?? []) clump(k, y, 'boulder', p.x, p.z, 0.9, 0.9, 0);
  if (r.kind === 'boss') r.spots ??= [{ x: c.x, z: c.z - 4 }, ...spots(r).slice(8)];
  if (r.kind === 'secret' || r.gift) coffer(k, r, slots, y);
  if (r.kind === 'exit') { k.obj('stairs', c.x, c.z, 0, r.id); y.add(k.solids[k.solids.length - 1]); }
  if (r.kind === 'camp') { k.obj('camp', c.x, c.z - 0.5, 0, r.id); k.light(c.x, 1.4, c.z - 0.5, 0xff7a28, 7, 12); y.add(k.solids[k.solids.length - 1]); }
  // Dựng Lối: bờ và mỏm đất vốn đã hẹp, thêm bụi lồi ra là nghẽn lối; sân cầu: mép phẳng thì cầu dội mới đoán được
  if (r.puzzle?.kind === 'ford' || r.bare) return;
  fringe(k, r, slots, y);
  sweep(k, r, first);
}
