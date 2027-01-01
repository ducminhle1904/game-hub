// Mọi ngôi nhà trong một `BatchedMesh`, một lệnh vẽ. Mỗi nhà tự chọn bậc xa gần; hình xin từ Worker, tới nơi thì chép vào một ngăn đã dành sẵn trên GPU.
// Đèn: bảng `uWin` một byte một ô cửa, bật theo phòng. Mọc, thấp xuống, mở mái: một số trong bảng `uNha`, không dựng lại hình.
import * as THREE from 'three';
import type { House } from '../build/house.ts';
import type { Packed } from '../build/mesh.ts';
import { NHA, U, WIN, nhaDepth, nhaPaint } from './paint.ts';

interface Slot { geo: number; inst: number; v: number; i: number; /** chỗ bắt đầu trong hai bộ đệm */ v0: number; i0: number }
interface Part { slot: Slot; tris: number; bytes: number }
const EMPTY: Part = { slot: { geo: -1, inst: -1, v: 0, i: 0, v0: 0, i0: 0 }, tris: 0, bytes: 0 };
type Before = THREE.BatchedMesh['onBeforeRender']; type Shadow = THREE.BatchedMesh['onBeforeShadow'];

/** Dải trống của một bộ đệm. Trả chỗ thì ghép với dải trống liền kề, nên kho không vụn dần */
export class Dai {
  private free: [number, number][]; constructor(n: number) { this.free = [[0, n]]; }
  /** xin `n` chỗ liền nhau; `last` là tìm từ cuối kho. Hết thì -1 */
  take(n: number, last: boolean): number { const f = this.free; for (let q = 0; q < f.length; q++) { const k = last ? f.length - 1 - q : q, r = f[k]; if (r[1] < n) continue; const at = last ? r[0] + r[1] - n : r[0]; if (!last) r[0] += n; r[1] -= n; if (!r[1]) f.splice(k, 1); return at; } return -1; }
  give(at: number, n: number): void { const f = this.free; let k = 0; while (k < f.length && f[k][0] < at) k++; f.splice(k, 0, [at, n]); if (k + 1 < f.length && at + n === f[k + 1][0]) { f[k][1] += f[k + 1][1]; f.splice(k + 1, 1); } if (k && f[k - 1][0] + f[k - 1][1] === at) { f[k - 1][1] += f[k][1]; f.splice(k, 1); } }
  get left(): number { return this.free.reduce((s, r) => s + r[1], 0); }
}
/** Kho hình: xin chỗ, trả chỗ. Lượt bóng vẽ danh sách riêng */
export class Kho extends THREE.BatchedMesh {
  show: Part[] = []; cast: Part[] = []; stats = { /** byte đang dùng */ used: 0, /** lần phải đuổi hình cũ */ evict: 0, /** hình không còn chỗ nào chứa */ fails: 0, /** tam giác gửi đi trong khung này, đã cắt theo khung nhìn, gồm cả lượt bóng */ drawn: 0 };
  private all = new Set<Slot>(); private seen: Uint8Array; private now: Uint8Array; private V: Dai; private I: Dai;
  constructor(maxV: number, maxI: number, maxSlots: number, m: THREE.Material) { super(maxSlots, maxV, maxI, m); this.V = new Dai(maxV); this.I = new Dai(maxI); this.seen = new Uint8Array(maxSlots); this.now = new Uint8Array(maxSlots); this.sortObjects = this.frustumCulled = false; this.perObjectFrustumCulled = true; this.visible = false; } // kho rỗng chưa có kênh màu: vẽ sớm là shader dịch nhầm biến thể
  /** `last`: hình bậc gần, hay ra vào, xếp từ cuối kho để không xen giữa các hình ở lâu */
  put(p: Packed, at: THREE.Matrix4, last = false): Part | null {
    const v = p.pos.length / 3, i = p.idx.length; if (!i) return EMPTY; const v0 = this.V.take(v, last); if (v0 < 0) return null; const i0 = this.I.take(i, last); if (i0 < 0) { this.V.give(v0, v); return null; }
    this.visible = true; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setAttribute('_tag', new THREE.BufferAttribute(p.tag, 4)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.ball[0], p.ball[1], p.ball[2]), p.ball[3]);
    const b = this as unknown as { _nextVertexStart: number; _nextIndexStart: number }; b._nextVertexStart = v0; b._nextIndexStart = i0; // three chỉ biết xếp nối đuôi: chỉ chỗ cho nó trước mỗi lần thêm
    const geo = this.addGeometry(g, v, i), inst = this.addInstance(geo), slot: Slot = { geo, inst, v, i, v0, i0 }; this.setVisibleAt(inst, false); this.seen[inst] = 0; this.all.add(slot); this.setMatrixAt(inst, at); const bytes = v * 28 + i * 4; this.stats.used += bytes; return { slot, tris: i / 3, bytes };
  }
  private tally(): void { const b = this as unknown as { _multiDrawCount: number; _multiDrawCounts: Int32Array }; let n = 0; for (let i = 0; i < b._multiDrawCount; i++) n += b._multiDrawCounts[i]; this.stats.drawn += n / 3; }
  drop(p: Part): void { const s = p.slot; if (s.geo < 0 || !this.all.delete(s)) return; this.deleteGeometry(s.geo); this.V.give(s.v0, s.v); this.I.give(s.i0, s.i); this.stats.used -= p.bytes; }
  private pick(list: readonly Part[]): number { const { now, seen } = this; let t = 0; now.fill(0); for (const p of list) if (p.slot.inst >= 0) { now[p.slot.inst] = 1; t += p.tris; } for (const s of this.all) if (now[s.inst] !== seen[s.inst]) { seen[s.inst] = now[s.inst]; this.setVisibleAt(s.inst, now[s.inst] === 1); } return t; }
  override onBeforeRender: Before = (...a) => { if (a[1]) U.uEye.value.setFromMatrixPosition(a[2].matrixWorld); this.pick(this.show); THREE.BatchedMesh.prototype.onBeforeRender.apply(this, a); this.tally(); };
  override onBeforeShadow: Shadow = (...a) => { U.uEye.value.setFromMatrixPosition(a[2].matrixWorld); this.pick(this.cast); THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, a); this.tally(); };
}
export interface Dat { id: number; x: number; y: number; z: number; yaw: number; w: number; d: number; /** kéo dài theo chiều sâu: chỉ cầu treo dùng */ long?: number }
interface Nha extends Dat { r: number; top: number; m: THREE.Matrix4; ver: number; on: (Part | null)[]; next: { ver: number; on: (Part | null)[] } | null; asked: number[]; seen: number[]; lv: number; per: number; floors: number; code: number; cells: Int16Array | null; /** gốc và số ô đã xin trong bảng đèn */ win: number; span: number; val: Uint8Array | null; k: number; grow: number; from: number; open: number; gone: boolean }
export interface NhaOptions { /** nghìn đỉnh, nghìn chỉ số */ verts: number; index: number; /** byte tải lên GPU mỗi khung */ budget: number; /** xin Worker dựng một nhà ở một bậc */ ask(id: number, lv: number, ver: number): void; share?: Record<string, { value: unknown }> }
const V = new THREE.Vector3(), V4 = new THREE.Matrix4();
/** theo mức đồ hoạ lúc mở trang: cỡ kho trên GPU (52, 37,2, 23,2 MB; cộng lưới của tầng đang mở mái, tối đa 3,8, 2,5, 1,5 MB, vẫn trong trần 60, 40, 25) và hệ số kéo xa quãng đổi bậc, truyền vào `update` */ export const SIZE = { high: { verts: 1500, index: 2600, far: 1.7 }, medium: { verts: 1065, index: 1850, far: 1.4 }, low: { verts: 655, index: 1225, far: 0.75 } } as const;
/** quãng đổi bậc, mét */ export const EDGE = [42, 115, 300];
export function createNha(o: NhaOptions) {
  const kho = new Kho(o.verts * 1000, o.index * 1000, NHA * NHA, nhaPaint(o.share)); kho.name = 'nhà'; kho.castShadow = kho.receiveShadow = true; kho.customDepthMaterial = nhaDepth();
  const nha = new Float32Array(NHA * NHA * 4), tNha = new THREE.DataTexture(nha, NHA, NHA, THREE.RGBAFormat, THREE.FloatType), win = new Uint8Array(WIN * WIN), tWin = new THREE.DataTexture(win, WIN, WIN, THREE.RedFormat, THREE.UnsignedByteType); tWin.unpackAlignment = 1; tNha.needsUpdate = tWin.needsUpdate = true; U.uNha.value = tNha; U.uWin.value = tWin;
  const list = new Map<number, Nha>(), inbox: { id: number; lv: number; ver: number; h: House }[] = [], stats = { level: [0, 0, 0, 0], waiting: 0, upload: 0, tris: 0, shadow: 0, worst: 0 }; let frame = 0, end = 1, dirtyN = false, dirtyW = 0, flying = 0, /** kho đầy: tới khung này mới nạp trước tiếp */ full = 0; const holes: [number, number][] = [];
  const cut = (h: Nha) => (h.open >= 0 ? -h.open : h.k >= 1 ? 9000 : Math.max(0.05, h.k * h.top)), meta = (h: Nha, p: Part | null) => { if (!p || p.slot.inst < 0 || !h.cells) return; const q = p.slot.inst * 4; nha[q] = h.win; nha[q + 1] = h.per + (h.open >= 0 ? 1024 * Math.min(127, Math.round(h.w)) + 131072 * Math.min(127, Math.round(h.d)) : 0); nha[q + 2] = Math.round(rise(h) * 100) + 1024 * Math.round(base(h) * 100); nha[q + 3] = cut(h); dirtyN = true; }, rise = (h: Nha) => ex.get(h.id)![0], base = (h: Nha) => ex.get(h.id)![1], ex = new Map<number, [number, number]>(), all = (h: Nha) => { for (const p of h.on) meta(h, p); };
  const room = (n: number) => { const i = holes.findIndex((q) => q[1] >= n && q[1] < n * 1.5); if (i >= 0) return holes.splice(i, 1)[0]; if (end + n > win.length) throw new Error('bảng đèn đầy'); const at = end; end += n; return [at, n] as [number, number]; };
  /** ghi đèn của một nhà vào bảng: trung bình nhà, trung bình từng tầng, rồi từng ô */
  const lights = (h: Nha) => { const v = h.val!, c = h.cells!, P = h.per; let S = 0, N = 0; for (let f = 0; f <= h.floors; f++) { let s = 0, n = 0; const q = h.win + 1 + f * (P + 1); for (let i = 0; i < P; i++) { const j = f * P + i; win[q + 1 + i] = v[j]; if (c[j] !== -1) { s += v[j]; n++; } } win[q] = n ? s / n : 0; if (f < h.floors) { S += s; N += n; } } win[h.win] = N ? S / N : 0; dirtyW = 2; };
  const drop = (l: (Part | null)[]) => { for (const p of l) if (p) kho.drop(p); };
  /** chép vào GPU. Hết chỗ thì đuổi dần hình bậc gần lâu không dùng nhất; `soft` là nạp trước nên không được đuổi ai, nếu không hai bên đuổi nhau mãi */
  const load = (h: Nha, p: Packed, lv: number, soft: boolean): Part | null => { let q = kho.put(p, h.m, lv === 0); if (!q && !soft) { const old: { n: Nha; l: number; t: number }[] = []; for (const n of list.values()) for (const l of [0, 1, 2]) if (n.on[l]?.bytes && n.seen[l] < frame - 2) old.push({ n, l, t: n.seen[l] - (l ? 0 : 1e6) }); old.sort((a, b) => a.t - b.t); for (const e of old) { kho.drop(e.n.on[e.l]!); e.n.on[e.l] = null; e.n.asked[e.l] = -1; kho.stats.evict++; if ((q = kho.put(p, h.m, lv === 0))) break; } if (!q) kho.stats.fails++; } if (q) stats.upload += q.bytes; else full = frame + 90; return q; };
  const want = (h: Nha, lv: number) => { if (h.asked[lv] === h.ver || flying > 11) return; h.asked[lv] = h.ver; flying++; o.ask(h.id, lv, h.ver); };
  const extra: { on: Part[]; x: number; y: number; z: number }[] = [];
  return {
    kho, list, stats,
    /** món động chung một lệnh vẽ với nhà: bánh xe quay, cánh cối xay, buồng thang, thuyền. `lods` gần trước. Trả hàm đặt ma trận */
    them(lods: readonly Packed[]): (m: THREE.Matrix4) => void { const e = { on: lods.map((p) => kho.put(p, V4)!), x: 0, y: 0, z: 0 }; extra.push(e); for (const p of e.on) { const q = p.slot.inst * 4; nha[q] = -1; nha[q + 1] = 1; nha[q + 2] = 310; nha[q + 3] = 9000; } dirtyN = true; return (m) => { e.x = m.elements[12]; e.y = m.elements[13]; e.z = m.elements[14]; for (const p of e.on) if (p.slot.inst >= 0) kho.setMatrixAt(p.slot.inst, m); }; }, get left() { return flying + inbox.length; },
    /** thêm nhà, hay báo nhà đã đổi hình: hình cũ còn vẽ tới khi hình mới tới đủ. `code`: mã dáng và màu */
    set(d: Dat, code: number): void { let h = list.get(d.id); const m = new THREE.Matrix4().makeRotationY(d.yaw).scale(V.set(1, 1, d.long ?? 1)).setPosition(d.x, d.y, d.z); if (h) { Object.assign(h, d, { m }); h.ver++; if (h.next) drop(h.next.on); h.next = { ver: h.ver, on: [null, null, null, null] }; return; } h = { ...d, r: Math.hypot(d.w, d.d) / 2, top: 6, m, ver: 0, on: [null, null, null, null], next: null, asked: [-1, -1, -1, -1], seen: [0, 0, 0, 0], lv: 3, per: 1, floors: 1, code, cells: null, win: -1, span: 0, val: null, k: 1, grow: 1, from: 1, open: -1, gone: false }; list.set(d.id, h); },
    /** Worker trả hình */ hear(id: number, lv: number, ver: number, h: House): void { flying--; inbox.push({ id, lv, ver, h }); },
    /** gỡ một nhà */ bo(id: number): void { const h = list.get(id); if (!h) return; drop(h.on); if (h.next) drop(h.next.on); if (h.span) holes.push([h.win, h.span]); list.delete(id); },
    /** độ cao đang hiện, 0..1: mọc lên, thấp xuống, tránh máy quay */ dat(id: number, k: number): void { const h = list.get(id); if (h && h.k !== k) { h.k = k; all(h); } },
    /** mở mái ở độ cao `y` mét; âm là đóng lại */ mo(id: number, y: number): void { const h = list.get(id); if (h && h.open !== y) { h.open = y; all(h); } },
    /** bật đèn một phòng, `muc` 0..1. `phong`: chỉ số trong `building.rooms`; -2 - c: công ty thứ c ở tầng thuê, `muc` là phần bàn còn người */
    den(id: number, phong: number, muc: number): void { const h = list.get(id); if (!h?.cells) return; const c = h.cells, v = h.val!; for (let i = 0; i < c.length; i++) if (c[i] === phong) { const r = ((i * 2654435761 + id * 40503) >>> 0) / 4294967296; v[i] = phong < -1 ? (((Math.floor(i / 3) * 1597334677 + id * 7919) >>> 0) / 4294967296 < muc ? 170 + r * 85 : 0) : muc * (190 + r * 65); } lights(h); },
    /** bật cả nhà một lượt: `f` trả 0..1 cho từng phòng */ denNha(id: number, f: (phong: number) => number): void { const h = list.get(id); if (!h?.cells) return; const c = h.cells, v = h.val!, memo = new Map<number, number>(); for (let i = 0; i < c.length; i++) { if (c[i] === -1) continue; let m = memo.get(c[i]); if (m === undefined) memo.set(c[i], (m = f(c[i]))); const r = ((i * 2654435761 + id * 40503) >>> 0) / 4294967296; v[i] = c[i] < -1 ? (((Math.floor(i / 3) * 1597334677 + id * 7919) >>> 0) / 4294967296 < m ? 170 + r * 85 : 0) : m * (190 + r * 65); } lights(h); },
    onReady: null as null | ((id: number) => void),
    update(eye: THREE.Vector3, k: number, dt: number): void {
      frame++; kho.stats.drawn = 0; let left = o.budget; const t0 = performance.now(); while (inbox.length && left > 0) {
        const { id, lv, ver, h: g } = inbox.shift()!, h = list.get(id); if (!h || ver !== h.ver) continue; const to = h.next?.ver === ver ? h.next.on : h.on, p = load(h, g.mesh, lv, !h.next && lv < h.lv); if (!p) { h.asked[lv] = -1; continue; } left -= p.bytes; if (to[lv]) kho.drop(to[lv]!); to[lv] = p; p.slot.inst >= 0 && kho.setMatrixAt(p.slot.inst, h.m);
        const fresh = !h.cells || h.cells.length !== g.cells.length || h.next?.ver === ver; if (h.next?.ver === ver) { const was = h.top; drop(h.on); h.on = h.next.on; h.next = null; if (Math.abs(was - g.top) > 0.4 && h.k >= 1) { h.from = Math.min(1, was / g.top); h.grow = 0; } } h.top = g.top; ex.set(id, [g.rise, g.base]);
        if (fresh) { const n = 1 + (g.floors + 1) * (g.per + 1); if (n > h.span) { if (h.span) holes.push([h.win, h.span]); [h.win, h.span] = room(n); } h.cells = g.cells; h.per = g.per; h.floors = g.floors; h.val = new Uint8Array(g.cells.length); lights(h); this.onReady?.(id); } all(h);
      }
      const show = kho.show, cast = kho.cast; show.length = cast.length = 0; stats.level.fill(0); stats.tris = stats.shadow = 0; let waiting = 0; const need: { h: Nha; l: number; d: number }[] = [];
      for (const h of list.values()) {
        const dy = Math.max(0, eye.y - h.top), d = Math.max(0, Math.hypot(h.x - eye.x, h.z - eye.z) - h.r * 0.8), e = Math.hypot(d, dy); let l = 0; while (l < 3 && e > EDGE[l] * k * (h.lv > l ? 0.93 : 1)) l++; h.lv = l; stats.level[l]++; if (h.next) { need.push({ h, l, d: e - 500 }); waiting++; } else if (!h.on[l]) { need.push({ h, l, d: e }); waiting++; } else if (l && frame > full && e < EDGE[l - 1] * k * 1.2 && !h.on[l - 1]) need.push({ h, l: l - 1, d: e + 1000 });
        if (h.grow < 1) { h.grow = Math.min(1, h.grow + dt / 0.6); const s = 1 - (1 - h.grow) ** 3; h.k = h.grow >= 1 ? 1 : h.from + (1 - h.from) * s; all(h); }
        let s = l; if (!h.on[s]) { s = -1; for (let q = 1; q < 4 && s < 0; q++) { if (l - q >= 0 && h.on[l - q]) s = l - q; else if (l + q < 4 && h.on[l + q]) s = l + q; } if (s < 0) continue; } h.seen[s] = frame; const p = h.on[s]!; show.push(p); stats.tris += p.tris; const c = (s < 2 && h.on[1]) || h.on[3] || h.on[2] || p; if (c === h.on[1]) h.seen[1] = frame; cast.push(c); stats.shadow += c.tris; if (s < 1 && !h.on[1]) need.push({ h, l: 1, d: e + 200 }); else if (!h.on[3]) need.push({ h, l: 3, d: e + 600 });
      }
      for (const e of extra) { const d = Math.hypot(e.x - eye.x, e.y - eye.y, e.z - eye.z); let l = 0; while (l < e.on.length - 1 && d > EDGE[l] * k) l++; const p = e.on[l]; show.push(p); cast.push(e.on[e.on.length - 1]); stats.tris += p.tris; stats.shadow += e.on[e.on.length - 1].tris; }
      need.sort((a, b) => a.d - b.d); for (const q of need) { if (flying > 11) break; want(q.h, q.l); } stats.waiting = waiting; if (dirtyN) { tNha.needsUpdate = true; dirtyN = false; } if (dirtyW && --dirtyW === 0) tWin.needsUpdate = true; stats.worst = Math.max(stats.worst, performance.now() - t0);
    },
  };
}
export type NhaView = ReturnType<typeof createNha>;
