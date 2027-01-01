// Người trên màn hình, dựng lại từ gói của lõi. Không ai tự đi: mọi quãng đường, giờ giấc, chỗ ngồi đều do gói quyết định.
// Phần vẽ chỉ được dịch người trong nửa mét: đi về bên phải vỉa hè, đi cùng nhau thì sánh đôi, đứng ở một hiện trường thì tản quanh điểm đó.
import { M, ACTS as DOES, readGo, readIndoor } from '../../../sim/core/feed.ts';
import { posIn, type Way } from '../../../sim/core/inside.ts';
import type { CityMap as Core, Indoor, Vec } from '../../../sim/core/types.ts';
import type { CityMap } from '../map/types.ts';
import { offset } from '../map/geo.ts';
import { ACTS, CURB, INSIDE, PLACED, WALKING, poseAct, windowBit, type Person } from '../sim.ts';
import type { Help, Note, Open, PlaceInfo, Scene, Who } from './types.ts';

/** trong xe, hay không còn trong thành phố */ export const HIDDEN = -3;
export interface Live extends Person { who: number; place: number; does: number; step: Indoor | null; /** sắp ra khỏi cửa lúc này */ leave: number; /** xe đang hoặc sắp ngồi, -1 là không; lên lúc `board`, xuống lúc `alight` */ ride: number; board: number; alight: number; path2: Float64Array | null; way: Way | null; scene: number; unit: number; /** tránh mọi người đứng trùng nhau quanh một điểm */ slot: number; /** đi hết đoạn đang đi thì làm gì, quay mặt về đâu */ then: [act: number, yaw: number] | null; /** đang bước nhanh từ chỗ đứng tới đường của lõi, tới giờ này thì khớp */ meet: number; /** lõi nói đã tới nơi mà xe trên hình còn đang chạy: máy quay đi theo xe này tới khi nó tới; `tailAt`: giờ lõi nói đã tới */ tail: number; tailAt: number; /** xe còn đang lao tới chỗ đâm: khi nào tới thì mới bước ra đứng đây */ hop: [x: number, z: number, act: number] | null }
/** gói `go` đã đọc, để phần xe dùng chung */
export interface Trip { id: number; t: number; t0: number; t1: number; ride: boolean; /** số hiệu xe trên màn hình */ car: number; unit: number; seg: number[]; s0: number; s1: number; len: number; who: number[]; note: Extract<Note, { k: 'unit' }> | null }

/** phần bản đồ mà các hàm vị trí của lõi cần, dựng từ bản đồ đang vẽ. Hai bên cùng một bộ sinh nên trùng số hiệu */
export function coreMap(A: CityMap): Core {
  const q = (x: number) => Math.round(x * 16) / 16, net = (path: readonly (readonly Vec[])[], len: number[], road: number[]) => ({ n: 0, lane: false, path: path as Vec[][], len: len.map(q), road, a: [], b: [], arc: [], dist: new Float64Array(0), next: new Int32Array(0) });
  return { era: A.era, seed: A.seed, blocked: [], onEdge: [], node: A.spots.map((s) => s.nav), walk: net(A.walks.map((w) => w.path), A.walks.map((w) => w.len), A.walks.map((w) => w.edge)), ride: { ...net([...A.lanes.map((l) => l.path), ...A.turns.map((t) => t.path)], [...A.lanes.map((l) => l.len), ...A.turns.map((t) => t.len)], [...A.lanes.map((l) => l.edge), ...A.turns.map((t) => A.lanes[t.from].edge)]), n: A.lanes.length, lane: true },
    tree: A.buildings.map((b) => { const deep: number[] = []; b.nav.forEach((n, i) => deep.push(i ? deep[n.up] + n.len : 0)); return { up: b.nav.map((n) => n.up), len: b.nav.map((n) => n.len), deep }; }) };
}

export function createFolk(map: CityMap, core: Core, count: number, carBase: number, /** bật tắt cửa sổ */ light: (b: number, bit: number, on: boolean) => void, /** xe này đang ở đâu trên màn hình */ carAt: (slot: number) => [number, number] | null, /** xe này còn cách chỗ tới mấy mét */ left: (slot: number) => number, /** xe này sắp đâm, chưa tới chỗ */ rushing: (slot: number) => boolean) {
  const folk: Live[] = Array.from({ length: count }, (_, id): Live => ({ id, who: -1, home: -1, bed: -1, state: INSIDE, act: 0, since: 0, inside: HIDDEN, spot: -1, goal: -1, until: 0, speed: 1.4, side: 0, age: 30, path: new Float64Array(0), n: 0, at: 0, x: 0, z: 0, yaw: 0, bit: -1, place: -1, does: -1, step: null, leave: Infinity, ride: -1, board: Infinity, alight: Infinity, path2: null, way: null, scene: -1, unit: -1, slot: 0, then: null, meet: -1, tail: -1, tailAt: 0, hop: null }));
  const slotOf = new Map<number, number>(), spare: number[] = [], places: PlaceInfo[] = [], scenes = new Map<number, Scene>(), notesOf = new Map<number, Extract<Note, { k: 'unit' }>>(), behind = new Map<number, number>(), standing = new Map<string, number>(); let clock = 0, S = 30; /** kiểu dáng của chỗ dự phòng */ let looks: { sex: number[]; age: number[] } = { sex: [], age: [] };
  const ACT = (k: (typeof ACTS)[number]) => ACTS.indexOf(k);
  const of = (who: number): Live | null => { const s = slotOf.get(who); return s === undefined ? null : folk[s]; };
  const lamp = (p: Live, on: number) => { if (p.bit < 0) return; const k = p.inside * 64 + p.bit, n = (behind.get(k) ?? 0) + on; behind.set(k, n); if ((n === 0 && on < 0) || (n === 1 && on > 0)) light(p.inside, p.bit, n > 0); };
  const dark = (p: Live) => { lamp(p, -1); p.bit = -1; p.hop = null; };
  /** chỗ thứ mấy quanh một điểm: vòng trong bốn người, rồi vòng ngoài. `r`: vòng trong rộng bao nhiêu */
  const around = (x: number, z: number, key: string, r: number): [number, number] => { const n = standing.get(key) ?? 0; standing.set(key, n + 1); const ring = n < 4 ? 0 : 1 + Math.floor((n - 4) / 9), a = n < 4 ? n * 1.571 + 0.5 : (n - 4) * 0.698 + ring * 0.35; return [x + Math.cos(a) * r * (1 + ring), z + Math.sin(a) * r * (1 + ring)]; };
  /** công viên, quảng trường: lõi chỉ có một điểm cho cả khu. Mỗi người giữ một chỗ riêng quanh điểm đó, cách nhau hơn một mét, cho tới lúc đi */
  const taken = new Map<number, number[]>(), claim = (P: PlaceInfo, who: number): [number, number] => { const l = taken.get(P.id) ?? []; taken.set(P.id, l); let k = l.indexOf(who); if (k < 0) { k = l.indexOf(-1); if (k < 0) k = l.length; l[k] = who; } const a = k * 2.39996, r = 1.15 * Math.sqrt(k + 0.7); return [P.x + Math.cos(a) * r, -P.y + Math.sin(a) * r]; }, release = (place: number, who: number) => { const l = taken.get(place), k = l ? l.indexOf(who) : -1; if (l && k >= 0) l[k] = -1; };
  const now = (p: Live, t: number): [number, number] | null => { if (p.state === PLACED) return [p.x, p.z]; if (p.state !== WALKING) return null; const a = p.path; let k = 0; while (k < p.n - 2 && a[(k + 1) * 4 + 2] <= t) k++; const i = k * 4, u = a[i + 6] > a[i + 2] ? Math.min(1, Math.max(0, (t - a[i + 2]) / (a[i + 6] - a[i + 2]))) : 1; return [a[i] + (a[i + 4] - a[i]) * u, a[i + 1] + (a[i + 5] - a[i + 1]) * u]; };
  const stop = (p: Live, x: number, z: number, act: number, yaw = p.yaw) => { p.state = PLACED; p.inside = -2; p.x = x; p.z = z; p.act = act; p.yaw = yaw; p.step = null; p.leave = Infinity; p.ride = -1; p.then = null; };

  // ── đường đi bộ của một người trong chuyến ──
  const crossed: [walk: number, from: number, to: number, dir: number][] = [];
  /** đi hết lộ trình vỉa hè: điểm gãy kèm giờ sim. `k`: người thứ mấy trong nhóm. Trả về [x, z, giờ, cao] nối tiếp */
  function walkPath(w: Way, k: number, id: number, own: number): Float64Array {
    const r = w.r, P: Vec[] = [r.a], at: number[] = [0], hi: number[] = [CURB], N = core.walk; let s = r.s0; const put = (q: Vec, d: number, y: number) => { const o = P[P.length - 1]; if (Math.hypot(q[0] - o[0], q[1] - o[1]) < 0.03) { hi[hi.length - 1] = Math.max(hi[hi.length - 1], y); return; } P.push(q); at.push(d); hi.push(y); };
    for (let i = 0; i < r.seg.length; i += 3) {
      const l = r.seg[i], a = r.seg[i + 1], b = r.seg[i + 2], path = N.path[l], up = b >= a, W = map.walks[l], cuts: [number, number][] = []; let run = 0; const L = Math.abs(b - a);
      const point = (d: number): Vec => { let e = d; for (let j = 0; j + 1 < path.length; j++) { const m = Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); if (e <= m || j + 2 === path.length) { const u = m ? Math.min(1, Math.max(0, e / m)) : 0; return [path[j][0] + (path[j + 1][0] - path[j][0]) * u, path[j][1] + (path[j + 1][1] - path[j][1]) * u]; } e -= m; } return path[0]; };
      for (let j = 0; j + 1 < path.length; j++) { run += Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); if (j + 2 < path.length) cuts.push([run, CURB]); }
      if (W.kind === 'cross' && W.edge >= 0) { const m = Math.max(0.1, (W.len - map.edges[W.edge].road) / 2); cuts.length = 0; cuts.push([m - 0.05, CURB], [m + 0.2, 0.01], [W.len - m - 0.2, 0.01], [W.len - m + 0.05, CURB]); if (L > 1) crossed.push([l, w.t0 + ((s - 0.5) / r.len) * (w.t1 - w.t0), w.t0 + ((s + L + 0.5) / r.len) * (w.t1 - w.t0), up ? 1 : -1]); }
      put(point(a), s, CURB); for (const [d, y] of up ? cuts : cuts.reverse()) if ((d - a) * (d - b) < 0) put(point(d), s + Math.abs(d - a), y); put(point(b), s + L, CURB); s += L;
    }
    put(r.b, r.len, CURB); if (P.length < 2) { P.push(r.b); at.push(r.len); hi.push(CURB); }
    // đi một mình thì hơi lệch phải; đi cùng nhau thì sánh đôi, người thứ ba trở đi theo sau
    const [side, lag] = own < 2 ? [-0.1 - ((id * 0.618) % 1) * 0.3, 0] : k > 2 ? [k % 2 ? 0.2 : -0.2, 0.24] : k > 1 ? [0, 0.28] : [k ? 0.27 : -0.27, own > 2 ? -0.1 : 0], Q = offset(P, side), out = new Float64Array(P.length * 4);
    for (let i = 0; i < P.length; i++) { const d = Math.hypot(Q[i][0] - P[i][0], Q[i][1] - P[i][1]), f = d > 0.33 ? 0.33 / d : 1, x = P[i][0] + (Q[i][0] - P[i][0]) * f, y = P[i][1] + (Q[i][1] - P[i][1]) * f, t = w.t0 + ((at[i] + (i && i < P.length - 1 ? Math.max(-at[i], Math.min(lag, r.len - at[i])) : 0)) / r.len) * (w.t1 - w.t0); out.set([x, -y, t, hi[i]], i * 4); }
    return out;
  }
  /** nối chỗ đang đứng vào đường đi, để không ai nhảy chỗ: bước nhanh hơn một chút trong vài mét đầu */
  function join(from: [number, number] | null, t: number, path: Float64Array): Float64Array {
    if (!from) return path; const n = path.length / 4, x = path[0], z = path[1], d = Math.hypot(from[0] - x, from[1] - z), t0 = path[2]; if (d < 0.05 || d > 25) return path; const meet = Math.min(Math.max(t0, t) + d * (S / 3), path[n * 4 - 2] - 0.01), rest: number[] = [from[0], from[1], Math.min(t, meet), CURB]; let k = 0; while (k < n - 1 && path[(k + 1) * 4 + 2] <= meet) k++;
    if (k < n - 1) { const i = k * 4, u = Math.min(1, Math.max(0, (meet - path[i + 2]) / (path[i + 6] - path[i + 2] || 1))); rest.push(path[i] + (path[i + 4] - path[i]) * u, path[i + 1] + (path[i + 5] - path[i + 1]) * u, Math.max(meet, path[i + 2]), path[i + 3] + (path[i + 7] - path[i + 3]) * u); for (let j = k + 1; j < n; j++) rest.push(path[j * 4], path[j * 4 + 1], path[j * 4 + 2], path[j * 4 + 3]); } else rest.push(path[n * 4 - 4], path[n * 4 - 3], Math.max(meet, t + 0.01), CURB);
    return Float64Array.from(rest);
  }
  const straight = (a: [number, number], b: [number, number], t0: number, t1: number) => Float64Array.from([a[0], a[1], t0, CURB, b[0], b[1], Math.max(t1, t0 + 0.01), CURB]);
  const setPath = (p: Live, path: Float64Array) => { p.path = path; p.n = path.length / 4; p.at = 0; };
  const lanePoint = (seg: number[], end: boolean): [number, number] => { const i = end ? seg.length - 3 : 0, path = core.ride.path[seg[i]]; let e = seg[i + (end ? 2 : 1)]; for (let j = 0; j + 1 < path.length; j++) { const m = Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); if (e <= m || j + 2 === path.length) { const u = m ? Math.min(1, e / m) : 0; return [path[j][0] + (path[j + 1][0] - path[j][0]) * u, -(path[j][1] + (path[j + 1][1] - path[j][1]) * u)]; } e -= m; } return [path[0][0], -path[0][1]]; };

  // ── từng gói ──
  function go(b: Int32Array, i: number, onTrip: (t: Trip) => void): void {
    const t = b[i + 1], id = b[i + 2], list = readGo(b, i), r = list[0].way.r, code = b[i + 5], isUnit = (code & 2) !== 0, note = notesOf.get(id) ?? null; notesOf.delete(id);
    const trip: Trip = { id, t, t0: b[i + 3], t1: b[i + 4], ride: r.net === 1, car: isUnit ? carBase + b[i + 6] : (code >>> 2) - 1, unit: isUnit ? b[i + 6] : -1, seg: r.seg, s0: r.s0, s1: r.s1, len: r.len, who: list.map((x) => x.who), note };
    crossed.length = 0;
    list.forEach(({ who, way }, k) => {
      const p = of(who); if (!p) return; const here = now(p, t), V = r.len / Math.max(1, way.t1 - way.t0); dark(p); p.place = -1; p.scene = -1; p.does = -1; p.spot = -1; p.way = way; p.then = null; p.unit = trip.unit; p.path2 = null; p.ride = -1; p.tail = -1; p.board = p.alight = Infinity; p.step = way.out; p.leave = way.out ? way.out.t1 : t;
      if (!trip.ride) setPath(p, walkPath(way, k, who, list.length));
      else { // ra xe, ngồi xe, xuống xe đi vào
        p.ride = trip.car; p.board = way.t0 + r.s0 / V; p.alight = way.t1 - r.s1 / V; const a = lanePoint(r.seg, false), e = lanePoint(r.seg, true), sit: [number, number] = trip.unit >= 0 && here ? carAt(trip.car) ?? a : a; setPath(p, straight([r.a[0] + (k % 2 ? 0.3 : -0.3) * +(k > 0), -r.a[1]], sit, way.t0, p.board)); p.path2 = straight(e, [r.b[0], -r.b[1]], p.alight, way.t1); }
      if (way.near) { const n = way.near; if (n.t1 > n.t0) { const h = Float64Array.from([n.xy[0], -n.xy[1], n.t0, CURB]), q = new Float64Array(p.path.length + 4); q.set(h); q.set(p.path, 4); q[6] = Math.max(q[6], n.t1); setPath(p, q); } }
      p.meet = -1; if (here && !way.out) { const q = join(here, t, p.path); if (q !== p.path) { p.meet = q[6]; setPath(p, q); } }
      if (way.out) { p.state = INSIDE; p.inside = way.out.b; p.act = ACT('idle'); } else p.state = WALKING;
      settle(p, t);
    });
    onTrip(trip);
  }
  /** những việc tới giờ thì tự xảy ra trong một chuyến: qua cửa, lên xe, xuống xe, tới nơi */
  function settle(p: Live, t: number): void {
    if (p.way && p.state === INSIDE && p.inside >= 0 && p.step && t >= p.leave) { p.state = WALKING; p.inside = -1; p.step = null; }
    if (p.ride >= 0) {
      if (t >= p.alight && p.path2 && p.unit < 0 && left(p.ride) > 5) { p.tail = p.ride; p.tailAt = p.alight; return; } // xe còn ở xa: ngồi yên, chưa ai xuống
      if (t >= p.alight && p.path2) { const c = p.unit >= 0 ? carAt(p.ride) : null, to: [number, number] = [p.path2[4], p.path2[5]]; /* đội cứu hộ: xe dừng sau xe hỏng vài mét, người đi nốt quãng ấy */ const q = c && Math.hypot(c[0] - to[0], c[1] - to[1]) < 25 ? around(to[0], to[1], `s${p.path2[4].toFixed(1)},${p.path2[5].toFixed(1)}`, 0.42) : to; setPath(p, c && c !== null && q !== to ? straight(c, q, p.alight, p.alight + Math.hypot(c[0] - q[0], c[1] - q[1]) * (S / 4)) : p.path2); p.path2 = null; p.ride = -1; p.state = WALKING; p.inside = -1; }
      else if (t >= p.board && p.state !== INSIDE) { p.state = INSIDE; p.inside = HIDDEN; }
    } else if (p.state === WALKING && p.n && t >= p.path[p.n * 4 - 2] && p.unit >= 0) stop(p, p.path[p.n * 4 - 4], p.path[p.n * 4 - 3], ACT(helpOf(p.unit) === 'law' ? 'talk' : 'work'));
  }
  let bases: Open['bases'] = []; const helpOf = (u: number): Help => bases[u]?.help ?? 'med';
  function act(b: Int32Array, i: number, t: number): void {
    const p = of(b[i + 2]); if (!p) return; const spot = b[i + 4], does = b[i + 5], step = readIndoor(b, i), key = DOES[does]; const here = now(p, t); dark(p); p.does = does; p.spot = spot;
    if (step) { p.state = INSIDE; p.inside = step.b; p.step = step; p.leave = Infinity; p.way = null; p.ride = -1; const B = map.buildings[step.b], down = key === 'patient' || key === 'sleep'; p.act = spot >= 0 ? poseAct(map, spot) : ACT(down ? 'idle' : key === 'wait' ? 'idle' : 'talk'); if (key !== 'sleep' && p.place >= 0) { p.bit = spot >= 0 ? windowBit(map, B, spot) : Math.min(47, 2 * Math.round((B.nav[step.m]?.at[2] ?? 0) / 3.2)); lamp(p, 1); } if (p.place < 0) p.leave = -2; return; }
    if (p.place >= 0) { const P = places[p.place], q: [number, number] = p.state === WALKING && p.then && p.n ? [p.path[p.n * 4 - 4], p.path[p.n * 4 - 3]] : p.state === PLACED && here ? here : claim(P, p.who), a = key === 'pray' || key === 'feast' ? 'cheer' : key === 'mourn' ? 'pray' : p.id % 5 < 3 ? 'talk' : 'idle'; const yaw = Math.atan2(P.x - q[0], -P.y - q[1]); if (p.state === WALKING && p.then) { p.then = [ACT(a), yaw]; return; } stop(p, q[0], q[1], ACT(a), yaw); return; }
    // ngoài phố, ở hiện trường: đứng hay nằm đúng chỗ chuyến đi bị cắt
    const at = here ?? (p.ride >= 0 ? riding(p, t) : null) ?? [p.x, p.z]; const q = around(at[0], at[1], `c${at[0].toFixed(0)},${at[1].toFixed(0)}`, 0.42), wild = p.ride >= 0 && rushing(p.ride) ? p.ride : -1; p.way = null; p.path2 = null; p.unit = -1; stop(p, q[0], q[1], ACT(key === 'wait' ? 'argue' : 'idle')); if (wild >= 0) { p.hop = [q[0], q[1], p.act]; p.tail = wild; p.tailAt = t; p.state = INSIDE; p.inside = HIDDEN; return; } fell(p);
  }
  /** đang ngồi xe thì lõi coi người ở đúng chỗ của chuyến đi */
  function riding(p: Live, t: number): [number, number] | null { const w = p.way; if (!w) return null; const N = core.ride, s = (w.r.len * (t - w.t0)) / (w.t1 - w.t0) - w.r.s0; let e = Math.max(0, s); for (let i = 0; i < w.r.seg.length; i += 3) { const d = w.r.seg[i + 2] - w.r.seg[i + 1]; if (e <= d || i + 3 >= w.r.seg.length) { const path = N.path[w.r.seg[i]]; let o = w.r.seg[i + 1] + Math.min(e, d); for (let j = 0; j + 1 < path.length; j++) { const m = Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); if (o <= m || j + 2 === path.length) { const u = m ? Math.min(1, o / m) : 0; return [path[j][0] + (path[j + 1][0] - path[j][0]) * u, -(path[j][1] + (path[j + 1][1] - path[j][1]) * u)]; } o -= m; } } e -= d; } return null; }
  /** ai đang nằm chờ cứu thì nằm xuống */
  function fell(p: Live): void { for (const s of scenes.values()) if (s.open && s.down.includes(p.who) && p.state === PLACED && p.place < 0) { p.act = ACT('sleep'); p.scene = s.id; } }
  return {
    folk, scenes, places, slotOf, of, riding, core,
    /** người, nơi chốn lúc mở; `cast`: giới và tuổi của từng chỗ trong bộ hình người, chỗ thừa để dành cho người mới tới */
    open(o: Open, cast: { sex: number[]; age: number[] }): void { S = o.S; bases = o.bases; clock = o.now; looks = cast; places.length = 0; for (const p of o.places) places[p.id] = p; slotOf.clear(); spare.length = 0; behind.clear(); scenes.clear(); standing.clear(); taken.clear(); notesOf.clear(); for (const p of folk) { p.who = -1; p.state = INSIDE; p.inside = HIDDEN; p.bit = -1; p.step = null; p.ride = -1; p.way = null; p.path2 = null; p.hop = null; } o.people.forEach((q, i) => { slotOf.set(q.id, i); folk[i].who = q.id; folk[i].age = q.age; }); for (let i = o.people.length; i < count; i++) spare.push(i); },
    /** người mới sinh, mới tới: lấy một chỗ dự phòng cùng giới, gần tuổi */
    join(q: Who): void { const age = q.age < 15 ? 0 : q.age > 60 ? 2 : 1, k = spare.findIndex((i) => looks.sex[i] === q.sex && (looks.age[i] < 15 ? 0 : looks.age[i] > 60 ? 2 : 1) === age), i = spare.splice(k < 0 ? 0 : k, 1)[0]; if (i === undefined) return; slotOf.set(q.id, i); folk[i].who = q.id; folk[i].age = q.age; },
    early(n: Note): void { if (n.k === 'unit') notesOf.set(n.trip, n); },
    note(n: Note): void { if (n.k === 'scene') { if (n.scene.open) scenes.set(n.scene.id, n.scene); else scenes.delete(n.scene.id); for (const w of n.scene.down) { const p = of(w); if (p) fell(p); } } else if (n.k === 'stand') { const p = of(n.id); if (p) stop(p, n.x, -n.y, ACT('idle')); } },
    /** một gói của `sim`, bắt đầu ở từ thứ `i` */
    packet(b: Int32Array, i: number, onTrip: (t: Trip) => void): void {
      const k = b[i] & 255, t = b[i + 1]; if (k === M.go) go(b, i, onTrip); else if (k === M.act) act(b, i, t);
      else if (k === M.in) { const p = of(b[i + 2]); if (!p) return; const here = now(p, t); dark(p); p.place = b[i + 3]; p.way = null; p.ride = -1; p.path2 = null; p.unit = -1; p.scene = -1; const P = places[p.place]; if (P && P.b < 0) { if (here) { p.state = WALKING; p.inside = -2; p.then = [ACT('idle'), 0]; const q = claim(P, p.who); setPath(p, straight(here, q, t, t + Math.hypot(here[0] - q[0], here[1] - q[1]) * (S / 2.5))); } } else { p.state = INSIDE; p.inside = P?.b ?? HIDDEN; p.step = P ? { b: P.b, n: 0, o: 0, m: 0, q: 0, t0: t, t1: t } : null; p.leave = Infinity; } }
      else if (k === M.out) { const p = of(b[i + 2]); if (p) { dark(p); const P = places[p.place]; if (P && P.b < 0) { release(P.id, p.who); } p.place = -1; } }
      else if (k === M.end) { const p = of(b[i + 2]); if (p) { dark(p); p.state = INSIDE; p.inside = HIDDEN; p.way = null; p.ride = -1; p.step = null; p.place = -1; } }
    },
    /** giờ người đi bộ có mặt trên từng vạch, của chuyến vừa đọc */ takeCrossed() { return crossed.splice(0); },
    update(t: number): void { clock = t; if (standing.size > 600) standing.clear(); for (const p of folk) { if (p.hop && !rushing(p.tail)) { const [x, z, a] = p.hop; p.hop = null; p.tail = -1; stop(p, x, z, a); fell(p); } if (p.way) settle(p, t); else if (p.then && p.state === WALKING && t >= p.path[p.n * 4 - 2]) stop(p, p.path[p.n * 4 - 4], p.path[p.n * 4 - 3], p.then[0], p.then[1]); else if (p.leave === -2 && p.step && t >= p.step.t1) { /* chạy khỏi nhà cháy: ra đứng trước cửa */ const b = map.buildings[p.step.b], d = map.doors[b.doors[0]], q = around(d.out[0], -d.out[1], `d${b.id}`, 0.8); p.leave = Infinity; stop(p, q[0], q[1], ACT('argue'), b.yaw + Math.PI); } } },
    get clock() { return clock; },
    /** đang đứng ở nút nào trong nhà (hệ của nhà): x, y, cao, hướng, còn cách chỗ ngồi mấy mét, đang bước hay không */
    indoor(p: Live, t: number, out: Float64Array): boolean {
      const s = p.step; if (!s || p.inside !== s.b) return false; const nav = map.buildings[s.b].nav; if (!nav.length) return false; const [n, o] = posIn(core, s, t), A = nav[n], B = n > 0 ? nav[A.up] : A, u = n > 0 && A.len > 0 ? Math.min(1, o / A.len) : 0; for (let i = 0; i < 3; i++) out[i] = A.at[i] + (B.at[i] - A.at[i]) * u;
      const going = t < s.t1 - 0.01 && s.t1 > s.t0, [n2, o2] = going ? posIn(core, s, Math.min(s.t1, t + 0.25 * S)) : [n, o], C = nav[n2], D = n2 > 0 ? nav[C.up] : C, k = n2 > 0 && C.len > 0 ? Math.min(1, o2 / C.len) : 0, dx = C.at[0] + (D.at[0] - C.at[0]) * k - out[0], dy = C.at[1] + (D.at[1] - C.at[1]) * k - out[1]; out[3] = Math.hypot(dx, dy) > 0.01 ? Math.atan2(dx, -dy) : 0; out[4] = going ? 1 : 0; return true; },
    /** trong nhà này có ai */ inHouse(b: number): Live[] { return folk.filter((p) => p.who >= 0 && p.state === INSIDE && p.inside === b); },
  };
}
export type Folk = ReturnType<typeof createFolk>;
