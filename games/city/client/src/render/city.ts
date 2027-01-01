// Thành phố trên màn hình: chọn bậc cho từng mảnh, xin hình lên GPU theo hạn mức mỗi khung, thay mảnh mới khi nhà hay đường đổi mà không nháy.
// Luật thay: mảnh mới tải xong đủ các phần đang cần rồi mới lật một lượt; mảnh cũ vẫn vẽ tới lúc đó. Nhà đổi chiều cao thì mọc lên hay thấp xuống trong 0,5 giây.
import * as THREE from 'three';
import type { Chunk } from '../build/chunk.ts';
import type { Packed } from '../build/kit.ts';
import type { Ask, Patch, Tell } from '../build/worker.ts';
import type { Building, CityMap } from '../map/types.ts';
import { LAND, lookOf } from '../build/ground.ts';
import { HALOS, U } from './gfx.ts';
import { buildLawn } from './lawn.ts';
import { waterMaterial } from './water.ts';
import { buildFoot } from './chan.ts';
import { buildThings } from './do.ts';
import { buildQuanh, season } from './quanh.ts';
import { riseOf } from '../build/room.ts';
import type { House } from '../nha/build/house.ts';
import type { CityMap as Cang } from '../cang/types.ts';
import { BRIDGE_LEN, type Marks } from '../nha/build/landmarks.ts';
import { PLATES, SHOPS, VACANT, signTexture, type Look, type Plate, type Shop } from '../nha/build/signs.ts';
import { createMay } from '../nha/render/may.ts';
import { SIZE, createNha, type Dat, type NhaView } from '../nha/render/nha.ts';
import { U as N } from '../nha/render/paint.ts';
import { ROW, townDepth, townPaint } from './paint.ts';
import { Store, type Part } from './store.ts';

export const CURB = 0.14, STOREY = [3.1, 2.8, 3.2];
export const kindOf = (b: { phase: number }) => (b.phase === 0 ? 1 : b.phase === 4 ? 2 : 0);
const GROUND = 0, FAR = 4, SHADE = 5;
interface Cell { id: number; x: number; z: number; r: number; src: Packed[]; on: (Part | null)[]; level: number; seen: number[]; next: { c: Chunk; on: (Part | null)[]; n: number } | null; lamps: [number, number][]; trees: Chunk['trees'] }
/** chỗ đứng của một nhà trong thế giới, đủ để cắt tia và tìm chỗ bấm */
export interface Spot3 { x: number; z: number; yaw: number; w: number; d: number; h: number; gone: boolean }
const BRIDGE = 1e6;
/** nơi đang mở trong một nhà; `bien` trống là không có ai thuê */ export interface Named { b: number; loai: string; bien: string; shop: string }
export interface CityOptions { /** đỉnh và chỉ số chứa được, đơn vị nghìn */ verts: number; index: number; /** byte tải lên mỗi khung */ budget: number; /** đường ướt soi cảnh */ wet?: boolean; /** phần quãng nhìn của cây, đồ phố */ things?: number; /** công trình biểu tượng của `skyline`; chỉ bản đồ cảng */ marks?: Promise<Marks>; /** mức đồ hoạ lúc mở trang, quyết cỡ kho nhà */ size?: keyof typeof SIZE }

export function buildCity(o: CityOptions) {
  const group = new THREE.Group(), store = new Store(o.verts * 1000, o.index * 1000, 1024, townPaint('town', THREE.FrontSide, o.wet)); store.name = 'thành phố'; store.castShadow = store.receiveShadow = true; store.customDepthMaterial = townDepth(); group.add(store);
  const bits = new Uint32Array(ROW * ROW * 2), tex = new THREE.DataTexture(bits, ROW, ROW, THREE.RGIntegerFormat, THREE.UnsignedIntType); tex.internalFormat = 'RG32UI'; tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.unpackAlignment = 4; for (let i = 0; i < ROW * ROW; i++) bits[i * 2 + 1] = 128 << 16; tex.needsUpdate = true; U.uHouse.value = tex;
  const lamp = new THREE.DataTexture(new Uint8Array(1024 * 1024), 1024, 1024, THREE.RedFormat, THREE.UnsignedByteType); lamp.minFilter = THREE.LinearMipmapLinearFilter; lamp.magFilter = THREE.LinearFilter; lamp.generateMipmaps = true; lamp.unpackAlignment = 1; lamp.needsUpdate = true; U.uLampMap.value = lamp;
  const worker = new Worker(new URL('../build/worker.ts', import.meta.url), { type: 'module' }), send = (q: Ask) => { worker.postMessage(q); };
  let map: CityMap | null = null, back: Part | null = null, frame = 0, seq = 0, bitsDirty = false, idle = 0; const cells: Cell[] = [], spots: Spot3[] = [], heard: ((m: Tell) => void)[] = [], tall = new Float32Array(ROW * ROW), tween = new Map<number, { from: number; t: number }>(), low = new Map<number, number>(), want = new Set<number>(), gone = new Map<number, number>(), away = new Set<number>(), scale = new Float32Array(ROW * ROW).fill(1);
  const stats = { /** kho đầy: bậc mịn hơn không vào được, đang vẽ bậc thô thay */ full: 0, level: [0, 0, 0, 0], upload: 0, flips: 0, waiting: 0, build: 0, builds: 0, worst: 0, asked: new Map<number, number>(), delay: [] as number[], log: 0, step: 0, stats: null as unknown };
  const inbox: Tell[] = []; const foot = buildFoot(CURB); group.add(foot.mesh); const things = buildThings(o.things ?? 1); let /** mọi ngôi nhà của bản đồ cảng */ homes: NhaView | null = null, marks: Marks | null = null, may: ReturnType<typeof createMay> | null = null, codes: number[] = [], clock = 0, hour = 12, slot = -1, relight: number[] = [], lawn: ReturnType<typeof buildLawn> | null = null, grass = 1, lampAt = 0;
  /** cao bao nhiêu mét theo đúng hình đang dựng: khung và tường đang bọc đã cao đủ, móng thì sát đất, gạch vụn chừng 2 m */
  const height = (b: Building) => { const fh = riseOf(b), w = b.work; if (b.h && b.rise && !w) return b.h; if (!w || w.op === 'convert') return b.floors * fh; if (w.op === 'raze') return w.stage === 2 ? 2 : Math.min(b.floors, w.floors) * fh; return w.stage ? b.floors * fh : w.floors * fh || 1; };
  const place = (b: Building) => { spots[b.id] = { x: b.at[0] - (Math.sin(b.yaw) * b.d) / 2, z: -b.at[1] - (Math.cos(b.yaw) * b.d) / 2, yaw: b.yaw, w: b.w, d: b.d, h: Math.max(3, height(b)) + 1, gone: b.gone }; };
  const flag = (h: number) => { const k = Math.max(0, Math.min(255, Math.round(scale[h] * 128))), q = h * 2 + 1, v = ((bits[q] & 0xff00ffff) | (k << 16)) >>> 0; if (v !== bits[q]) { bits[q] = v; bitsDirty = true; } };
  worker.onmessage = ({ data: m }: MessageEvent<Tell>) => { inbox.push(m); };
  worker.onerror = (e) => { throw new Error(`Worker dựng hình hỏng: ${e.message}`); };

  const drop = (l: (Part | null)[]) => { for (const p of l) if (p) store.drop(p); };
  /** xin chỗ; hết chỗ thì bỏ bớt bậc gần lâu không dùng */
  const load = (p: Packed): Part | null => {
    let part = store.put(p); if (!part) { const old = cells.flatMap((c) => [1, 2, 3].map((l) => ({ c, l, t: c.seen[l] }))).filter((q) => q.c.on[q.l] && q.t < frame - 2).sort((a, b) => a.t - b.t); for (const q of old) { store.drop(q.c.on[q.l]!); q.c.on[q.l] = null; part = store.put(p); if (part) break; } } if (part) stats.upload += p.pos.length / 3 * 28 + p.idx.length * 4; return part;
  };
  // ── nhà của bản đồ cảng: mỗi nhà một ngăn, hình xin từ Worker, đèn theo phòng ──
  const shut = ['hall', 'counter', 'floor', 'dining', 'ward', 'garage'], late = ['hospital', 'police', 'fire', 'inn'], on = new Map<number, Set<number>>();
  /** nhà ở: phòng có người thức thì sáng. Tiệm: sáng tới 22 giờ. Tầng thuê không có người của mô phỏng, nên sáng theo giờ, thưa dần về khuya */
  const shine = (id: number) => { const b = map!.buildings[id]; if (!b) return; const h = hour, eve = h > 17 || h < 6.5, open = h > 6 && h < 22, home = b.kind === 'home' || b.kind === 'flats' || b.kind === 'farm', k0 = ((b.seed % 911) / 911) * 0.3, desk = h < 6 ? 0.06 + k0 * 0.2 : h < 19 ? 0.62 + k0 : h < 23 ? 0.62 + k0 - (h - 19) * 0.1 : 0.12 + k0 * 0.3; homes!.denNha(id, (p) => { if (p < -1) return desk; const lit = on.get(id)?.has(p), k = map!.rooms[b.rooms[p]]?.kind ?? ''; if (shutB.has(id)) return lit ? 0.95 : 0; if (home) return lit && eve ? 1 : k === 'hall' && eve ? 0.45 : 0; return lit || (shut.includes(k) && (open || late.includes(b.kind))) ? 0.95 : 0; }); };
  // ── biển hiệu: mỗi nhà một ô chữ, tên lấy từ mô phỏng ──
  let board: ReturnType<typeof signTexture> | null = null; const names = new Map<number, string>(), slots = new Map<number, number>(), shutB = new Set<number>(), STYLE: Record<string, Plate[]> = { tavern: ['pub1', 'pub2', 'pub3'], eatery: ['inn1', 'inn2', 'pub1'], inn: ['inn1', 'inn2'], workshop: ['work1', 'work2', 'work3'], factory: ['mill', 'mill2'], office: ['bank', 'mill2', 'station'], school: ['school'], hospital: ['hospital'], police: ['police'], fire: ['fire'], hall: ['hall'], depot: ['depot'], market: ['market'], station: ['station'], worship: ['worship'] };
  function signs(list: readonly Named[]): void {
    const ask: [number, number, string][] = []; board!.name(VACANT, '', 'Cho thuê', [0xe9e4d6, 0x6d655a, false]);
    for (const n of list) {
      const b = map!.buildings[n.b], key = `${n.loai}|${n.bien}`; if (!b || names.get(n.b) === key) continue; names.set(n.b, key); if (n.bien) { shutB.delete(n.b); let s = slots.get(n.b); if (s === undefined && slots.size < VACANT) slots.set(n.b, (s = slots.size)); if (s === undefined) continue;
        const shop = ['shop', 'eatery'].includes(b.kind) && b.phase ? SHOPS[n.shop as Shop] : null, l = STYLE[b.kind] ?? ['work1'], p = PLATES[l[n.b % l.length]]; board!.name(s, n.loai, n.bien, shop ? [shop.board, shop.ink, shop.serif] : ([p[1], p[2], !b.phase || !!p[3]] as Look)); ask.push([n.b, s, n.shop]); }
      else { shutB.add(n.b); ask.push([n.b, -1, '']); }
      if (homes!.list.has(n.b)) homes!.set(spot(b), codes[n.b]);
    }
    if (ask.length) send({ t: 'signs', list: ask });
  }
  const spot = (b: Building): Dat => { const s = spots[b.id]; return { id: b.id, x: s.x, y: CURB, z: s.z, yaw: b.yaw, w: b.w, d: b.d, long: 1 }; };
  /** cầu treo là đường chứ không phải nhà nên không có trong `buildings`: lấy số hiệu riêng */ const bridge = () => { const k = (map as unknown as Cang).marks.find((q) => q.sub === 'bridge' && q.built), e = k && map!.edges[k.edge]; if (!e || !e.open || homes!.list.has(BRIDGE)) return; const a = e.path[0], z = e.path[e.path.length - 1]; homes!.set({ id: BRIDGE, x: (a[0] + z[0]) / 2, y: 0, z: -(a[1] + z[1]) / 2, yaw: Math.atan2(z[0] - a[0], -(z[1] - a[1])), w: 26, d: e.len, long: e.len / BRIDGE_LEN }, 0); };
  const raise = () => { if (!homes || !marks) return; for (const b of map!.buildings) if (!b.gone) homes.set(spot(b), codes[b.id]); bridge(); may = createMay(homes, marks, new Map(map!.buildings.filter((b) => !b.gone && marks!.has(b.sub!)).map((b) => [b.sub!, spot(b)]))); };
  const settle = () => { if (!o.marks) return; board = signTexture(o.size === 'low' ? 0.5 : 1); N.uSigns.value = board.map; homes = createNha({ ...SIZE[o.size ?? 'high'], get budget() { return o.budget; }, share: U, ask(id, lv, ver) { const g = marks!.get(id === BRIDGE ? 'bridge' : map!.buildings[id].sub!); if (g) { const h: House = { mesh: g[Math.min(lv, g.length - 1)], cells: new Int16Array(2).fill(-1), per: 1, floors: 1, rise: 4, base: 0, top: g[0].ball[1] * 2 }; queueMicrotask(() => { homes!.hear(id, lv, ver, h); }); } else send({ t: 'want', id, lv, ver }); } }); homes.onReady = shine; group.add(homes.kho); void o.marks.then((k) => { marks = k; raise(); }); };
  function hear(m: Tell): void {
    if (m.t === 'map') { map = m.map; stats.log = m.log; back = store.put(m.back); if (m.shapes) { things.kit(m.shapes); things.set(-1, m.far ?? []); group.add(things.mesh); } if (m.quanh) group.add(buildQuanh(m.quanh)); setWater(m.water); lawn = buildLawn(m.shapes ? new THREE.Color(0x8a9d69) : new THREE.Color(...LAND[lookOf(map)].yard)); lawn.amount(grass); group.add(lawn.mesh); for (const b of map.blocks) cells[b.id] = { id: b.id, x: 0, z: 0, r: 40, src: [], on: [null, null, null, null, null, null], level: 3, seen: [0, 0, 0, 0, 0, 0], next: null, lamps: [], trees: [] }; for (const b of map.buildings) place(b); if (m.codes) { codes = m.codes; settle(); } }
    else if (m.t === 'nha') homes!.hear(m.id, m.lv, m.ver, m.h);
    else if (m.t === 'chunk') { const c = cells[m.c.id]; if (c.next) drop(c.next.on); c.next = { c: m.c, on: [null, null, null, null, null, null], n: m.n }; stats.build += m.ms; stats.builds++; }
    else if (m.t === 'patch') { const M = map as unknown as Record<string, unknown[]>, p: Patch = m.patch; for (const k in p) for (const [i, v] of p[k]) M[k][i] = v; map!.phase = m.phase as CityMap['phase']; for (const [, b] of (p.buildings ?? []) as [number, Building][]) { place(b); if (m.codes) codes = m.codes; if (homes && marks) { if (b.gone) homes.bo(b.id); else homes.set(spot(b), codes[b.id]); } } if (homes && marks) bridge(); stats.step = m.step; }
    else if (m.t === 'lamps') { (lamp.image as { data: Uint8Array<ArrayBuffer> }).data = m.data; lamp.needsUpdate = true; U.uLampK.value = 1 / m.span; } else if (m.t === 'lawn') lawn?.mask(m.data, m.grown); else if (m.t === 'idle') { idle = m.n; stats.stats = m.stats; } for (const f of heard) f(m);
  }
  /** sông: vật liệu nước của skill game-engine, trôi dọc theo dòng, soi nhà hai bờ ở mức có gương */
  function setWater(p: Packed): void { if (!p.idx.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); if (things.on) { const sea = new THREE.Mesh(g, waterMaterial({ color: 0x3a626b, ripple: 0.035, flow: [0.25, 0.1], far: 40, sea: true })); sea.name = 'biển, sông'; sea.receiveShadow = true; sea.frustumCulled = false; group.add(sea); return; } const w = map!.water[0], n = w.length, a = w[Math.floor(n * 0.1)], b = w[Math.floor(n * 0.4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, c = new THREE.Color(...LAND[lookOf(map!)].water); const river = new THREE.Mesh(g, waterMaterial({ color: c.getHex(), ripple: 0.035, flow: [((b[0] - a[0]) / l) * 0.5, (-(b[1] - a[1]) / l) * 0.5], far: 40 })); river.name = 'sông'; river.receiveShadow = true; river.frustumCulled = false; group.add(river); }
  function flip(c: Cell): void {
    const q = c.next!; drop(c.on); c.on = q.on; c.src = q.c.parts; [c.x, c.z, c.r] = q.c.at; c.lamps = q.c.lamps; c.trees = q.c.trees; if (things.on) c.trees = things.set(c.id, q.c.things); c.next = null; stats.flips++; const t = stats.asked.get(q.n); if (t !== undefined && q.n) { stats.delay.push(performance.now() - t); }
    for (const h of q.c.houses) { const b = map!.buildings[h], now = height(b), was = tall[h]; if (q.n && now && Math.abs(was - now) > 0.4) tween.set(h, { from: Math.max(0.04, Math.min(1.95, was / now)), t: 0 }); tall[h] = now; }
  }
  return {
    group, store, things, worker, signs, /** 0 xuân, 1 hạ, 2 thu, 3 đông */ season(k: number) { season(k); things.winter = k % 4 > 2.6 && k % 4 < 3.6; }, stats, cells, spots, tex, get map() { return map; }, send, on(f: (m: Tell) => void) { heard.push(f); },
    /** còn việc chưa hiện hết không */ get busy() { return !map || (homes ? !marks || homes.stats.waiting > 0 || homes.left > 0 || relight.length > 0 : false) || inbox.length > 0 || cells.some((c) => !c.src.length || c.next) || idle < seq; },
    /** nhờ thành phố đổi; đo từ lúc này tới lúc thấy */ ask(q: { t: 'do'; steps: Extract<Ask, { t: 'do' }>['steps'] } | { t: 'next'; k: number }) { seq++; stats.asked.set(seq, performance.now()); send({ ...q, n: seq }); return seq; },
    /** chép thử một hình nhỏ rồi bỏ: lần ghi đầu tiên vào bộ đệm đang vẽ, trình điều khiển phải nhân bản cả bộ đệm, nên trả giá đó trong màn tải */ warm() { const c = cells.find((q) => q?.src.length); if (!c) return; const p = store.put(c.src[SHADE]); if (p) store.drop(p); tex.needsUpdate = true; },
    /** kho nhà của bản đồ cảng */ get homes() { return homes; }, /** giờ trong ngày: đèn tiệm, đèn tầng thuê */ hour(h: number) { hour = ((h % 24) + 24) % 24; const s = Math.floor(hour * 4); if (homes && s !== slot) { slot = s; relight = [...homes.list.keys()]; } },
    /** mở mái ở độ cao `y`; âm là đóng */ lift(id: number, y: number) { homes?.mo(id, y); },
    /** bật tắt một cửa sổ; bản đồ cảng: một phòng */ light(house: number, bit: number, lit: boolean) { if (map!.buildings[house].rise !== undefined) { const s = on.get(house); if (lit) { if (s) s.add(bit); else on.set(house, new Set([bit])); } else s?.delete(bit); if (homes && !relight.includes(house)) relight.push(house); return; } const q = house * 2 + (bit > 31 ? 1 : 0), b = (1 << (bit & 31)) >>> 0, v = lit ? (bits[q] | b) >>> 0 : (bits[q] & ~b) >>> 0; if (v !== bits[q]) { bits[q] = v; bitsDirty = true; } },
    open(id: number) { U.uOpen.value = id; }, grass(k: number) { grass = k; lawn?.amount(k); },
    /** cỏ và quầng đèn đường bám chỗ đang nhìn */
    near(at: THREE.Vector3, dist: number, dt: number, night: number): void {
      lawn?.update(at.x, at.z, dist, dt); const k = night * (1 - Math.min(1, Math.max(0, (dist - 70) / 90))); if (k <= 0) { if (HALOS[0].intensity) for (const h of HALOS) h.intensity = 0; return; } if (lampAt-- > 0) { for (const h of HALOS) if (h.intensity) h.intensity = k * 1.6; return; } lampAt = 12;
      const y = map!.phase === 0 ? 2.3 : 4.3, l: [number, number, number][] = []; for (const c of cells) if (c && Math.hypot(c.x - at.x, c.z - at.z) < c.r + 70) for (const [x, z] of c.lamps) l.push([(x - at.x) ** 2 + (z - at.z) ** 2, x, z]); l.sort((a, b) => a[0] - b[0]); HALOS.forEach((h, i) => { const q = l[i]; h.intensity = q ? k * 1.6 : 0; if (q) h.position.set(q[1], y, q[2]); });
    },
    /** `k`: hệ số quãng theo mức đồ hoạ và cỡ màn hình */
    update(eye: THREE.Vector3, k: number, dt: number): void {
      frame++; for (const m of inbox.splice(0, homes ? 14 : 3)) hear(m); if (homes) { for (const id of relight.splice(0, dt ? 24 : 999)) shine(id); homes.update(eye, k, dt); may?.update(clock += dt); } /* bản đồ cảng: bậc gần chỉ có đồ sân nhỏ, máy yếu bỏ hẳn bậc đó */ const fine = homes ? (k < 0.62 ? 0 : k < 0.9 ? 20 : 36) : 75, edge = [fine * k, (homes ? 105 : 190) * k, 360 * k]; U.uFade.value.set(200 * k, 330 * k); stats.level.fill(0); let left = o.budget, waiting = 0; const show = store.show, cast = store.cast; show.length = cast.length = 0; if (back) show.push(back);
      const need: { c: Cell; l: number; d: number }[] = [];
      for (const c of cells) {
        if (!c) continue; const d = Math.max(0, Math.hypot(c.x - eye.x, eye.y, c.z - eye.z) - c.r * 1.1); let l = 0; while (l < 3 && d > edge[l] * (c.level > l ? 0.94 : 1)) l++; c.level = l; stats.level[l]++;
        if (c.next) { // phần đang cần của mảnh mới; xong hết thì lật
          const q = c.next; let done = true; for (const p of [GROUND, 1 + l, FAR, SHADE, ...(l === 0 ? [2] : [])]) { if (q.on[p]) continue; if (left <= 0) { done = false; break; } q.on[p] = load(q.c.parts[p]); left -= q.c.parts[p].pos.length / 3 * 28 + q.c.parts[p].idx.length * 4; if (!q.on[p]) done = false; } if (done) flip(c); else waiting++;
        }
        if (!c.src.length) continue; let s = l; if (!c.on[1 + l]) { need.push({ c, l, d }); s = 3; /* chờ bậc mới thì giữ bậc mịn hơn đang có trước, không thì cảnh nháy về bậc thô một khung */ for (let q = 1; q < 4; q++) { if (l - q >= 0 && c.on[1 + l - q]) { s = l - q; break; } if (l + q < 4 && c.on[1 + l + q]) { s = l + q; break; } } } else if (l && d < edge[l - 1] * 1.25 && !c.on[l]) need.push({ c, l: l - 1, d: d + 1000 }); // tải trước bậc kế khi sắp tới gần
        c.seen[1 + s] = frame; if (l && d < edge[l - 1] * 1.25) c.seen[l] = frame; show.push(c.on[GROUND]!, c.on[1 + s]!); if (s === 0 && !c.on[2]) need.push({ c, l: 1, d }); if (s === 0 && c.on[2]) { cast.push(c.on[2]); c.seen[2] = frame; } else cast.push(c.on[SHADE]!);
      }
      need.sort((a, b) => a.d - b.d); let short = 0; for (const q of need) { if (left <= 0) break; if (q.c.on[1 + q.l]) continue; const p = q.c.src[1 + q.l]; if (short || !(q.c.on[1 + q.l] = load(p))) { short++; continue; } left -= p.pos.length / 3 * 28 + p.idx.length * 4; } stats.full = short; stats.waiting = waiting + need.length - short;
      for (const [h, t] of tween) { t.t += dt / 0.5; const e = Math.min(1, t.t), s = 1 - (1 - e) ** 3; scale[h] = t.from + (1 - t.from) * s; if (e >= 1) { scale[h] = 1; tween.delete(h); } if (!low.has(h)) flag(h); }
      if (bitsDirty) { tex.needsUpdate = true; bitsDirty = false; }
    },
    /** Hạ thấp những nhà chắn giữa camera và chỗ đang nhìn, trả lại khi hết chắn. */
    duck(eye: THREE.Vector3, at: THREE.Vector3, on: boolean, dt: number, keep = -1): void {
      const dx = eye.x - at.x, dz = eye.z - at.z, dy = eye.y - at.y, reach = Math.hypot(dx, dz) + 20; want.clear();
      if (on) for (let id = 0; id < spots.length; id++) { const h = spots[id]; if (!h || h.gone || id === keep) continue; for (const lean of homes ? [0, 0.3] : [0]) { /* bản đồ cảng có tháp cao: xét thêm một điểm lùi về phía máy quay, kẻo mái tháp che nửa dưới khung */ const ox = at.x + dx * lean - h.x, oz = at.z + dz * lean - h.z; if (Math.abs(ox) > reach || Math.abs(oz) > reach) continue; const c = Math.cos(h.yaw), n = Math.sin(h.yaw), px = c * ox - n * oz, pz = n * ox + c * oz, vx = (c * dx - n * dz) * (1 - lean), vz = (n * dx + c * dz) * (1 - lean); let t0 = 0, t1 = 1.08; for (const [p, v, e] of [[px, vx, h.w / 2 + 0.7], [pz, vz, h.d / 2 + 0.7]]) { if (Math.abs(v) < 1e-4) { if (Math.abs(p) > e) t1 = -1; continue; } const u = (-e - p) / v, w = (e - p) / v; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } if (t0 < t1 && t0 > 0.02 && at.y + dy * t0 < h.h + 1.2) { want.add(id); if (!low.has(id)) low.set(id, 0); } } }
      for (const [id, k] of low) { const v = dt ? Math.min(1, Math.max(0, k + (want.has(id) ? dt : -dt) / 0.35)) : want.has(id) ? 1 : 0 /* khung đầu: hạ ngay */, e = v * v * (3 - 2 * v); scale[id] = 1 - e * (1 - Math.min(1, (homes ? 0.05 : 1.1) / spots[id].h)); if (homes) homes.dat(id, scale[id]); else flag(id); if (v === 0) low.delete(id); else low.set(id, v); } if (homes) foot.set(map!, low.keys(), spots);
    },
    /** Cây đứng giữa máy quay và chỗ đang nhìn thì tan cả gốc, tán lẫn bóng; hết che thì mọc lại. `r`: chỗ cần thấy rộng bao nhiêu mét, 0 là thôi. `open`: nhà đang mở mái, cây nào tán chạm vào thì cũng tan, kẻo lá xuyên vách */
    clear(eye: THREE.Vector3, at: THREE.Vector3, r: number, dt: number, open = -1): void {
      const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, L = dx * dx + dy * dy + dz * dz, reach = Math.sqrt(L) + 20, box = open >= 0 ? spots[open] : null, bc = box ? Math.cos(box.yaw) : 1, bs = box ? Math.sin(box.yaw) : 0; away.clear();
      if (r > 0 || box) for (const c of cells) if (c && Math.hypot(c.x - at.x, c.z - at.z) < reach + c.r) for (const [id, x, z, k, y = 2.9 * k, wide = 1.7 * k] of c.trees) { if (box && Math.hypot(Math.max(0, Math.abs(bc * (x - box.x) - bs * (z - box.z)) - box.w / 2), Math.max(0, Math.abs(bs * (x - box.x) + bc * (z - box.z)) - box.d / 2)) < wide) { away.add(id); if (!gone.has(id)) gone.set(id, 0); continue; } if (r <= 0) continue; const t = Math.max(0, ((x - eye.x) * dx + (y - eye.y) * dy + (z - eye.z) * dz) / L); if (t > 1.02) continue; /* cây trùm lên cả máy quay cũng tính */ const d = Math.hypot(eye.x + dx * t - x, (eye.y + dy * t - y) * 0.8, eye.z + dz * t - z); if (d < r * Math.min(1, 0.35 + t * 0.65) + wide * (gone.has(id) ? 1.12 : 1)) { away.add(id); if (!gone.has(id)) gone.set(id, 0); } }
      for (const [id, k] of gone) { const v = Math.min(1, Math.max(0, k + (away.has(id) ? dt : -dt) / 0.4)); scale[id] = 1 - v; flag(id); if (v === 0) gone.delete(id); else gone.set(id, v); }
    },
    /** nhà nằm dưới điểm này */ pick(x: number, z: number): number { for (let i = 0; i < spots.length; i++) { const h = spots[i]; if (!h || h.gone) continue; const ox = x - h.x, oz = z - h.z, c = Math.cos(h.yaw), n = Math.sin(h.yaw); if (Math.abs(c * ox - n * oz) < h.w / 2 && Math.abs(n * ox + c * oz) < h.d / 2) return i; } return -1; },
  };
}
export type City = ReturnType<typeof buildCity>;
