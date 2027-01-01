// Bộ giả lập tạm để có trạng thái mà vẽ: người đi từ cửa nhà này sang cửa nhà kia theo lưới đi bộ của bản đồ, chờ đèn, vào đúng chỗ ngồi, chỗ nằm trong nhà; xe chạy theo làn, dừng đèn đỏ, giữ khoảng cách.
// Thuần, không đụng DOM. Người gửi CẢ CHẶNG (điểm gãy kèm giờ) nên tua nhanh mấy lần vẫn vẽ đúng chỗ; xe gửi ảnh chụp 5 lần một giây. Bản đồ đổi lúc đang chạy thì chỉ cần đọc lại, không phải dựng lại.
import { rng } from '@hub/core/math.ts';
import { createDrive } from './drive.ts';
import { along as onPath, dist, near, offset, sub } from './map/geo.ts';
import { laneOn, spotOn, turnOn, walkOn } from './map/live.ts';
import type { Building, CityMap, Door, Vec } from './map/types.ts';

export const INSIDE = 0, WALKING = 1, PLACED = 2, CURB = 0.14;
/** tên động tác, thứ tự là số gửi sang bên vẽ */
export const ACTS = ['walk', 'idle', 'talk', 'sit', 'sleep', 'work', 'eat', 'treat', 'pray', 'cheer', 'wave', 'argue', 'dance', 'nod', 'run', 'drink', 'toast', 'study', 'desk', 'serve', 'shop', 'machine', 'patient', 'hurt', 'mourn', 'wait', 'praySit', 'clap', 'protest', 'hose', 'litter', 'bear', 'nap', 'cook', 'wash', 'tend', 'teach', 'hook', 'support', 'helped', 'carry', 'ride'] as const;
const ACT = Object.fromEntries(ACTS.map((k, i) => [k, i])) as Record<(typeof ACTS)[number], number>;
export interface Person { id: number; home: number; bed: number; state: number; act: number; /** nằm cao hơn mặt đất bấy nhiêu mét, khi được khiêng */ lift?: number; /** đang được ai dìu: hai người bước chung nhịp */ pair?: number; /** giờ bước qua cửa; giờ ra khỏi cửa là `until` */ since: number; /** nhà đang ở trong, -1 là ngoài đường */ inside: number; /** chỗ trên bản đồ, -1 là không */ spot: number; goal: number; until: number; speed: number; side: number; age: number;
  /** chặng đang đi: x, z, giờ tới, độ cao của từng điểm gãy */ path: Float64Array; n: number; at: number; x: number; z: number; yaw: number; bit: number }
export interface Car { id: number; kind: number; paint: number; lane: number; turn: number; next: number; s: number; v: number; x: number; z: number; yaw: number; px: number; pz: number; pyaw: number; pv: number; brake: boolean; siren: boolean }
const CYCLE = 30, GREEN = 12, DT = 0.2, CARLEN = 6.4, STRIDE = 4;

/** bit đèn của một chỗ trong nhà: chung cư theo căn, nhà khác theo tầng; nửa sau là phòng ngủ, bếp */
  export const windowBit = (map: CityMap, b: Building, spot: number): number => { const s = map.spots[spot], R = map.rooms[s.room], back = s.at[1] > b.d - 3.6 ? 1 : 0; if (b.kind === 'flats' && b.homes.length < b.floors) { const n = (b.w - 2.1) / 2 > 4.6 ? 2 : 1; return Math.min(47, 2 * (n * R.floor + (n > 1 && s.at[0] > 0 ? 1 : 0)) + (R.kind === 'bed' ? 1 : 0)); } /* bản đồ mẫu cũ: cả nhà một hộ */ if (b.kind === 'flats' && s.home >= 0) return Math.min(47, 2 * b.homes.indexOf(s.home) + (R.kind === 'bed' ? 1 : 0)); return Math.min(47, 2 * R.floor + back); };
/** ngồi, nằm hay đứng ở chỗ này thì làm động tác nào */
/** Dáng ở một chỗ có thật. `does`: việc lõi nói người ấy đang làm, trống là không biết. Ngồi bàn ăn ở nhà cả buổi thì không cầm thìa cả buổi. */
export const poseAct = (map: CityMap, spot: number, does = ''): number => { const s = map.spots[spot], u = s.use;
  if (s.pose === 'lie') return u === 'heal' || does === 'patient' ? ACT.patient : ACT.sleep;
  if (s.pose === 'sit') return does === 'sleep' ? ACT.nap : u === 'eat' ? (!does || does === 'eat' || does === 'date' || does === 'feast' ? ACT.eat : does === 'drink' ? ACT.drink : does === 'study' ? ACT.study : ACT.sit) : u === 'drink' ? (!does || does === 'drink' || does === 'date' ? ACT.drink : does === 'eat' ? ACT.eat : ACT.sit) : u === 'learn' ? ACT.study : u === 'pray' ? ACT.praySit : u === 'work' && s.item >= 0 && map.items[s.item].model === 'desk' ? ACT.desk : ACT.sit;
  return u === 'serve' || u === 'cook' || u === 'wash' || u === 'teach' ? ACT[u] : u === 'treat' ? ACT.tend : u === 'work' ? ACT.machine : u === 'buy' ? (does && does !== 'shop' ? ACT.idle : ACT.shop) : u === 'lead' ? ACT.talk : u === 'pray' ? ACT.pray : ACT.idle; };

export function createSim(map: CityMap, people: number, cars: number, seed = 9, out = 0.5, /** đêm: bao nhiêu phần người ở nhà đã ngủ; 0 là ban ngày */ night = 0, focus: Vec = [0, 0], /** xe cỡ thật, nhường người ở vạch, chỗ đứng không trùng nhau (`looks`) */ real = false) {
  const busy = new Map<number, [number, number][]>(), crossed: [number, number, number][] = [], stand = new Map<string, number>(), /** đã có mấy người nhận chỗ chờ ở vạch này, chiều này, lượt đèn này */ waits = new Map<string, number>();
  const r = rng(seed), { nodes, edges } = map; let time = 0, carTime = 0; const taken = new Set<number>(), behind = new Map<number, number>(), changes: [house: number, bit: number, on: boolean][] = [];
  const alive = () => map.buildings.filter((b) => !b.gone && !(b.work && !b.work.floors));

  // ── đèn đỏ: mỗi ngã rẽ chia đường theo hai hướng, thay phiên ──
  const group = (n: number, e: number) => { const d = (i: number) => { const E = edges[i], a = nodes[n].at, p = E.a === n ? E.path[1] : E.path[E.path.length - 2]; return Math.atan2(p[1] - a[1], p[0] - a[0]); }, base = d(nodes[n].edges.find((i) => edges[i].open) ?? e); return Math.abs(Math.sin(d(e) - base)) > 0.7 ? 1 : 0; };
  const ways = (n: number) => nodes[n].edges.reduce((k, i) => k + (edges[i].open && edges[i].cars ? 1 : 0), 0);
  /** hướng nào xanh cho xe: 0, 1; -1 đỏ cả */
  const light = (n: number, t: number) => { const p = (((t + ((n * 7) % 11) * 2.7) % CYCLE) + CYCLE) % CYCLE; return p < GREEN ? 0 : p >= CYCLE / 2 && p < CYCLE / 2 + GREEN ? 1 : -1; };
  const crossAt = (n: number, e: number, t: number) => { if (ways(n) < 3) { if (!real) return t; /* vạch không đèn: người qua theo tốp 8 giây rồi nhường 8 giây, không thì phố đông xe đứng mãi */ const h = (((t + n * 3.1) % 16) + 16) % 16; return h < 8 ? t : t + 16 - h; } const p = (((t + ((n * 7) % 11) * 2.7) % CYCLE) + CYCLE) % CYCLE, from = group(n, e) ? 0 : CYCLE / 2, w = (p - from + CYCLE) % CYCLE; return w < 5.5 ? t : t + CYCLE - w; };

  // ── tìm đường trên lưới đi bộ ──
  const cost = new Float64Array(map.walkNodes.length), from = new Int32Array(map.walkNodes.length), mark = new Int32Array(map.walkNodes.length); let round = 0; const heap: [number, number][] = [];
  const push = (k: number, n: number) => { heap.push([k, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ; ) { const l = i * 2 + 1, q = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  interface End { walk: number; s: number; at: Vec }
  function find(a: End, b: End): number[] | null {
    if (a.walk === b.walk) return []; round++; heap.length = 0; const A = map.walks[a.walk], B = map.walks[b.walk], goal = b.at, put = (n: number, c: number, w: number) => { if (mark[n] === round && cost[n] <= c) return; mark[n] = round; cost[n] = c; from[n] = w; push(c + dist(map.walkNodes[n].at, goal), n); }; put(A.a, a.s, -1); put(A.b, A.len - a.s, -1); let best = 1e18, end = -1;
    while (heap.length) { const [k, n] = pop(); if (k >= best) break; if (k > cost[n] + dist(map.walkNodes[n].at, goal) + 1e-6) continue; const tail = n === B.a ? b.s : n === B.b ? B.len - b.s : -1; if (tail >= 0 && cost[n] + tail < best) { best = cost[n] + tail; end = n; } for (const i of map.walkNodes[n].walks) { const w = map.walks[i]; if (!walkOn(map, w)) continue; put(w.a === n ? w.b : w.a, cost[n] + w.len + (w.kind === 'cross' ? 6 : 0), i); } }
    if (end < 0) return null; const chain: number[] = [end]; for (let n = end; from[n] >= 0; ) { const w = map.walks[from[n]]; chain.push(from[n]); n = w.a === n ? w.b : w.a; chain.push(n); } return chain.reverse();
  }
  // ── người ──
  const buf: number[] = [];
  /** chặng từ `a` tới `b`; `head`, `tail`: điểm trước và sau (ngưỡng cửa, ghế ngoài trời) */
  function route(p: Person, a: End, b: End, head: Vec | null, tail: Vec | null, t: number): boolean {
    const way = find(a, b); if (!way) return false; buf.length = crossed.length = 0; const v = p.speed, go = (q: Vec, y: number) => { const k = buf.length, x = q[0], z = -q[1]; if (k) { const d = Math.hypot(x - buf[k - 4], z - buf[k - 3]); if (d < 0.04) return; t += d / v; } buf.push(x, z, t, y); }, off = real ? -0.2 - ((p.id * 0.618) % 1) * 0.7 : -0.3 - p.side;
    if (head) go(head, CURB); const cut = (path: readonly Vec[], s0: number, s1: number) => { const L: Vec[] = [onPath(path, s0)], rev = s1 < s0; let run = 0; const mid: { s: number; q: Vec }[] = []; for (let i = 0; i + 1 < path.length; i++) { run += dist(path[i], path[i + 1]); if (i + 2 < path.length) mid.push({ s: run, q: path[i + 1] }); } for (const m of rev ? mid.reverse() : mid) if ((m.s - s0) * (m.s - s1) < 0) L.push(m.q); L.push(onPath(path, s1)); return L; };
    const walk = (i: number, s0: number, s1: number) => { const w = map.walks[i]; if (Math.abs(s1 - s0) < 0.1) return; const /** vỉa hẹp thì nép vào trong, đừng đi lấn xuống lòng đường */ tight = real && w.edge >= 0 && w.kind !== 'cross' ? Math.min(1, Math.max(0, edges[w.edge].walk / 2 - 0.4) / 0.9) : 1, l = offset(cut(w.path, s0, s1), w.kind === 'cross' ? off * 0.8 : off * tight); if (w.kind !== 'cross') { for (const q of l) go(q, CURB); return; }
      if (real) { // mỗi người một chỗ: ba hàng dọc bên phải vạch, hàng ngang lùi dần từ mép vỉa, qua đường vẫn giữ hàng của mình
        const P = cut(w.path, s0, s1), g = crossAt(w.node, w.edge, t + dist(P[0], [buf[buf.length - 4] ?? P[0][0], -(buf[buf.length - 3] ?? -P[0][1])]) / v), key = `${i}:${s0 < s1 ? 1 : 0}:${Math.round(g / 4)}`, n = waits.get(key) ?? 0; if (waits.size > 4000) waits.clear(); waits.set(key, n + 1);
        const q = offset(P, -0.22 - (n % 3) * 0.48), end = q[q.length - 1], L = dist(q[0], end), m = Math.max(0.1, (L - edges[w.edge].road) / 2), at = (k: number): Vec => [q[0][0] + ((end[0] - q[0][0]) * k) / L, q[0][1] + ((end[1] - q[0][1]) * k) / L]; go(at(Math.max(-1.2, m - 0.65 - (Math.floor(n / 3) % 4) * 0.6)), CURB);
        const from_ = Math.max(t, g); crossed.push([i, from_, 0]); if (from_ > t + 0.05) { const k = buf.length; buf.push(buf[k - 4], buf[k - 3], from_, CURB); t = from_; } if (L > 1) { go(at(m - 0.05), CURB); go(at(m + 0.2), 0.01); go(at(L - m - 0.2), 0.01); go(at(L - m + 0.05), CURB); } go(end, CURB); crossed[crossed.length - 1][2] = t; return; }
      go(l[0], CURB); const g = crossAt(w.node, w.edge, t); crossed.push([i, g, 0]); if (g > t + 0.05) { buf.push(l[0][0], -l[0][1], g, CURB); t = g; } const e = edges[w.edge], z = l[l.length - 1], L = dist(l[0], z), m = Math.max(0.1, (L - e.road) / 2), at = (k: number): Vec => [l[0][0] + ((z[0] - l[0][0]) * k) / L, l[0][1] + ((z[1] - l[0][1]) * k) / L]; if (L > 1) { go(at(m - 0.05), CURB); go(at(m + 0.2), 0.01); go(at(L - m - 0.2), 0.01); go(at(L - m + 0.05), CURB); } go(z, CURB); crossed[crossed.length - 1][2] = t; };
    if (!way.length) walk(a.walk, a.s, b.s); else { const A = map.walks[a.walk], B = map.walks[b.walk]; walk(a.walk, a.s, way[0] === A.a ? 0 : A.len); for (let i = 1; i < way.length; i += 2) { const w = map.walks[way[i]], f = w.a === way[i - 1] && (w.a !== w.b); walk(way[i], f ? 0 : w.len, f ? w.len : 0); } walk(b.walk, way[way.length - 1] === B.a ? 0 : B.len, b.s); }
    if (tail) go(tail, CURB); if (buf.length < 8) return false; if (real) for (const [w, g, e] of crossed) { const L = busy.get(w); if (L) L.push([g, e]); else busy.set(w, [[g, e]]); } p.path = Float64Array.from(buf); p.n = buf.length / 4; p.at = 0; p.state = WALKING; return true;
  }
  const doorEnd = (d: Door): End => ({ walk: d.walk, s: d.s, at: d.out });
  /** bản đồ cảng: đèn theo phòng, số là thứ tự phòng trong nhà */ const rooms = map.buildings[0]?.rise !== undefined, bitOf = (b: Building, spot: number) => (rooms ? b.rooms.indexOf(map.spots[spot].room) : windowBit(map, b, spot));
  /** phòng khách của một hộ */ const parlor = (h: number, b: Building) => { const s = map.homes[h].spots.map((i) => map.spots[i].room).find((q) => map.rooms[q].kind === 'living'); return s === undefined ? -1 : b.rooms.indexOf(s); };
  const lit = (b: number, bit: number, d: number) => { const k = b * 4096 + bit, n = (behind.get(k) ?? 0) + d; behind.set(k, n); if ((n === 0 && d < 0) || (n === 1 && d > 0)) changes.push([b, bit, n > 0]); };
  /** người còn thức ở nhà thì sáng phòng đang ở và phòng khách */ const show = (p: Person, d: number) => { if (p.bit < 0) return; lit(p.inside, p.bit, d); if (night && p.inside === map.homes[p.home].building) { if (rooms) { const q = parlor(p.home, map.buildings[p.inside]); if (q >= 0 && q !== p.bit) lit(p.inside, q, d); } else if (p.bit % 2) lit(p.inside, p.bit - 1, d); } };
  const actOf = (spot: number) => poseAct(map, spot);
  function enter(p: Person, b: number, spot: number, t = -1e9): void { p.since = t; p.state = INSIDE; p.inside = b; p.spot = spot; if (spot >= 0) { taken.add(spot); p.act = actOf(spot); p.bit = p.act === ACT.sleep && night ? -1 : bitOf(map.buildings[b], spot); } else { p.bit = -1; p.act = ACT.idle; } show(p, 1); }
  function leave(p: Person): void { if (p.inside >= 0) show(p, -1); if (p.spot >= 0) taken.delete(p.spot); p.bit = p.spot = -1; }
  const seatIn = (b: Building, p: Person) => { if (b.id === map.homes[p.home].building) { const H = map.homes[p.home]; if (r() < night) return p.bed; const l = H.spots.filter((i) => !taken.has(i) && map.spots[i].pose !== 'lie' && spotOn(map, map.spots[i])); return l.length ? l[Math.floor(r() * l.length)] : p.bed; } const pub = b.spots.filter((i) => map.spots[i].home < 0); for (let k = 0; k < 8 && pub.length; k++) { const i = pub[Math.floor(r() * pub.length)]; if (!taken.has(i) && spotOn(map, map.spots[i])) return i; } return -1; };
  const plazas = map.walkNodes.filter((n) => n.walks.some((w) => map.walks[w].kind === 'plaza' || (map.walks[w].kind === 'path' && map.blocks[map.walks[w].block]?.zone === 'park')));
  function depart(p: Person, t: number): void {
    const here = p.inside >= 0 ? map.buildings[p.inside] : null, A: End = here ? doorEnd(map.doors[here.doors[0]]) : { walk: p.goal, s: map.walks[p.goal]?.len ?? 0, at: [p.x, -p.z] }, head: Vec | null = here ? map.doors[here.doors[0]].at : [p.x, -p.z]; leave(p);
    if (!here) { const n = plazas.find((q) => q.walks.includes(p.goal)) ?? plazas[0]; if (n) { A.walk = n.walks[0]; A.s = map.walks[n.walks[0]].a === n.id ? 0 : map.walks[n.walks[0]].len; } }
    for (let k = 0; k < 6; k++) {
      if (plazas.length && r() < 0.24) { // tụm lại nói chuyện, đứng xem ở quảng trường, công viên
        let n = plazas[Math.floor(r() * plazas.length)]; for (let q = 0; q < 2; q++) { const o = plazas[Math.floor(r() * plazas.length)]; if (dist(o.at, A.at) < dist(n.at, A.at)) n = o; } if (!n.walks.length) continue; const w = n.walks.find((i) => walkOn(map, map.walks[i])); if (w === undefined) continue; const g = Math.floor(r() * 6), a = g * 1.047 + n.id, R = 3.4 + (g % 3) * 2.2, c: Vec = [n.at[0] + Math.cos(a) * R, n.at[1] + Math.sin(a) * R], q0 = r() * 6.283, key = `${n.id}:${g}`, slot = stand.get(key) ?? 0, /** mỗi người một chỗ quanh vòng, hết vòng trong thì ra vòng ngoài */ q = real ? (slot % 16 < 5 ? slot * 1.2566 : slot * 0.5712 + 0.3) : q0, ro = real ? (slot % 16 < 5 ? 0.72 : 1.5) : 0.72, at: Vec = [c[0] + Math.cos(q) * ro, c[1] + Math.sin(q) * ro]; if (real) { if (edges.some((e) => e.open && near(at, e.path).d < e.road / 2 + 0.4)) continue; /* nhóm đứng tràn xuống lòng đường */ stand.set(key, slot + 1); } const W = map.walks[w]; if (!route(p, A, { walk: w, s: W.a === n.id ? 0 : W.len, at: n.at }, head, at, t)) continue; p.inside = -2; p.goal = w; p.act = r() < 0.6 ? ACT.talk : r() < 0.6 ? ACT.idle : ACT.wave; p.yaw = Math.atan2(c[0] - at[0], -(c[1] - at[1])); return; }
      const all = alive(); let B = all[Math.floor(r() * all.length)]; const home = map.buildings[map.homes[p.home].building]; if (r() < 0.35 && !home.gone) B = home; else for (let q = 0; q < 3; q++) { const o = all[Math.floor(r() * all.length)]; if (dist(o.at, A.at) + r() * 60 < dist(B.at, A.at)) B = o; } if (here && B.id === here.id) continue; const D = map.doors[B.doors[0]]; if (!D) continue; if (!route(p, A, doorEnd(D), head, D.at, t)) continue; p.inside = -1; p.goal = B.id; p.act = -1; return;
    }
    p.state = PLACED; p.act = ACT.idle; p.until = t + 20; if (here) { p.x = here.at[0]; p.z = -here.at[1]; p.inside = here.id; p.state = INSIDE; }
  }
  const step = (t: number) => { for (const p of folk) for (let g = 0; g < 10; g++) { if (p.state === WALKING) { const end = p.path[p.n * 4 - 2]; if (t < end) break; p.x = p.path[p.n * 4 - 4]; p.z = p.path[p.n * 4 - 3]; if (p.act >= 0) { p.state = PLACED; p.until = end + 15 + r() * 60; } else { const b = map.buildings[p.goal]; enter(p, b.id, b.gone ? -1 : seatIn(b, p), end); p.until = end + (r() < out ? 10 + r() * 40 : 80 + r() * 300) + (p.spot < 0 ? 0 : (2 * map.spots[p.spot].walk) / (p.speed * HOME)); } } else if (t >= p.until) depart(p, p.until); else break; } };
  const beds = map.homes.filter((h) => !h.gone && !map.buildings[h.building].gone).flatMap((h) => h.beds.map((bed) => ({ h: h.id, bed }))); for (let i = beds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [beds[i], beds[j]] = [beds[j], beds[i]]; }
  const folk: Person[] = Array.from({ length: people }, (_, id) => { const q = beds[id % beds.length], b = map.buildings[map.homes[q.h].building], p: Person = { id, home: q.h, bed: q.bed, state: INSIDE, act: 0, since: -1e9, inside: b.id, spot: -1, goal: -1, until: 0, /* người thật đi bộ 1,2 tới 1,6 m/s */ speed: real ? 1.2 + r() * 0.4 : 1.75 + r() * 0.55, side: r() * 0.45, age: r() < 0.18 ? 9 : r() < 0.15 ? 70 : 30, path: new Float64Array(0), n: 0, at: 0, x: b.at[0], z: -b.at[1], yaw: 0, bit: -1 }; if (p.age === 9) p.speed *= 0.85; if (real && p.age === 70) p.speed *= 0.6; if (id >= beds.length) p.bed = -1;
    if (r() < out) { enter(p, b.id, -1); p.until = -r() * 160; } else { const all = r() < (night ? 0.85 : 0.4) ? [b] : alive(), B = all[Math.floor(r() * all.length)]; enter(p, B.id, seatIn(B, p)); p.until = 60 + r() * 500; } return p; });
  step(0);

  // ── xe ──
  const laneLen = (i: number) => map.lanes[i].len, queue: Car[][] = map.lanes.map(() => []), drive = real ? createDrive(map, cars, r, focus, light, group, ways, busy, DT) : null, fleet: Car[] = drive ? drive.fleet : [];
  const pick = (l: number) => { const o = map.lanes[l].turns.filter((t) => turnOn(map, map.turns[t])); if (!o.length) return -1; const s = o.filter((t) => map.turns[t].side === 'straight'); return s.length && r() < 0.6 ? s[Math.floor(r() * s.length)] : o[Math.floor(r() * o.length)]; };
  const pose = (c: Car) => { const path = c.turn >= 0 ? map.turns[c.next].path : map.lanes[c.lane].path, s = c.turn >= 0 ? c.turn : c.s, a = onPath(path, Math.max(0, s - 1.1)), b = onPath(path, s + 1.1), p = onPath(path, s), d = sub(b, a); c.x = p[0]; c.z = -p[1]; if (d[0] || d[1]) c.yaw = Math.atan2(d[0], -d[1]); };
  if (!drive) { const L = map.lanes.filter((l) => laneOn(map, l) && l.len > 9 && edges[l.edge].cls !== 'alley'), near = L.filter((l) => dist(l.path[0], focus) < 110), KIND = [0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 6, 7, 8, 9]; for (let id = 0, k = 0; id < cars && k < cars * 40 && L.length; k++) { const from_ = near.length && r() < 0.25 ? near : L, l = from_[Math.floor(r() * from_.length)], s = 2 + r() * (l.len - 4); if (queue[l.id].some((c) => Math.abs(c.s - s) < CARLEN)) continue; const kind = KIND[Math.floor(r() * KIND.length)], c: Car = { id: id++, kind, paint: r(), lane: l.id, turn: -1, next: pick(l.id), s, v: 5, x: 0, z: 0, yaw: 0, px: 0, pz: 0, pyaw: 0, pv: 5, brake: false, siren: kind > 6 && r() < 0.4 }; queue[l.id].push(c); queue[l.id].sort((a, b) => b.s - a.s); fleet.push(c); pose(c); c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; } }
  function stepCars(t: number): void {
    for (const c of fleet) { c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.pv = c.v; } while (queue.length < map.lanes.length) queue.push([]);
    for (let l = 0; l < queue.length; l++) for (let k = 0; k < queue[l].length; k++) {
      const c = queue[l][k], lead = queue[l][k - 1], L = map.lanes[l], len = laneLen(l); let gap = 60; if (c.next < 0 || !turnOn(map, map.turns[c.next])) { if (c.turn < 0) c.next = pick(l); } const T = c.next >= 0 ? map.turns[c.next] : null, Q = T ? queue[T.to] : null, tail = Q?.[Q.length - 1];
      if (c.turn >= 0 && T) { if (tail && tail !== c) gap = Math.min(gap, T.len - c.turn + tail.s - CARLEN); if (lead && lead.turn >= 0 && lead.next === c.next) gap = Math.min(gap, lead.turn - c.turn - CARLEN); }
      else { if (lead) gap = Math.min(gap, (lead.turn >= 0 ? len + lead.turn : lead.s) - c.s - CARLEN); const n = T?.node ?? -1, go = !!T && (c.siren || ways(n) < 3 || light(n, t) === group(n, L.edge)), full = tail !== undefined && tail.s < CARLEN + 1; if (!go || full) gap = Math.min(gap, len - c.s - 0.6); }
      const want = Math.min(c.siren ? 12 : 7.5 + (c.id % 5) * 0.4, c.turn >= 0 && T!.side !== 'straight' ? 4.6 : 99, Math.sqrt(Math.max(0, 8 * (gap - 0.4)))), dv = Math.min(2.6 * DT, Math.max(-7 * DT, want - c.v)); c.brake = dv < -0.15 || c.v < 0.3; c.v = Math.max(0, c.v + dv); const s = Math.min(c.v * DT, Math.max(0, gap)); if (c.turn >= 0) c.turn += s; else { c.s += s; if (c.s >= len - 0.05 && T) { c.turn = Math.max(0, c.s - len); c.s = len; } }
    }
    for (const q of queue) while (q.length && q[0].turn >= 0 && q[0].turn >= map.turns[q[0].next].len) { const c = q.shift()!, T = map.turns[c.next]; c.s = c.turn - T.len; c.turn = -1; c.lane = T.to; queue[T.to].push(c); c.next = pick(T.to); }
    for (const c of fleet) pose(c);
  }
  return {
    map, folk, fleet, real, get time() { return time; }, get carTime() { return carTime; }, DT,
    /** cho `n` người vào ngồi sẵn trong một công trình, để xem công trình lúc đông */ seat(b: number, n: number) { for (const p of folk) { if (n <= 0) break; if (p.state !== INSIDE || p.inside === b) continue; const s = seatIn(map.buildings[b], p); if (s < 0) continue; leave(p); enter(p, b, s); p.until = time + 40 + r() * 500; n--; } },
    /** cửa sổ vừa đổi từ lần hỏi trước */ takeLights() { return changes.splice(0); },
    run(t: number) { let n = 0; while (carTime < t && n++ < 60) { if (drive) drive.step(carTime); else stepCars(carTime); carTime += DT; } if (carTime < t) carTime = t + DT; time = t; step(t); },
  };
}
export type Sim = ReturnType<typeof createSim>;
/** trong nhà đi chậm hơn ngoài phố */ const HOME = 0.7;
/** Đang đi trong nhà theo cây lối đi của bản đồ (`Building.nav`): từ cửa vào chỗ, hay từ chỗ ra cửa. false: đã yên vị. `out`: x, y (hệ của nhà), độ cao, hướng, còn cách chỗ bao nhiêu mét */
export function within(map: CityMap, p: Person, t: number, out: Float64Array): boolean {
  const s = map.spots[p.spot], v = p.speed * HOME, went = (t - p.since) * v, left = (p.until - t) * v, back = left < went; if (!(s.walk > 0) || Math.min(went, left) >= s.walk) return false;
  const nav = map.buildings[s.building].nav; let rest = s.walk - Math.max(0, Math.min(went, left)), n = s.nav; out[4] = rest; while (n > 0 && nav[n].up > 0 && rest > nav[n].len) { rest -= nav[n].len; n = nav[n].up; } if (n <= 0) return false;
  const a = nav[n].at, b = nav[nav[n].up].at, k = Math.min(1, rest / nav[n].len); for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * k; const dx = a[0] - b[0], dy = a[1] - b[1]; if (dx || dy) out[3] = Math.atan2(back ? -dx : dx, back ? dy : -dy); return true;
}
/** vị trí người đang đi ở giờ t. `out`: x, z, hướng, đang bước (1) hay đang chờ (0), độ cao */
export function along(p: Person, t: number, out: Float64Array): void {
  const a = p.path, S = STRIDE; let k = p.at; while (k < p.n - 2 && a[(k + 1) * S + 2] <= t) k++; while (k > 0 && a[k * S + 2] > t) k--; p.at = k;
  const i = k * S, j = i + S, x0 = a[i], z0 = a[i + 1], t0 = a[i + 2], t1 = a[j + 2], u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1, dx = a[j] - x0, dz = a[j + 1] - z0, moving = dx * dx + dz * dz > 1e-4;
  out[0] = x0 + dx * u; out[1] = z0 + dz * u; out[3] = moving ? 1 : 0; out[4] = a[i + 3] + (a[j + 3] - a[i + 3]) * u; if (moving) out[2] = Math.atan2(dx, dz); else { const q = Math.min(k + 1, p.n - 2) * S; out[2] = Math.atan2(a[q + S] - a[q], a[q + S + 1] - a[q + 1]); }
}
