// Nền đất và đường của cả thành phố lúc đầy (2.500 người): lưới tứ giác -> gộp ô thành khu -> đồ thị đường, làn, chỗ rẽ, lối đi bộ. Mọi thứ còn đóng; `town.ts` mở dần.
import { CLEAR, ROAD, ROW, STOP } from './data.ts';
import { FIRST } from './live.ts';
import { add, along, area, cross, dist, dot, left, length, mix, near, norm, offset, rect, rng, sub, trim } from './geo.ts';
import { marks } from './marks.ts';
import { buildMesh, key } from './mesh.ts';
import { footOf, laneOff } from './street.ts';
import type { CityMap, Edge, Era, RoadClass, Side, Vec } from './types.ts';

/** Đường ngắn nhất từ nút này tới nút kia, đoạn đã mở thì gần như không tốn; trả các đoạn phải đi. */
export function wayTo(m: CityMap, from: number, to: number, shut: ReadonlySet<number> = new Set()): number[] {
  const D = new Map([[from, 0]]), via = new Map<number, number>(), done = new Set<number>(); for (;;) { let u = -1, d = Infinity; for (const [n, v] of D) if (!done.has(n) && v < d) { d = v; u = n; } if (u < 0) return []; if (u === to) break; done.add(u); for (const i of m.nodes[u].edges) { if (shut.has(i)) continue; const e = m.edges[i], w = e.a === u ? e.b : e.a, c = d + e.len * (e.open ? 0.02 : e.bridge ? 9 : 1); if (c < (D.get(w) ?? Infinity)) { D.set(w, c); via.set(w, i); } } }
  const out: number[] = []; for (let u = to; u !== from; ) { const i = via.get(u)!; out.push(i); u = m.edges[i].a === u ? m.edges[i].b : m.edges[i].a; } return out;
}

/** các đoạn phải mở để đường `edge` liền với bãi cỏ chung, kể cả chính nó. Không tự bắc cầu mới. */
export const reach = (m: CityMap, edge: number): number[] => { const shut = new Set(m.edges.filter((e) => e.bridge && !e.open).map((e) => e.id)), from = m.edges[m.blocks.find((b) => b.zone === 'plaza')!.edges[0]].a; return [...wayTo(m, from, m.edges[edge].a, shut), edge]; };
/** bỏ khúc gãy nằm sát đầu đoạn (dưới 3 m): dời sang bên thì đoạn cụt ấy gấp ngược lại */
const tidy = (p: Vec[]): Vec[] => { const q = [...p]; while (q.length > 2 && dist(q[0], q[1]) < 3) q.splice(1, 1); while (q.length > 2 && dist(q[q.length - 1], q[q.length - 2]) < 3) q.splice(q.length - 2, 1); return q; };
/** đường cong nối cuối làn này với đầu làn kia; `s` sin góc rẽ, `f` cos */
export function bend(a: Vec[], b: Vec[]) {
  const p = a[a.length - 1], q = b[0], u = norm(sub(p, a[a.length - 2])), v = norm(sub(b[1], q)), s = cross(u, v), g = dist(p, q), c = Math.abs(s) > 0.2 ? add(p, u, Math.max(0, Math.min(g, cross(sub(q, p), v) / s))) : mix(p, q, 0.5);
  return { s, f: dot(u, v), path: [0, 0.25, 0.5, 0.75, 1].map((t) => mix(mix(p, c, t), mix(c, q, t), t)) };
}

/** Vài hạt hiếm gieo ra lưới quá cong, không đủ chỗ cho một công trình biểu tượng: gieo lại lưới, vẫn theo hạt nên lần nào cũng ra cùng kết quả. */
export function plan(era: Era, seed: number): CityMap { for (let k = 0; ; k++) { const m = lay(era, seed, k); if (m) return m; if (k > 9) throw new Error(`hạt ${seed}: không xếp được thành phố`); } }
function lay(era: Era, seed: number, again: number): CityMap | null {
  // mỗi khâu một dãy số riêng: chỉnh khâu sau không làm khâu trước đổi dáng
  const dice = (n: number) => rng(Math.imul(seed + 1, 7919) + n * 104729 + { medieval: 11, modern: 22, future: 33 }[era]);
  const M = buildMesh(era, dice(1 + again * 50)), { V, F } = M, W = ROAD[era];
  const m: CityMap = { era, phase: FIRST[era], seed, half: 0, nodes: [], edges: [], lanes: [], turns: [], walkNodes: [], walks: [], blocks: [], lots: [], buildings: [], doors: [], rooms: [], spots: [], items: [], homes: [], log: [], people: 0, water: [], shore: [], piers: [], marks: [], stops: [], buses: [], exits: [], plaza: -1 };

  // ---- khu: ô cùng nhóm bỏ cạnh chung. Mỗi khu là một khối dải nên cạnh nào bỏ cũng nằm giữa hai đường khác, đồ thị vẫn liền
  const group = M.cell.map((c, i) => (c === M.wet ? 1e6 + i : c)), faces = new Map<number, number[]>(); F.forEach((f, i) => f.forEach((a, k) => { const e = key(a, f[(k + 1) % f.length]); faces.set(e, [...(faces.get(e) ?? []), i]); }));
  const street = new Set(faces.keys()), rung = M.rungs.map(([a, b]) => key(a, b)), bridges = new Set([M.bridges.great, M.bridges.wood, M.bridges.third, M.bridges.spare].map((i) => rung[i]));
  for (const e of rung) if (!bridges.has(e)) { street.delete(e); const f = faces.get(e)!; if (f.length === 2) { const [x, y] = [group[f[0]], group[f[1]]]; for (let i = 0; i < group.length; i++) if (group[i] === y) group[i] = x; } }
  for (const [e, f] of faces) if (f.length === 2 && group[f[0]] === group[f[1]]) street.delete(e);
  const loopOf = (g: number) => { // viền của một khu, ngược chiều kim đồng hồ
    const next = new Map<number, number>(); let n = 0; F.forEach((f, i) => { if (group[i] === g) f.forEach((a, k) => { const b = f[(k + 1) % f.length], o = faces.get(key(a, b))!.find((x) => x !== i); if (o === undefined || group[o] !== g) { n++; next.set(a, b); } }); });
    const out: number[] = []; let a = next.keys().next().value!; const s = a; do { out.push(a); a = next.get(a)!; } while (a !== s && a !== undefined && out.length <= n); if (out.length !== n) throw new Error('khu tự chạm mình'); return out;
  };

  // ---- đồ thị đường: đỉnh bậc hai chỉ là khúc cong nên nhập vào đoạn
  const adj = V.map(() => [] as number[]); for (const e of [...street].sort((a, b) => a - b)) { adj[Math.floor(e / 65536)].push(e % 65536); adj[e % 65536].push(Math.floor(e / 65536)); }
  const gates = M.gates;
  const isNode = V.map((_, v) => adj[v].length > 0 && (adj[v].length !== 2 || gates.includes(v))), nodeOf = new Map<number, number>();
  V.forEach((p, v) => { if (isNode[v]) { nodeOf.set(v, m.nodes.length); m.nodes.push({ id: m.nodes.length, at: p, edges: [], gate: gates.includes(v), signal: false }); } });
  const edgeAt = new Map<number, number>(), chains: number[][] = [];
  for (const [v] of nodeOf) for (const w0 of adj[v]) { if (edgeAt.has(key(v, w0))) continue; const c = [v]; let p = v, q = w0; for (;;) { c.push(q); edgeAt.set(key(p, q), chains.length); if (isNode[q]) break; const n = adj[q].find((x) => x !== p)!; p = q; q = n; } chains.push(c); }

  // hạng đường lấy từ lưới; phố không tên thì gieo thành hẻm hay phố nhỏ
  const special = new Set([M.plaza, ...M.tower]), bank = new Set<number>(M.rungs.flatMap(([a, b], i) => (i ? [key(a, M.rungs[i - 1][0]), key(b, M.rungs[i - 1][1])] : []))), sea = new Set<number>(M.coast.slice(1).map((v, i) => key(v, M.coast[i]))), rc = dice(4);
  chains.forEach((c, i) => {
    const E = c.slice(1).map((v, k) => key(v, c[k])), path = c.map((v) => V[v]), span = bridges.has(E[0]), tight = era === 'medieval' && (E.every((e) => M.narrow.has(e)) || E[0] === rung[M.bridges.wood]), rim = E.some((e) => faces.get(e)!.length === 1), calm = !span && !rim && !tight && !E.some((e) => bank.has(e) || sea.has(e) || faces.get(e)!.some((f) => special.has(group[f])));
    const cls: RoadClass = M.main.has(E[0]) ? 'main' : calm && rc() < { medieval: 0.35, modern: 0.12, future: 0.2 }[era] ? 'alley' : 'street', a = nodeOf.get(c[0])!, b = nodeOf.get(c[c.length - 1])!, [road, lane, , park] = W[cls];
    m.edges.push({ id: i, a, b, cls, path, len: length(path), road, park, walk: tight ? lane : (ROW[cls] - road) / 2, bridge: span, open: false, cars: true, lanes: [-1, -1], walks: [-1, -1] }); m.nodes[a].edges.push(i); if (b !== a) m.nodes[b].edges.push(i);
  });
  /** bề rộng lòng đường và lề lúc đã mở hết: góc phố, chỗ dừng xe tính theo số này ngay từ đầu nên về sau không phải dời */
  const hr = (e: Edge) => (e.road / 2 + e.walk) * 2 < ROW[e.cls] - 0.1 ? e.road : ROAD.modern[e.cls][0], hw = (e: Edge) => e.road / 2 + e.walk - hr(e) / 2;
  const dirAt = (e: Edge, n: number): Vec => (e.a === n ? norm(sub(e.path[1], e.path[0])) : norm(sub(e.path[e.path.length - 2], e.path[e.path.length - 1])));
  for (const n of m.nodes) { n.edges.sort((x, y) => { const p = dirAt(m.edges[x], n.id), q = dirAt(m.edges[y], n.id); return Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]); }); n.signal = era === 'modern' && n.edges.length > 3 && n.edges.filter((e) => m.edges[e].cls === 'main').length > 1; }

  // ---- góc phố, vỉa hè, vạch sang đường. Góc giữa hai đoạn kề nhau theo góc quay là giao của hai đường tim vỉa hè.
  const setback = new Map<string, number>(), corner = new Map<string, [number, number]>(); // `${nút}:${đoạn}` -> [điểm bên trái, điểm bên phải] khi đi ra khỏi nút
  // u, v kề nhau theo chiều ngược kim đồng hồ: lề của u (lệch k về phía v) gặp lề của v (lệch q về phía u); trả quãng dọc u. Góc tù hơn 180 độ thì âm.
  const meet = (s: number, c: number, k: number, q: number) => Math.abs(s) < 0.12 ? 0 : (q + k * c) / s;
  const newWalkNode = (at: Vec) => { m.walkNodes.push({ id: m.walkNodes.length, at, walks: [] }); return m.walkNodes.length - 1; };
  const addWalk = (a: number, b: number, path: Vec[], kind: 'side' | 'cross', edge: number, node = -1) => { const id = m.walks.length; m.walks.push({ id, a, b, path, len: length(path), kind, edge, node, block: -1 }); m.walkNodes[a].walks.push(id); if (b !== a) m.walkNodes[b].walks.push(id); return id; };
  for (const n of m.nodes) {
    const E = n.edges.map((i) => m.edges[i]), k = E.length, L: number[] = [], Rr: number[] = []; // góc bên trái, bên phải của từng đoạn khi đi ra
    const gaps = E.map((e, i) => {
      const f = E[(i + 1) % k], u = dirAt(e, n.id), v = dirAt(f, n.id), he = footOf(e), hf = footOf(f), cap = Math.min(16, e.len * 0.36, f.len * 0.36), X = k > 1 ? cross(u, v) : 0, Y = dot(u, v), lim = (x: number) => Math.max(-cap, Math.min(cap, x));
      const S = (q: Edge, x: number) => setback.set(`${n.id}:${q.id}`, Math.min(q.len * 0.36, Math.max(setback.get(`${n.id}:${q.id}`) ?? 0, x))); S(e, Math.max(0, meet(X, Y, hr(e) / 2, hr(f) / 2))); S(f, Math.max(0, meet(X, Y, hr(f) / 2, hr(e) / 2)));
      return { u, v, he, hf, straight: Math.abs(X) < 0.35 && Y < 0, t: lim(meet(X, Y, he, hf)), s: lim(meet(X, Y, hf, he)) };
    });
    gaps.forEach((g, i) => {
      const j = (i + 1) % k, e = E[i], f = E[j];
      if (k > 2 && g.straight) { // mặt phẳng của ngã ba: tách hai góc để vạch sang đường vuông góc với đường
        const p = gaps[(i + k - 1) % k], q = gaps[j], te = Math.max(1.5, Math.min(e.len * 0.36, p.straight ? g.he : p.s)), tf = Math.max(1.5, Math.min(f.len * 0.36, q.straight ? g.hf : q.t));
        L[i] = newWalkNode(add(add(n.at, g.u, te), left(g.u), g.he)); Rr[j] = newWalkNode(add(add(n.at, g.v, tf), left(g.v), -g.hf)); addWalk(L[i], Rr[j], [m.walkNodes[L[i]].at, m.walkNodes[Rr[j]].at], 'side', e.id, n.id);
      } else L[i] = Rr[j] = newWalkNode(k > 1 && (g.t || g.s) ? mix(add(add(n.at, g.u, g.t), left(g.u), g.he), add(add(n.at, g.v, g.s), left(g.v), -g.hf), 0.5) : add(n.at, norm(add(left(g.u), left(g.v), -1)), (g.he + g.hf) / 2));
    });
    E.forEach((e, i) => { corner.set(`${n.id}:${e.id}`, [L[i], Rr[i]]); if (k > 2) { const s = `${n.id}:${e.id}`; setback.set(s, Math.min(e.len * 0.42, setback.get(s)! + hw(e) + 0.6)); } });
    if (k > 1) E.forEach((e, i) => { if (k === 2 && i) return; addWalk(L[i], Rr[i], [m.walkNodes[L[i]].at, m.walkNodes[Rr[i]].at], 'cross', e.id, n.id); });
  }
  for (const e of m.edges) {
    const h = footOf(e), A = corner.get(`${e.a}:${e.id}`)!, B = corner.get(`${e.b}:${e.id}`)!;
    for (const s of [0, 1] as const) { const a = A[s], b = B[1 - s], p = offset(e.path, s ? -h : h); const mid_ = p.slice(1, -1); e.walks[s] = addWalk(a, b, [m.walkNodes[a].at, ...mid_, m.walkNodes[b].at], 'side', e.id); }
    const sa = setback.get(`${e.a}:${e.id}`)!, sb = setback.get(`${e.b}:${e.id}`)!, P = trim(e.path, sa, sb), back = [...P].reverse();
    for (const d of [0, 1] as const) { const path = offset(tidy(d ? back : P), -laneOff(e)), id = m.lanes.length; m.lanes.push({ id, edge: e.id, dir: d ? -1 : 1, path, len: length(path), speed: W[e.cls][2], turns: [] }); e.lanes[d] = id; }
  }
  for (const n of m.nodes) for (const i of n.edges) for (const o of n.edges) {
    const x = m.edges[i], y = m.edges[o], A = m.lanes[x.b === n.id ? x.lanes[0] : x.lanes[1]], B = m.lanes[y.a === n.id ? y.lanes[0] : y.lanes[1]], { path, s, f } = bend(A.path, B.path), id = m.turns.length;
    m.turns.push({ id, node: n.id, from: A.id, to: B.id, side: i === o ? 'back' : Math.abs(s) < 0.5 && f > 0 ? 'straight' : s > 0 ? 'left' : 'right', path, len: length(path) }); A.turns.push(id);
  }

  // ---- khu
  m.half = Math.max(...V.filter((_, v) => adj[v].length).map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))) + 40;
  const runs = (l: number[]): Side[] => {
    const n = l.length, at = (i: number) => V[l[((i % n) + n) % n]], sharp = (i: number) => dot(norm(sub(at(i), at(i - 1))), norm(sub(at(i + 1), at(i)))) < 0.86, s0 = Math.max(0, l.findIndex((_, i) => sharp(i))), out: Side[] = [];
    for (let i = 0; i < n; i++) { const j = s0 + i, e = edgeAt.get(key(l[j % n], l[(j + 1) % n])) ?? -1; if (i === 0 || sharp(j)) out.push({ edge: [], pts: [at(j)], len: 0 }); const o = out[out.length - 1]; o.edge.push(e); o.pts.push(at(j + 1)); o.len += dist(at(j), at(j + 1)); }
    return out;
  };
  const roots = [...new Set(group)].sort((a, b) => a - b), blockOf = new Map<number, number>();
  for (const g of roots) { const l = loopOf(g), poly = l.map((v) => V[v]), sides = runs(l); blockOf.set(g, m.blocks.length); m.blocks.push({ id: m.blocks.length, poly, area: area(poly), zone: g >= 1e6 ? 'water' : g === M.plaza ? 'plaza' : 'field', open: g === M.plaza, lots: [], edges: [...new Set(sides.flatMap((s) => s.edge).filter((x) => x >= 0))], sides, rank: M.tower.indexOf(g) < 0 ? -1 : Math.min(1, M.tower.indexOf(g)), held: g === M.big.stadium || g === M.big.arches }); }
  const beside = (b: { edges: number[] }, o: { edges: number[] }) => b.edges.some((e) => o.edges.includes(e)), plaza = m.blocks[blockOf.get(M.plaza)!], tops = m.blocks.filter((b) => b.rank >= 0); for (const b of m.blocks) if (b.rank < 0 && b.zone === 'field' && !b.held && tops.some((o) => beside(b, o))) b.rank = 2;

  // ---- đường ra khỏi thành phố: từ cổng thẳng ra ngoài, để người và hàng đi vào từ chân trời
  for (const n of m.nodes) if (n.gate) { const d = norm(n.edges.reduce((s: Vec, i) => (m.edges[i].cls === 'main' ? sub(s, dirAt(m.edges[i], n.id)) : s), [0, 0] as Vec)); m.exits.push({ node: n.id, path: [n.at, add(n.at, d, 26), add(add(n.at, d, 60), left(d), 6), add(add(n.at, d, 130), left(d), 4)] }); }
  // ---- sông, biển. Bờ biển ngoài thành phố uốn ra thành hai mũi đất, ôm lấy vịnh
  const quay = ROW.street / 2 + 0.4, dock = ROW.street / 2 + 4.5, n = M.rungs.length - 1, A = M.rungs.map(([a, b]) => add(V[a], norm(sub(V[b], V[a])), quay)), B = M.rungs.map(([a, b]) => add(V[b], norm(sub(V[a], V[b])), quay)), out = (P: Vec[], i: number, j: number, k: number) => add(P[i], norm(sub(P[i], P[j])), k);
  m.water.push([out(A, 0, 1, dock + 30), ...A, out(A, n, n - 1, 150), out(B, n, n - 1, 150), ...[...B].reverse(), out(B, 0, 1, dock + 30)]);
  const cape = (p: Vec, y: number): Vec[] => [[70, 8], [150, 34], [260, 66], [420, 78], [900, 40]].map(([s, e]) => [p[0] + e, p[1] + y * s]), mouth = M.coast.indexOf(M.rungs[0][0]), near_ = offset(M.coast.slice(0, mouth + 1).map((v) => V[v]), -dock * M.sign), far_ = offset(M.coast.slice(mouth + 1).map((v) => V[v]), -dock * M.sign); m.shore = [...near_, ...far_];
  { const a = cape(near_[0], -M.sign).reverse(), b = cape(far_[far_.length - 1], M.sign); m.water.push([[a[0][0] + 1500, a[0][1]], ...a, ...m.shore, ...b, [b[4][0] + 1500, b[4][1]]]); }

  // ---- bến. Chân bến là góc phố phía biển của đường ven bờ, nên bến nào cũng liền lưới đi bộ
  M.roots.forEach((v, i) => {
    const kind = (['wharf', 'wharf', 'wharf', 'long', 'mole', 'rock'] as const)[i], at = nodeOf.get(v); if (at === undefined) throw new Error(`chân bến ${i} không phải góc phố`); const j = M.coast.indexOf(v), t = norm(sub(V[M.coast[j + 1]], V[M.coast[j - 1]])), u: Vec = M.sign > 0 ? [t[1], -t[0]] : [-t[1], t[0]], side = left(u), P = (s: number, k = 0) => add(add(V[v], u, s), side, k), away = -M.sign, s0 = dock - 1.5;
    const bar = (p: Vec, q: Vec, w: number) => { const d = norm(sub(q, p)); return rect(add(mix(p, q, 0.5), left(d), -w / 2), d, dist(p, q), w); }, disc = (c: Vec, R: number, k: number, seed_: number) => Array.from({ length: k }, (_, z) => { const w = (z / k) * Math.PI * 2, q = R * (1 + 0.07 * Math.sin(z * 2.4 + seed_)); return [c[0] + q * Math.cos(w), c[1] + q * Math.sin(w)] as Vec; });
    const yaw = Math.atan2(u[1], u[0]), end = i === 0 ? dock + 88 : dock + 64 + ((seed * 7 + i * 5) % 12); let path: Vec[], parts: Vec[][], w = 12, berths: { at: Vec; yaw: number; len: number }[] = [];
    if (kind === 'wharf') { path = [P(s0), P(end - 3)]; parts = [bar(P(s0), P(end), w)]; for (const k of [-1, 1]) for (const s of i === 0 ? [dock + 24, dock + 64] : [dock + 38]) berths.push({ at: P(s, k * (w / 2 + 5)), yaw, len: i === 0 ? 30 : 34 }); }
    else if (kind === 'long') { path = [P(s0), P(dock + 122)]; parts = [bar(P(s0), P(dock + 118), w), bar(P(dock + 116), P(dock + 144), 56)]; berths = [{ at: P(dock + 60, -away * (w / 2 + 5)), yaw, len: 34 }]; }
    else if (kind === 'rock') { const c = P(dock + 62, -away * 46), q = norm(sub(c, P(s0))); w = 3.6; path = [P(s0), add(c, q, -9)]; parts = [bar(P(s0), add(c, q, -12), w), disc(c, 18, 11, seed)]; }
    else { const c = P(dock + 128, away * 74), q = norm(sub(c, P(s0))); w = 6; path = [P(s0), add(c, q, -14)]; parts = [bar(P(s0), add(c, q, -18), w), disc(c, 24, 14, seed)]; }
    const plat = parts[parts.length - 1], e = m.nodes[at].edges.map((x) => m.edges[x]).find((x) => sea.has(key(v, M.coast[j + 1])) && edgeAt.get(key(v, M.coast[j + 1])) === x.id)!, b = m.blocks.length;
    const seaward = [...new Set(m.nodes[at].edges.flatMap((x) => corner.get(`${at}:${x}`)!))].sort((x, y) => dist(m.walkNodes[x].at, path[0]) - dist(m.walkNodes[y].at, path[0]) || x - y)[0], tip = newWalkNode(path[path.length - 1]), full = [m.walkNodes[seaward].at, ...path], id = m.walks.length; m.walks.push({ id, a: seaward, b: tip, path: full, len: length(full), kind: 'pier', edge: -1, node: -1, block: b }); m.walkNodes[seaward].walks.push(id); m.walkNodes[tip].walks.push(id);
    m.blocks.push({ id: b, poly: plat, area: area(plat), zone: 'pier', open: false, lots: [], edges: [e.id], sides: [], rank: -1, held: false }); m.piers.push({ id: i, kind, path, w, parts, block: b, walk: id, edge: e.id, open: false, berths });
  });

  // ---- hai vòng buýt. Vòng trong đi cùng chiều kim đồng hồ nên trạm nằm sát khu tháp; vòng ngoài đi ngược lại, chỗ chung nhau có trạm hai bên
  /** chỗ thẳng nhất trên làn để đặt trạm, gần ngã tư vừa qua nhất có thể: đường cong thì xe rời trạm quẹt vỉa hay xe đậu. `bow`: lệch khỏi đường thẳng mấy mét */
  const berth = (q: Vec[], len: number) => { let best = { s: 0, bow: Infinity }; for (let s = CLEAR + STOP[0] + STOP[1] / 2; s + STOP[1] / 2 + STOP[2] + CLEAR <= len; s += 3) { const c = trim(q, Math.max(0.5, s - 17), Math.max(0.5, len - s - 17)), a = c[0], u = norm(sub(c[c.length - 1], a)), bow = Math.max(...c.map((v) => Math.abs(cross(u, sub(v, a))))); if (bow < best.bow - 0.12) best = { s, bow }; } return best; };
  M.loops.forEach((L, k) => {
    const P = L.map((v) => V[v]), ccw = area(P) > 0, order = ccw === (k === 1) ? L : [...L].reverse(), hop = order.map((v, i) => [v, order[(i + 1) % order.length]] as const), start = order.findIndex((v) => isNode[v]), lanes: number[] = [];
    for (let i = 0; i < hop.length; i++) { const [a, b] = hop[(start + i) % hop.length], x = edgeAt.get(key(a, b))!, c = chains[x], ahead = c.indexOf(a) < c.indexOf(b) || (c[0] === c[c.length - 1] && c[1] === b), l = m.edges[x].lanes[ahead ? 0 : 1]; if (lanes[lanes.length - 1] !== l) lanes.push(l); }
    const turns = lanes.map((l, i) => m.turns.find((t) => t.from === l && t.to === lanes[(i + 1) % lanes.length])!.id), stops: number[] = []; let run = 0; const L_ = lanes.map((l) => { const q = m.lanes[l], v = berth(q.path, q.len), at0 = run; run += q.len + 20; return { q, v, at: at0 }; }), chosen = new Set<number>();
    // cách nhau ít nhất 70 m; phố cổ uốn nhiều thì nới dần độ cong cho tới khi đủ ba trạm
    for (const most of [0.45, 0.7, 1, 1.5]) { if (chosen.size >= 3) break; L_.forEach((x, i) => { if (!chosen.has(i) && !m.edges[x.q.edge].bridge && x.v.bow <= most && [...chosen].every((c) => Math.abs(L_[c].at - x.at) > 70)) chosen.add(i); }); }
    for (const i of [...chosen].sort((a, b) => a - b)) { const { q, v } = L_[i], e = m.edges[q.edge], w = m.walks[e.walks[q.dir > 0 ? 1 : 0]], h = near(along(q.path, v.s + 2), w.path); let id = m.stops.findIndex((x) => x.lane === q.id); if (id < 0) { id = m.stops.length; m.stops.push({ id, lane: q.id, s: v.s, at: h.at, walk: w.id, ws: h.s }); } stops.push(id); }
    m.buses.push({ id: k, lanes, turns, stops, open: false });
  });

  // ---- đường có ngay từ đầu: mọi phố chính bờ bên này; thời thuộc địa sang sông bằng cầu gỗ
  const spanOf = (i: number) => edgeAt.get(rung[i])!, shut = new Set(era === 'medieval' ? [spanOf(M.bridges.great), spanOf(M.bridges.third)] : []), from = nodeOf.get(M.gates[1])!; shut.add(spanOf(M.bridges.spare));
  for (const e of m.edges) if (e.cls === 'main' && !shut.has(e.id) && (era !== 'medieval' || (beyond(e.path[0]) < 0 && beyond(e.path[e.path.length - 1]) < 0))) e.open = true; m.edges[spanOf(M.bridges.wood)].open = true;
  for (const g of [m.edges[spanOf(M.bridges.wood)].a, m.edges[spanOf(M.bridges.wood)].b, ...M.gates.map((v) => nodeOf.get(v)!)]) for (const e of wayTo(m, from, g, shut)) m.edges[e].open = true;
  /** đảo, bến xa nhất cũng nằm trong khung bản đồ */ m.half = Math.max(m.half, ...m.piers.flatMap((p) => p.parts.flat()).map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) + 12));
  if (!marks(m, { M, plaza, blockOf: (k) => m.blocks[blockOf.get(k)!], great: edgeAt.get(rung[M.bridges.great])! })) return null;
  return m;
  /** dương: ở bờ bên kia sông */ function beyond(p: Vec) { const [a, b] = M.rungs[M.bridges.great].map((v) => V[v]); return dot(sub(p, mix(a, b, 0.5)), norm(sub(b, a))); }
}
