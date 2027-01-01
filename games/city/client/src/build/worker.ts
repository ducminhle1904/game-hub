// Worker dựng hình: giữ bản đồ, chạy sổ việc, dựng lại đúng những mảnh bị đụng rồi chuyển mảng (không chép) sang luồng vẽ.
import { generate } from '../map/gen.ts';
import { apply } from '../map/grow.ts';
import { history } from '../map/history.ts';
import type { CityMap, Step } from '../map/types.ts';
import { generate as port3 } from '../cang/gen.ts';
import { history as cang } from '../cang/history.ts';
import { shapes, type Shape } from '../nen/hinh.ts';
import { house as nha, type House } from '../nha/build/house.ts';
import { codesOf } from '../nha/build/nha.ts';
import { backdropCang, lawnOf } from './cang.ts';
import { baseOf, chunk, isCang, stats, styleOf, wants, type Chunk } from './chunk.ts';
import type { Thing } from './do-cang.ts';
import type { Quanh } from './quanh.ts';
import { backdrop, lawnMask, lookOf, owners, type Owner } from './ground.ts';
import { Geo, pack, put, type Packed } from './kit.ts';
import { room } from './room.ts';
import { moKho, type Kho } from '../nha/build/do.ts';
import { trong } from '../nha/build/trong.ts';
import { yardOf } from './san.ts';
import { prop } from './props.ts';

export type Ask =
  | { t: 'open'; map: 'modern' | 'history' | 'log' | 'cang' | /** đúng bản đồ của lõi: lập thẳng ở thời hiện đại */ 'live'; seed: number; people: number; phase: number; /** chỉ với `log`: bắt đầu từ bước nào của sổ */ from: number; at: [number, number]; /** màu nhà theo `skyline`; cây ẩn riêng từng cây */ tone?: boolean; trees?: boolean } | { t: 'load'; map: CityMap; at: [number, number] }
  | { t: 'do'; steps: Step[]; n: number } | /** đi tiếp `k` bước trong sổ lịch sử */ { t: 'next'; k: number; n: number } | { t: 'look'; at: [number, number] } | { t: 'room'; id: number; floor: number; /** nghìn tam giác tối đa */ cap?: number } | /** nhà nào treo ô chữ nào; `slot` âm là mặt bằng trống */ { t: 'signs'; list: [b: number, slot: number, shop: string][] } | /** dựng một nhà của bản đồ cảng ở một bậc */ { t: 'want'; id: number; lv: number; ver: number };
/** hàng nào của bảng nào đổi, chỉ số theo bảng */ export type Patch = Record<string, [number, unknown][]>;
export type Tell =
  | { t: 'map'; map: CityMap; back: Packed; water: Packed; log: number; /** bản đồ cảng: hình của cây, đồ phố, và đồ ở vùng xa */ shapes?: Shape[]; far?: Thing[]; /** đất, rừng quanh thành phố */ quanh?: Quanh; /** mã dáng, màu của từng nhà */ codes?: number[] } | { t: 'nha'; id: number; lv: number; ver: number; h: House } | { t: 'chunk'; c: Chunk; n: number; ms: number; first: boolean } | { t: 'patch'; patch: Patch; phase: number; n: number; ms: number; dirty: number; step: number; codes?: number[] } | { t: 'lamps'; data: Uint8Array<ArrayBuffer>; span: number } | { t: 'lawn'; data: Uint8Array<ArrayBuffer>; /** 128 x 128 ô: ô nào có cỏ */ grown: Uint8Array<ArrayBuffer> } | { t: 'room'; id: number; floor: number; shell: Packed; inner: Packed; h: number; /** số chỉ số đầu của inner chỉ để đổ bóng */ cast?: number; so?: unknown } | { t: 'idle'; n: number; stats: typeof stats };
const port = self as unknown as { postMessage(m: Tell, t?: Transferable[]): void; onmessage: ((e: MessageEvent<Ask>) => void) | null };
const bufs = (p: Packed) => [p.pos.buffer, p.nor.buffer, p.col.buffer, p.tag.buffer, p.idx.buffer];

/** đồ trong nhà: tải ngay sau bản đồ; rớt mạng thì lần mở mái sau tải lại */ let khoDo: Promise<Kho> | undefined; const layKho = (): Promise<Kho> => (khoDo ??= fetch(new URL('../../../assets/cang/do.bin', import.meta.url)).then((r) => r.arrayBuffer()).then(moKho).catch((e: unknown) => { khoDo = undefined; throw e; }));
let m: CityMap, own: Owner[], at: [number, number] = [0, 0], log: Step[] = [], step = 0, seq = 0, busy = false, lampDirty = false, lawnDirty = false; const dirty = new Map<number, number>(), lampsOf = new Map<number, [number, number, number?][]>(), sent = new Set<number>(); let codes: number[] = [], grass = new Uint8Array(0);
/** cỏ: phần lớn thay đổi không đụng tới bãi cỏ nào, nên giống ảnh cũ thì khỏi gửi. Quét ô ở đây để luồng chính không phải đụng tới một triệu ô */
function lawn(): void { const data = lawnMask(m, 1024, m.half * 2 + 60, isCang(m) ? { ...lawnOf(m), yards: (id: number) => yardOf(id)?.grass ?? [] } : undefined); if (grass.length && data.every((v, i) => v === grass[i])) return; grass = data.slice(); const grown = new Uint8Array(128 * 128); for (let i = 0; i < data.length; i++) if (data[i] > 60) grown[(i >> 13) * 128 + ((i & 1023) >> 3)] = 1; port.postMessage({ t: 'lawn', data, grown }, [data.buffer, grown.buffer]); }
const ROWS = ['nodes', 'edges', 'lanes', 'turns', 'walkNodes', 'walks', 'blocks', 'lots', 'buildings', 'doors', 'rooms', 'spots', 'items', 'homes'] as const;

function start(map: CityMap): void {
  m = map; own = owners(m); if (isCang(m)) { const far: Thing[] = [], { land, water, quanh } = backdropCang(m, (n, at, y, yaw, k) => { const i = Math.abs(Math.round(at[0] * 7 + at[1] * 13)); far.push([n === 'rock' ? `da${i % 3}` : n, at[0], y, -at[1], yaw, k]); }), b = pack(land), w = pack(water), S = shapes(lookOf(m)); codes = codesOf(m.buildings); port.postMessage({ t: 'map', map: m, back: b, water: w, log: 0, shapes: S, far, codes, quanh }, [...bufs(b), ...bufs(w), ...bufs(quanh.land), ...bufs(quanh.shell), ...bufs(quanh.far), quanh.sites.buffer, quanh.mask.buffer, quanh.canopy.buffer]); for (const k of m.blocks) dirty.set(k.id, 0); lampDirty = lawnDirty = true; pump(); return; }
  const trees = new Geo(), { land: back, water } = backdrop(m, (x, z, k, i) => put(trees, prop('tree', 1, i, i % 3 ? 3 : 2), x, -0.03, z, i, k)); put(back, trees, 0, 0, 0); const b = pack(back), w = pack(water);
  port.postMessage({ t: 'map', map: m, back: b, water: w, log: log.length }, [...bufs(b), ...bufs(w)]); for (const k of m.blocks) dirty.set(k.id, 0); lampDirty = lawnDirty = true; pump();
}
/** đèn đường thành bản đồ sáng nhìn từ trên */
function lampMap(): void {
  lampDirty = false; const size = 1024, span = m.half * 2 + 60, a = new Uint8Array(size * size), splat = (x: number, z: number, rad: number, k: number) => { const px = (x / span + 0.5) * size, pz = (z / span + 0.5) * size, R = (rad / span) * size; for (let v = Math.max(0, Math.floor(pz - R)); v <= Math.min(size - 1, pz + R); v++) for (let u = Math.max(0, Math.floor(px - R)); u <= Math.min(size - 1, px + R); u++) { const d = Math.hypot(u + 0.5 - px, v + 0.5 - pz) / R; if (d < 1) { const q = v * size + u; a[q] = Math.min(255, a[q] + k * (1 - d * d) ** 2 * 255); } } };
  for (const l of lampsOf.values()) for (const [x, z, k] of l) splat(x, z, lookOf(m) === 1 ? 12.5 : 9.5, k ?? (lookOf(m) === 1 ? 0.66 : 0.62));
  for (const b of m.buildings) if (!b.gone && !b.work && b.sign !== null && ['shop', 'eatery', 'tavern', 'inn', 'market', 'hospital'].includes(b.kind)) { const n = [Math.sin(b.yaw), Math.cos(b.yaw)], k = Math.max(1, Math.round(b.w / 5)); for (let i = 0; i < k; i++) { const o = ((i + 0.5) / k - 0.5) * b.w; splat(b.at[0] + n[0] * 1.2 + n[1] * o, -b.at[1] + n[1] * 1.2 - n[0] * o, 4.6, 0.6); } }
  port.postMessage({ t: 'lamps', data: a, span }, [a.buffer]);
}
/** dựng từng mảnh, mảnh gần chỗ đang nhìn trước; nhả luồng giữa hai mảnh để lệnh mới chen vào được */
function pump(): void {
  if (busy) return; busy = true; const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    let best = -1, d = 1e18; for (const id of dirty.keys()) { const p = m.blocks[id].poly[0], k = (p[0] - at[0]) ** 2 + (-p[1] - at[1]) ** 2; if (k < d) { d = k; best = id; } }
    if (best < 0) { if (lampDirty) lampMap(); if (lawnDirty) { lawnDirty = false; lawn(); } port.postMessage({ t: 'idle', n: seq, stats: { ...stats } }); busy = false; return; }
    const n = dirty.get(best)!; dirty.delete(best); const t = performance.now(), c = chunk(m, best, own[best]), was = JSON.stringify(lampsOf.get(best)); lampsOf.set(best, c.pools); if (JSON.stringify(c.pools) !== was) lampDirty = true; const first = !sent.has(best); sent.add(best);
    port.postMessage({ t: 'chunk', c, n, ms: performance.now() - t, first }, c.parts.flatMap(bufs)); port2.postMessage(0);
  }; port2.postMessage(0);
}
/** so hai bản đồ theo từng món (bản mới chép đúng món nó sửa), ra danh sách món đổi và các mảnh phải dựng lại */
function change(next: CityMap, n: number, t0: number): void {
  const patch: Patch = {}, hit = new Set<number>(), was = m, edge = (i: number) => { for (const b of next.blocks) if (b.edges.includes(i)) hit.add(b.id); };
  for (const k of ROWS) { const a = was[k] as unknown[], b = next[k] as unknown[], l: [number, unknown][] = []; if (a !== b) for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) l.push([i, b[i]]); if (l.length) patch[k] = l; }
  m = next; if (patch.blocks || patch.edges) own = owners(m); for (const [i] of patch.blocks ?? []) hit.add(i); for (const [i] of patch.lots ?? []) hit.add(m.lots[i].block); for (const [i] of patch.edges ?? []) edge(i);
  for (const [i] of patch.buildings ?? []) { const L = m.lots[m.buildings[i].lot]; hit.add(L.block); const o = own.findIndex((q) => q.edges.includes(L.edge)); if (o >= 0 && was.buildings.length !== m.buildings.length) hit.add(o); } if (was.phase !== m.phase && (was.phase === 0 || m.phase === 0)) for (const b of m.blocks) hit.add(b.id);
  for (const id of hit) dirty.set(id, n); if (hit.size) lawnDirty = true; seq = n; if (isCang(m)) codes = codesOf(m.buildings, codes); port.postMessage({ t: 'patch', ...(isCang(m) ? { codes } : {}), patch, phase: m.phase, n, ms: performance.now() - t0, dirty: hit.size, step }); if (hit.size) pump(); else port.postMessage({ t: 'idle', n, stats: { ...stats } });
}
port.onmessage = ({ data: q }) => {
  if (q.t === 'open') { at = q.at; wants.tone = !!q.tone; wants.trees = !!q.trees; if (q.map === 'live') start(port3(q.phase === 0 ? 'medieval' : q.phase === 4 ? 'future' : 'modern', q.seed, q.people) as unknown as CityMap); else if (q.map === 'cang') start(cang(q.seed, q.phase as 4, q.people) as unknown as CityMap); else if (q.map === 'modern') start(generate('modern', q.seed, q.people)); else if (q.map === 'history') start(history(q.seed, q.phase as 4, q.people)); else { const end = history(q.seed, q.phase as 4, q.people); log = end.log.slice(); step = Math.min(log.length, q.from); start(apply(generate('medieval', q.seed, Math.min(600, Math.round(q.people * 0.26))), log.slice(0, step))); } }
  else if (q.t === 'load') { at = q.at; start(q.map); if (isCang(m)) void layKho().catch(() => undefined); } else if (q.t === 'look') at = q.at;
  else if (q.t === 'do') { const t = performance.now(); change(apply(m, q.steps), q.n, t); } else if (q.t === 'next') { const t = performance.now(), s = log.slice(step, step + q.k); step += s.length; if (s.length) change(apply(m, s), q.n, t); }
  else if (q.t === 'signs') { for (const [i, slot, shop] of q.list) m.buildings[i].sign = slot < 0 ? null : { slot, shop }; lampDirty = true; pump(); }
  else if (q.t === 'want') { const h = nha(m as never, m.buildings[q.id] as never, q.lv as 0, codes[q.id]); port.postMessage({ t: 'nha', id: q.id, lv: q.lv, ver: q.ver, h }, h.mesh.idx.length ? [...bufs(h.mesh), h.cells.buffer] : [h.cells.buffer]); }
  else if (q.t === 'room' && isCang(m)) void layKho().then((kho) => { const r = trong(m as never, q.id, q.floor, kho, q.cap, codes[q.id]), shell = pack(new Geo()); port.postMessage({ t: 'room', id: q.id, floor: q.floor, shell, ...r }, [...bufs(shell), ...bufs(r.inner)]); });
  else if (q.t === 'room') { const r = room(m, q.id, q.floor); port.postMessage({ t: 'room', id: q.id, floor: q.floor, ...r }, [...bufs(r.shell), ...bufs(r.inner)]); }
};
export { baseOf, styleOf };
