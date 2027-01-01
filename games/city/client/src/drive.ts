// Xe cỡ thật chạy trên làn của bản đồ (`looks=b|c`): trục trước bám đường, trục sau bị kéo theo nên xe dài cua có vệt lệch thật; dừng trước vạch; nhường người đang qua vạch; không hai xe trong cùng một chỗ của ngã rẽ.
// Vẫn là bộ giả lập tạm để có trạng thái mà vẽ, như sim.ts. Thuần, không đụng DOM.
import { along as onPath, dist, near as nearest, sub } from './map/geo.ts';
import { laneOn, turnOn } from './map/live.ts';
import { busPath } from './cang/street.ts';
import type { Bus, CityMap as Cang } from './cang/types.ts';
import type { CityMap, Vec } from './map/types.ts';

/** số đo của từng kiểu, thứ tự là `kind`, khớp hình ở tools/bake-xe.mjs. `f`, `r`: trục trước, sau so với tâm xe */
export interface Spec { name: string; len: number; wide: number; f: number; r: number; /** m/s2 */ go: number; /** m/s khi cua */ turn: number; /** xe sơn nhiều màu */ dyed: boolean; share: number; /** m/s, tối đa; không ghi thì theo luật chung */ top?: number; /** xe ưu tiên, có lúc hú còi */ siren?: boolean }
export const SPECS: Spec[] = [
  { name: 'sedan', len: 4.62, wide: 1.82, f: 1.385, r: -1.375, go: 2.6, turn: 4.6, dyed: true, share: 50 }, { name: 'taxi', len: 4.62, wide: 1.82, f: 1.385, r: -1.375, go: 2.6, turn: 4.6, dyed: false, share: 14 },
  { name: 'police', len: 4.9, wide: 1.82, f: 1.385, r: -1.375, go: 3, turn: 4.8, dyed: false, share: 5, siren: true }, { name: 'ambulance', len: 6.4, wide: 2.46, f: 2.535, r: -1.35, go: 2, turn: 4, dyed: false, share: 3, siren: true },
  { name: 'schoolbus', len: 10.6, wide: 2.25, f: 4.565, r: -2.865, go: 1.3, turn: 3.2, dyed: false, share: 2.5 }, { name: 'pod', len: 4.3, wide: 1.86, f: 1.3, r: -1.32, go: 2.6, turn: 4.6, dyed: true, share: 0 },
  /* thời đầu chỉ có xe ngựa, ngựa đi bước một */ { name: 'wagon', len: 6.1, wide: 1.75, f: 0, r: -2.3, go: 0.7, turn: 1.4, dyed: true, share: 0, top: 1.9 },
  { name: 'firetruck', len: 8.9, wide: 2.35, f: 2.356, r: -2.036, go: 1.8, turn: 3.4, dyed: false, share: 1.5, siren: true }, { name: 'towtruck', len: 7.6, wide: 2.3, f: 2.58, r: -1.352, go: 1.7, turn: 3.6, dyed: false, share: 2.5 },
  { name: 'citybus', len: 10.7, wide: 2.34, f: 3.29, r: -3.205, go: 1.3, turn: 3.2, dyed: false, share: 4 }, { name: 'pickup', len: 5.6, wide: 1.95, f: 1.745, r: -1.61, go: 2.4, turn: 4.4, dyed: true, share: 20 },
  /* thuộc địa: ngựa có người cưỡi; tốp người chạy bộ đi cứu, không có hình xe */ { name: 'horse', len: 2.5, wide: 0.75, f: 0.55, r: -0.55, go: 2.4, turn: 3.4, dyed: true, share: 0 }, { name: 'party', len: 2.6, wide: 1.3, f: 0.6, r: -0.6, go: 2.6, turn: 3.6, dyed: false, share: 0 }, /* cáng có bánh */ { name: 'barrow', len: 2.6, wide: 0.8, f: 0.6, r: -0.6, go: 2.6, turn: 3.6, dyed: false, share: 0 },
];
export interface RealCar { id: number; kind: number; paint: number; lane: number; turn: number; next: number; /** trục trước, mét từ đầu làn hay đầu chỗ rẽ */ s: number; v: number; x: number; z: number; yaw: number; px: number; pz: number; pyaw: number; pv: number; brake: boolean; siren: boolean; /** quãng đã lăn, góc bánh lái, xi nhan: -1 trái, 1 phải */ roll: number; proll: number; steer: number; psteer: number; blink: number; /** trục sau */ rx: number; ry: number; /** chỗ rẽ vừa qua, để trả lái êm */ prev: number; /** đã đứng yên bao lâu */ idle: number; /** 0 thấy rõ, 1 đã tan hẳn */ gone?: number; /** nằm trên sàn xe kéo: cao bao nhiêu mét */ lift?: number; plift?: number; /** tốp chạy bộ không khiêng ai: không vẽ cáng */ bare?: boolean; /** xe buýt chạy tuyến */ route?: Route }
/** một vòng tuyến buýt: đường của trục trước do bản đồ tính sẵn (tạt vào trạm, đánh rộng khi rẽ) */
interface Route { bus: Bus; path: Vec[]; len: number; /** đang ở làn thứ mấy của tuyến */ leg: number; /** mét trên `path` */ at: number; /** trạm ở mét thứ mấy của làn, theo thứ tự làn; -1 là không có */ stops: number[]; /** giây còn đứng ở trạm; đã ghé trạm của làn này chưa */ hold: number; done: boolean; tours: number }
/** đứng ở trạm bao nhiêu giây */ const DWELL = 9;
const NONE = { k: 0, over: 0 }, LINE = 0.4, GAP = 1.3, ZEBRA = 1.5;

/** Trục sau bị trục trước kéo đi. `rear` được sửa tại chỗ */
export function pull(rear: [number, number], front: Vec, base: number): void { const dx = front[0] - rear[0], dy = front[1] - rear[1], l = Math.hypot(dx, dy) || 1; rear[0] = front[0] - (dx / l) * base; rear[1] = front[1] - (dy / l) * base; }

/** bán kính bo góc vỉa của bản đồ, xem `frameOf` ở build/ground.ts */ const KERB = 2.6, REACH = 8;
/** Đánh rộng vòng: đẩy đường của trục trước ra ngoài khúc cua `k` mét, êm ở hai đầu. `u`: mét tính từ giữa chỗ rẽ */
const bulge = (k: number, u: number, half: number) => { const x = Math.abs(u) / (half + REACH); return x < 1 ? k * Math.cos((x * Math.PI) / 2) ** 2 : 0; };
/** Xe `S` cua phải ở chỗ rẽ `t`: phải đánh rộng bao nhiêu mét, và bánh sau bên trong còn leo vỉa bao nhiêu mét */
export function fit(map: CityMap, S: Spec, t: number, most = S.len > 8 ? 2.4 : 1.2): { k: number; over: number } {
  const T = map.turns[t], A = map.lanes[T.from], B = map.lanes[T.to], ea = map.edges[A.edge], eb = map.edges[B.edge], P = [...A.path, ...T.path.slice(1), ...B.path.slice(1)], L = A.len + T.len + B.len, base = S.f - S.r, mid = A.len + T.len / 2; let best = { k: 0, over: 1e9 };
  for (let k = 0; k <= most + 1e-6; k += 0.3) { let over = 0; const s0 = Math.max(0, A.len - 14), rear: [number, number] = [0, 0], F = (s: number): Vec => { const p = onPath(P, s), a = onPath(P, Math.max(0, s - 0.6)), b = onPath(P, s + 0.6), l = dist(a, b) || 1, w = bulge(k, s - mid, T.len / 2); return [p[0] - ((b[1] - a[1]) / l) * w, p[1] + ((b[0] - a[0]) / l) * w]; }, a = F(s0), b = F(s0 + 0.5), l = dist(a, b) || 1; rear[0] = a[0] - ((b[0] - a[0]) / l) * base; rear[1] = a[1] - ((b[1] - a[1]) / l) * base;
    for (let s = s0; s < Math.min(L, A.len + T.len + 14); s += 0.4) { const f = F(s); pull(rear, f, base); const ux = (f[0] - rear[0]) / base, uy = (f[1] - rear[1]) / base, w = S.wide / 2 - 0.15; for (const q of [[rear[0] + uy * w, rear[1] - ux * w], [f[0] + uy * w, f[1] - ux * w]] as Vec[]) { const x = nearest(q, ea.path).d - ea.road / 2, y = nearest(q, eb.path).d - eb.road / 2; if (x <= 0 || y <= 0) continue; over = Math.max(over, x < KERB && y < KERB ? KERB - Math.hypot(KERB - x, KERB - y) : Math.min(x, y)); } }
    if (over < best.over - 0.02) best = { k, over }; if (best.over < 0.03) break; }
  return best;
}

export function createDrive(map: CityMap, count: number, r: () => number, focus: Vec, light: (n: number, t: number) => number, group: (n: number, e: number) => number, ways: (n: number) => number, /** giờ có người trên từng vạch: [từ, tới] theo số hiệu đoạn đi bộ */ busy: Map<number, [number, number][]>, DT: number) {
  const { edges, lanes, turns } = map, fleet: RealCar[] = [], queue: RealCar[][] = [], left: (RealCar | null)[] = [], /** xe đang chiếm từng ngã rẽ, kèm chỗ rẽ nó đi */ boxes = new Map<number, { c: RealCar; t: number }[]>();
  // ── vạch sang đường cắt từng làn, từng chỗ rẽ ở mét thứ mấy ──
  let known = -1; const byNode = new Map<number, number[]>(), laneCuts = new Map<number, { s: number; w: number }[]>(), turnCuts = new Map<number, { s: number; w: number }[]>();
  const refresh = () => { if (known === map.walks.length) return; known = map.walks.length; byNode.clear(); laneCuts.clear(); turnCuts.clear(); for (const w of map.walks) if (w.kind === 'cross') byNode.set(w.node, [...(byNode.get(w.node) ?? []), w.id]); };
  const cutsOf = (path: readonly Vec[], at: number[]) => { const out: { s: number; w: number }[] = []; for (const n of at) for (const w of byNode.get(n) ?? []) { const P = map.walks[w].path, a = P[0], b = P[P.length - 1]; let run = 0; for (let i = 0; i + 1 < path.length; i++) { const p = path[i], q = path[i + 1], d = sub(q, p), e = sub(b, a), k = d[0] * e[1] - d[1] * e[0], L = dist(p, q); if (Math.abs(k) > 1e-9) { const o = sub(a, p), u = (o[0] * e[1] - o[1] * e[0]) / k, v = (o[0] * d[1] - o[1] * d[0]) / k; if (u >= 0 && u < 1 && v >= -0.05 && v <= 1.05) out.push({ s: run + u * L, w }); } run += L; } } return out.sort((x, y) => x.s - y.s); };
  const onLane = (l: number) => { let c = laneCuts.get(l); if (!c) laneCuts.set(l, (c = cutsOf(lanes[l].path, [edges[lanes[l].edge].a, edges[lanes[l].edge].b]))); return c; }, onTurn = (t: number) => { let c = turnCuts.get(t); if (!c) turnCuts.set(t, (c = cutsOf(turns[t].path, [turns[t].node]))); return c; };
  // ── hai chỗ rẽ trong một ngã có chạm nhau không ──
  const clash = new Map<string, boolean>(), hits = (a: number, b: number) => { if (turns[a].from === turns[b].from) return false; if (turns[a].to === turns[b].to) return true; const k = a < b ? `${a}:${b}` : `${b}:${a}`; let h = clash.get(k); if (h === undefined) { const P = Array.from({ length: 9 }, (_, i) => onPath(turns[a].path, (turns[a].len * i) / 8)), Q = Array.from({ length: 9 }, (_, i) => onPath(turns[b].path, (turns[b].len * i) / 8)); h = P.some((p) => Q.some((q) => dist(p, q) < 2.3)); clash.set(k, h); } return h; };

  const spec = (c: RealCar) => SPECS[c.kind], nose = (c: RealCar) => spec(c).len / 2 - spec(c).f, tail = (c: RealCar) => spec(c).len / 2 + spec(c).f;
  const fits = new Map<string, { k: number; over: number }>(), fitOf = (kind: number, t: number) => { const S = SPECS[kind]; if (t < 0 || turns[t].side !== 'right') return NONE; const q = `${S.len}:${t}`; let f = fits.get(q); if (!f) fits.set(q, (f = fit(map, S, t))); return f; };
  /** xe dài không vào hẻm, không quay đầu, tránh ngã cua phải mà bánh sau phải leo vỉa */
  const okTurn = (kind: number, t: number) => turnOn(map, turns[t]) && !(SPECS[kind].len > 8 && (turns[t].side === 'back' || edges[lanes[turns[t].to].edge].cls === 'alley' || fitOf(kind, t).over > 0.35));
  const pick = (kind: number, l: number) => { let o = lanes[l].turns.filter((t) => okTurn(kind, t)); if (!o.length) o = lanes[l].turns.filter((t) => turnOn(map, turns[t])); if (!o.length) return -1; const s = o.filter((t) => turns[t].side === 'straight'); return s.length && r() < 0.6 ? s[Math.floor(r() * s.length)] : o[Math.floor(r() * o.length)]; };
  /** đẩy ra ngoài khúc cua ở chỗ xe đang tới, cộng phần còn lại của khúc vừa qua */
  const wide = (c: RealCar): number => { if (c.route) return 0; let w = 0; const f = fitOf(c.kind, c.next); if (f.k) { const h = turns[c.next].len / 2; w += bulge(f.k, c.turn >= 0 ? c.turn - h : c.s - lanes[c.lane].len - h, h); } if (c.turn < 0 && c.prev >= 0) { const g = fitOf(c.kind, c.prev); if (g.k) { const h = turns[c.prev].len / 2; w += bulge(g.k, c.s + h, h); } } return w; };
  /** chỗ của xe buýt trên đường tuyến: gần chỗ nó đang ở trên làn nhất, chỉ tiến không lùi */
  const onRoute = (q: Route, p: Vec, first: boolean) => { let best = 1e9, at = q.at; for (let k = first ? 0 : 0; k <= (first ? q.len : 5); k += first ? 0.5 : 0.1) { const s = first ? k : (q.at + k) % q.len, d = dist(onPath(q.path, s), p); if (d < best - 1e-6) { best = d; at = s; } } if (at < q.at - q.len / 2) q.tours++; q.at = at; };
  const pose = (c: RealCar, first = false) => {
    if (c.route) { const q = c.route, lane = c.turn >= 0 ? turns[c.next].path : lanes[c.lane].path; onRoute(q, onPath(lane, c.turn >= 0 ? c.turn : c.s), first); }
    const S = spec(c), base = S.f - S.r, path = c.route ? c.route.path : c.turn >= 0 ? turns[c.next].path : lanes[c.lane].path, s = c.route ? c.route.at : c.turn >= 0 ? c.turn : c.s, a = onPath(path, c.route && s < 0.6 ? c.route.len + s - 0.6 : Math.max(0, s - 0.6)), b = onPath(path, c.route && s + 0.6 > c.route.len ? s + 0.6 - c.route.len : s + 0.6), dir = Math.atan2(b[1] - a[1], b[0] - a[0]), p = onPath(path, s), w = wide(c), F: Vec = [p[0] - Math.sin(dir) * w, p[1] + Math.cos(dir) * w];
    if (first) { c.rx = F[0] - Math.cos(dir) * base; c.ry = F[1] - Math.sin(dir) * base; } const R: [number, number] = [c.rx, c.ry]; pull(R, F, base); c.rx = R[0]; c.ry = R[1];
    const yaw = Math.atan2(F[1] - R[1], F[0] - R[0]); c.x = R[0] - Math.cos(yaw) * S.r; c.z = -(R[1] - Math.sin(yaw) * S.r); c.yaw = yaw + Math.PI / 2; const k = Math.atan2(Math.sin(dir - yaw), Math.cos(dir - yaw)); c.steer += (Math.max(-0.65, Math.min(0.65, k)) - c.steer) * 0.5;
  };
  {
    refresh(); const port = (map as unknown as Partial<Cang>).buses ? (map as unknown as Cang) : null, L = lanes.filter((l) => laneOn(map, l) && l.len > 9 && edges[l.edge].cls !== 'alley'), near = L.filter((l) => dist(l.path[0], focus) < 110), shares = SPECS.map((s) => (port && s.name === 'citybus' ? 0 : map.phase === 0 || (port && map.phase === 1) ? Number(s.name === 'wagon') : map.phase === 4 && s.name === 'pod' ? 60 : s.share)), sum = shares.reduce((a, b) => a + b, 0); for (const l of lanes) { queue[l.id] = []; left[l.id] = null; }
    /* mỗi tuyến hai xe buýt, cách nhau nửa vòng; đặt trước để xe con né chỗ */ const kindBus = SPECS.findIndex((s) => s.name === 'citybus'), S0 = SPECS[kindBus]; if (port && map.phase > 1) for (const bus of port.buses.filter((q) => q.open)) { const { path } = busPath(port, bus), len = path.reduce((a, p, i) => a + (i ? dist(p, path[i - 1]) : 0), 0), stops = bus.lanes.map((l) => { const q = bus.stops.map((i) => port.stops[i]).find((x) => x.lane === l); return q ? q.s + S0.f : -1; }); for (const k of [0, 0.5]) { let leg = Math.floor(k * bus.lanes.length); while (lanes[bus.lanes[leg]].len < 26) leg = (leg + 1) % bus.lanes.length; const l = lanes[bus.lanes[leg]], c: RealCar = { id: fleet.length, kind: kindBus, paint: r(), lane: l.id, turn: -1, next: bus.turns[leg], s: Math.min(l.len - 6, S0.len / 2 + S0.f + 2), v: 0, x: 0, z: 0, yaw: 0, px: 0, pz: 0, pyaw: 0, pv: 0, brake: false, siren: false, roll: 0, proll: 0, steer: 0, psteer: 0, blink: 0, rx: 0, ry: 0, prev: -1, idle: 0, route: { bus, path, len, leg, at: 0, stops, hold: 0, done: false, tours: 0 } }; queue[l.id].push(c); fleet.push(c); pose(c, true); c.route!.tours = 0; c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; } }
    for (let id = fleet.length, k = 0; id < count && k < count * 40 && L.length; k++) {
      let kind = 0, q = r() * sum; while (kind < SPECS.length - 1 && (q -= shares[kind]) > 0) kind++; const S = SPECS[kind], pool = near.length && r() < 0.25 ? near : L, l = pool[Math.floor(r() * pool.length)], lo = S.len / 2 + S.f + 0.5, hi = l.len - (S.len / 2 - S.f) - 1; if (hi < lo) continue; const s = lo + r() * (hi - lo);
      /* xe hiếm rải ra, không để hai xe kéo hay hai xe buýt nối đuôi nhau */ if (shares[kind] < sum * 0.1) { const p = onPath(l.path, s); if (fleet.some((c) => c.kind === kind && Math.hypot(c.x - p[0], c.z + p[1]) < 70)) continue; }
      if (queue[l.id].some((c) => { const [a, b] = c.s > s ? [c.s - tail(c), s + S.len / 2 - S.f] : [s - S.len / 2 - S.f, c.s + nose(c)]; return a - b < GAP; })) continue;
      const c: RealCar = { id: id++, kind, paint: r(), lane: l.id, turn: -1, next: pick(kind, l.id), s, v: 5, x: 0, z: 0, yaw: 0, px: 0, pz: 0, pyaw: 0, pv: 5, brake: false, siren: !!S.siren && r() < 0.4, roll: r() * 9, proll: 0, steer: 0, psteer: 0, blink: 0, rx: 0, ry: 0, prev: -1, idle: 0 }; queue[l.id].push(c); queue[l.id].sort((a, b) => b.s - a.s); fleet.push(c); pose(c, true); c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.proll = c.roll;
    }
  }
  /** có ai trên vạch `w` trong khoảng [a, b] không */
  const people = (w: number, a: number, b: number) => { const L = busy.get(w); return !!L && L.some((p) => p[0] < b && p[1] > a); };
  function step(t: number): void {
    refresh(); while (queue.length < lanes.length) { queue.push([]); left.push(null); } for (const [w, L] of busy) { let k = 0; for (const p of L) if (p[1] > t - 1) L[k++] = p; L.length = k; if (!k) busy.delete(w); }
    for (const c of fleet) { c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.pv = c.v; c.proll = c.roll; c.psteer = c.steer; }
    for (let l = 0; l < queue.length; l++) for (let k = 0; k < queue[l].length; k++) {
      const c = queue[l][k], S = spec(c), L = lanes[l], len = L.len, n0 = nose(c); if (c.turn < 0 && (c.next < 0 || !turnOn(map, turns[c.next]))) c.next = c.route ? c.route.bus.turns[c.route.leg] : pick(c.kind, l);
      const T = c.next >= 0 ? turns[c.next] : null, inTurn = c.turn >= 0 && T, /** đầu xe, tính từ đầu làn này; chỗ rẽ nối tiếp sau `len` */ bow = (inTurn ? len + c.turn : c.s) + n0; let gap = 60, room = 60;
      const lead = queue[l][k - 1], see = (at: number, v: number) => { const g = at - GAP - bow; if (g > -3) { gap = Math.min(gap, g); room = Math.min(room, g + v * 2.5); } };
      if (lead && (lead.turn < 0 || lead.next === c.next || lead.turn < tail(lead) + 0.5)) see((lead.turn >= 0 ? len + lead.turn : lead.s) - tail(lead), lead.v);
      if (c.route && !inTurn && !c.route.done) { const q = c.route, at = q.stops[q.leg]; if (at < 0 || at < c.s - 1) q.done = true; else { gap = Math.min(gap, Math.max(0, at - c.s) + 0.14); if (at - c.s < 0.35 && c.v < 0.4) { q.hold += DT; if (q.hold > DWELL) { q.done = true; q.hold = 0; } } } } // vào trạm
      const gone = left[l]; if (!inTurn && gone && gone.prev >= 0 && turns[gone.prev].from === l) { const at = turns[gone.prev].len + gone.s - tail(gone); if (at < 1) see(len + at, gone.v); } // đuôi xe dài vừa rẽ còn nằm trong làn này
      const Q = T ? queue[T.to] : null, last = Q?.[Q.length - 1]; if (T && last && last !== c) see(len + T.len + (last.s - tail(last)), last.v);
      // chưa qua vạch dừng: chờ đèn, chờ ngã rẽ trống, chờ bên kia còn chỗ cho cả thân xe, chờ người ở vạch đầu ra
      if (T && !inTurn && bow <= len + 0.3) {
        const n = T.node, box = boxes.get(n) ?? [], far = len - bow, mine = box.some((o) => o.c === c), eta = far / Math.max(2.5, c.v);
        if (!mine && far < 15) {
          let wait = !(c.siren || ways(n) < 3 || light(n, t) === group(n, L.edge)) || (c.idle < 45 && box.some((o) => hits(o.t, T.id)));
          if (!wait) { let need = S.len + GAP + 0.5; for (const q of onLane(T.to)) if (q.s < 14) need = Math.max(need, q.s + ZEBRA + S.len + 0.6); for (const o of box) if (turns[o.t].to === T.to) need += SPECS[o.c.kind].len + GAP; const free = last ? last.s - tail(last) + last.v * 0.8 : 1e9; if (c.idle < 45 && free < Math.min(need, lanes[T.to].len - 1)) wait = true; }
          if (!wait && T.side === 'left' && ways(n) > 2) for (const i of map.nodes[n].edges) { const e = edges[i], o = lanes[e.lanes[e.b === n ? 0 : 1]]; if (wait || !o || o.id === l || !laneOn(map, o) || light(n, t) !== group(n, i)) continue; const h = queue[o.id].find((x) => x.turn < 0); if (h && h.next >= 0 && turns[h.next].side !== 'left' && h.v > 1 && o.len - h.s < 16 && hits(h.next, T.id)) wait = true; }
          if (!wait && T.side !== 'straight') for (const q of onTurn(T.id)) if (people(q.w, t + eta + q.s / 4.5 - 0.8, t + eta + (q.s + S.len) / 3 + 0.8)) wait = true;
          if (wait) gap = Math.min(gap, far - LINE); else if (far < 3) { box.push({ c, t: T.id }); boxes.set(n, box); }
        }
      }
      // người trên vạch: dừng trước vạch. Vạch giữa quãng đường thì không đứng lại trên vạch khi phía trước kẹt
      const watch = (q: { s: number; w: number }, from: number, block: boolean) => { const d = from + q.s - ZEBRA - bow; if (d < -0.2 || d > 26 || (c.v * c.v) / (2 * Math.max(0.05, d)) > 7.5) return; const v = Math.max(2.4, c.v), a = d / v, b = (d + ZEBRA * 2 + S.len) / v; if (people(q.w, t + a - 0.7, t + b + 0.7) || (block && room < d + ZEBRA * 2 + S.len)) gap = Math.min(gap, d - 0.1); };
      if (!inTurn) for (const q of onLane(l)) watch(q, 0, true); if (T) { for (const q of onTurn(T.id)) watch(q, len, false); if (inTurn || len - bow < 12) for (const q of onLane(T.to)) if (q.s < 14) watch(q, len + T.len, false); }
      const cap = T && T.side !== 'straight' && (inTurn || len - bow < 3) ? S.turn : S.top ? S.top : c.siren ? 12 : S.len > 8 ? 6.6 : 7.5 + (c.id % 5) * 0.4, want = Math.min(cap, Math.sqrt(Math.max(0, 7 * (gap - 0.15)))), dv = Math.min(S.go * DT, Math.max(-7.5 * DT, want - c.v)); c.brake = dv < -0.15 || c.v < 0.3; c.v = Math.max(0, c.v + dv); const m = Math.min(c.v * DT, Math.max(0, gap)); if (m < c.v * DT) c.v = m / DT; c.roll += m; c.idle = c.v < 0.05 ? c.idle + DT : 0;
      c.blink = T && T.side !== 'straight' && (inTurn || len - c.s < 26) ? (T.side === 'right' ? 1 : -1) : 0; if (inTurn) c.turn += m; else { c.s += m; if (T && c.s >= len) { c.turn = c.s - len; c.s = len; } }
    }
    for (let l = 0; l < queue.length; l++) { const q = queue[l]; for (let k = 0; k < q.length; k++) { const c = q[k]; if (c.turn < 0 || c.turn < turns[c.next].len) continue; q.splice(k--, 1); const T = turns[c.next]; c.s = c.turn - T.len; c.turn = -1; c.prev = T.id; left[l] = c; c.lane = T.to; queue[T.to].push(c); if (c.route) { c.route.leg = (c.route.leg + 1) % c.route.bus.lanes.length; c.route.done = false; c.route.hold = 0; } c.next = c.route ? c.route.bus.turns[c.route.leg] : pick(c.kind, T.to); } }
    for (const [n, box] of boxes) { const keep = box.filter((o) => o.c.lane === turns[o.t].from || (o.c.lane === turns[o.t].to && o.c.prev === o.t && o.c.s < tail(o.c))); if (keep.length) boxes.set(n, keep); else boxes.delete(n); }
    for (const c of fleet) pose(c);
  }
  return { fleet, step };
}
