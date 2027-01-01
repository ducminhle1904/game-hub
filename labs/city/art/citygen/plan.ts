// Nền đất và đường của cả thành phố lúc đầy (2.500 người): lưới tứ giác -> gộp ô thành khu -> đồ thị đường, làn, chỗ rẽ, lối đi bộ. Mọi thứ còn đóng; `town.ts` mở dần.
import { ROAD } from './data.ts';
import { FIRST } from './live.ts';
import { add, along, area, cross, dist, dot, gap, inside, left, len, length, mid, mix, near, norm, offset, overlap, rect, rng, sub, trim } from './geo.ts';
import { buildMesh, key, OLD_TOWN } from './mesh.ts';
import type { CityMap, Edge, Era, RoadClass, Side, Vec } from './types.ts';


const SIZE: Record<Era, number> = { medieval: 1.06, modern: 1, future: 1 };
/** diện tích khu lớn nhất khi gộp ô, m² */ const GROUP: Record<Era, number> = { medieval: 2300, modern: 5200, future: 4300 };

/** đường cong nối cuối làn này với đầu làn kia; `s` sin góc rẽ, `f` cos */
export function bend(a: Vec[], b: Vec[]) {
  const p = a[a.length - 1], q = b[0], u = norm(sub(p, a[a.length - 2])), v = norm(sub(b[1], q)), s = cross(u, v), g = dist(p, q), c = Math.abs(s) > 0.2 ? add(p, u, Math.max(0, Math.min(g, cross(sub(q, p), v) / s))) : mix(p, q, 0.5);
  return { s, f: dot(u, v), path: [0, 0.25, 0.5, 0.75, 1].map((t) => mix(mix(p, c, t), mix(c, q, t), t)) };
}

export function plan(era: Era, seed: number): CityMap {
  // mỗi khâu một dãy số riêng: chỉnh khâu sau không làm khâu trước đổi dáng
  const dice = (n: number) => rng(Math.imul(seed + 1, 7919) + n * 104729 + { medieval: 11, modern: 22, future: 33 }[era]);
  const rm = dice(1), M = buildMesh(era, rm, SIZE[era]), { V, F } = M, W = ROAD[era];
  const m: CityMap = { era, phase: FIRST[era], seed, half: 0, nodes: [], edges: [], lanes: [], turns: [], walkNodes: [], walks: [], blocks: [], lots: [], buildings: [], doors: [], rooms: [], spots: [], items: [], homes: [], log: [], people: 0, water: [], wall: [], exits: [], plaza: -1 };

  // ---- gộp ô: bỏ cạnh nằm giữa hai nhóm khác nhau thì đồ thị vẫn liền (cạnh đó luôn nằm trên một vòng)
  const group = F.map((_, i) => i), find = (i: number): number => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const faces = new Map<number, number[]>(); F.forEach((f, i) => f.forEach((a, k) => { const e = key(a, f[(k + 1) % f.length]); faces.set(e, [...(faces.get(e) ?? []), i]); }));
  const street = new Set(faces.keys()), deg = V.map(() => 0); for (const e of street) { deg[Math.floor(e / 65536)]++; deg[e % 65536]++; }
  const drop = (e: number) => { street.delete(e); deg[Math.floor(e / 65536)]--; deg[e % 65536]--; };
  const canDrop = (e: number) => deg[Math.floor(e / 65536)] > 2 && deg[e % 65536] > 2;
  const loopOf = (gs: number[]) => { // viền của một nhóm mặt, ngược chiều kim đồng hồ
    const next = new Map<number, number>(); let n = 0, pinch = false;
    F.forEach((f, i) => { if (!gs.includes(find(i))) return; f.forEach((a, k) => { const b = f[(k + 1) % f.length], o = faces.get(key(a, b))!.find((x) => x !== i); if (o === undefined || !gs.includes(find(o))) { n++; if (next.has(a)) pinch = true; next.set(a, b); } }); });
    if (pinch) return null;
    const out: number[] = []; let a = next.keys().next().value!; const s = a; do { out.push(a); a = next.get(a)!; } while (a !== s && a !== undefined && out.length <= n); return out.length === n ? out : null;
  };
  const hull = (p: Vec[]) => { const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q: Vec[]) => { const h: Vec[] = []; for (const c of q) { while (h.length > 1 && cross(sub(h[h.length - 1], h[h.length - 2]), sub(c, h[h.length - 1])) <= 0) h.pop(); h.push(c); } h.pop(); return h; }; return [...half(s), ...half(s.reverse())]; };
  const ample = (p: Vec[]) => GROUP[era] * (era === 'medieval' && len(p.reduce((s, q) => add(s, q, 1 / p.length), [0, 0] as Vec)) > OLD_TOWN ? 2.2 : 1), wet = new Set(M.water), core = new Set(M.plaza), rg = dice(2);
  // cầu: chừa vài bậc của dải nước, gần đường ra trung tâm nhất và cách đều
  const inner = M.ring ? M.rungs.map((_, i) => i) : M.rungs.map((_, i) => i).slice(1, -1), want = M.ring ? 8 : Math.min(6, Math.max(3, Math.round(inner.length * 0.6))), keep = new Set<number>(), shift = 2 * Math.floor(rg() * 3);
  for (let i = 0; i < want; i++) keep.add(inner[M.ring ? (Math.floor((i * inner.length) / want) + shift) % inner.length : Math.min(inner.length - 1, Math.floor(((i + 0.5) * inner.length) / want))]);
  const bridges = new Set<number>(); M.rungs.forEach(([a, b], i) => { const e = key(a, b); if (keep.has(i)) bridges.add(e); else if (canDrop(e)) { drop(e); const f = faces.get(e)!; if (f.length === 2) group[find(f[1])] = find(f[0]); } else bridges.add(e); });
  for (const [a, b] of M.pre) { const e = key(a, b), f = faces.get(e)!; if (!street.has(e) || !canDrop(e) || find(f[0]) === find(f[1])) continue; drop(e); group[find(f[1])] = find(f[0]); }
  if (M.plaza.length > 1) { const e = [...street].find((k) => { const f = faces.get(k)!; return f.length === 2 && core.has(f[0]) && core.has(f[1]); }); if (e !== undefined && canDrop(e)) { drop(e); group[find(M.plaza[1])] = find(M.plaza[0]); } }
  const hall = find(M.plaza[0]), order = [...street].filter((e) => faces.get(e)!.length === 2).sort((a, b) => a - b); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rg() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  // vòng một gộp ô nhỏ, vòng hai gộp thêm cho phố đỡ đều
  // ngoài phố cổ, hai khu chung nhau cả một chuỗi cạnh thì bỏ cả chuỗi: đỉnh giữa chuỗi chỉ còn hai cạnh nên biến mất theo. Nhờ vậy khu mới đủ rộng cho trường, viện, xưởng
  const outer = (e: number) => era === 'medieval' && len(mix(V[Math.floor(e / 65536)], V[e % 65536], 0.5)) > OLD_TOWN, chainOf = (e: number, a: number, b: number) => { const L = [...street].filter((x) => { const q = faces.get(x)!; if (q.length < 2) return false; const c = find(q[0]), d = find(q[1]); return (c === a && d === b) || (c === b && d === a); }), n = new Map<number, number>(); for (const x of L) for (const v of [Math.floor(x / 65536), x % 65536]) n.set(v, (n.get(v) ?? 0) + 1); let tips = 0; for (const [v, k] of n) { if (k === 1) { tips++; if (deg[v] <= 2) return null; } else if (deg[v] !== 2) return null; } return tips === 2 ? L : null; };
  for (const round of [0, 1]) for (const e of order) {
    const wide = outer(e); if (!street.has(e) || (!wide && !canDrop(e))) continue; const [f, g] = faces.get(e)!, a = find(f), b = find(g); if (a === b || a === hall || b === hall || wet.has(f) || wet.has(g)) continue;
    const pa = loopOf([a])!.map((i) => V[i]), pb = loopOf([b])!.map((i) => V[i]), small = Math.min(area(pa), area(pb)); if (round === 0 ? small > ample(pa) * 0.3 : rg() > 0.35) continue;
    const l = loopOf([a, b]); if (!l) continue; const p = l.map((i) => V[i]), s = area(p); if (s > ample(p) || s / area(hull(p)) < 0.87) continue;
    const chain = wide ? chainOf(e, a, b) : [e]; if (!chain) continue; for (const x of chain) drop(x); group[b] = a;
  }

  // ---- đồ thị đường: đỉnh bậc hai chỉ là khúc cong nên nhập vào đoạn
  const adj = V.map(() => [] as number[]); for (const e of [...street].sort((a, b) => a - b)) { adj[Math.floor(e / 65536)].push(e % 65536); adj[e % 65536].push(Math.floor(e / 65536)); }
  const rimV = new Set<number>(); for (const [e, f] of faces) if (f.length === 1) { rimV.add(Math.floor(e / 65536)); rimV.add(e % 65536); }
  // cổng: đỉnh biên có đường đi vào, cách đều theo góc
  const gates: number[] = [], rimList = [...rimV].filter((v) => adj[v].length >= 3).sort((a, b) => a - b), ga = dice(3)() * Math.PI * 2, ng = era === 'medieval' ? 3 : 4;
  for (let i = 0; i < ng; i++) { const d: Vec = [Math.cos(ga + (i * 2 * Math.PI) / ng), Math.sin(ga + (i * 2 * Math.PI) / ng)]; let best = -1, s = -2; for (const v of rimList) { if (gates.includes(v)) continue; const q = dot(norm(V[v]), d); if (q > s) { s = q; best = v; } } if (best >= 0) gates.push(best); }
  const isNode = V.map((_, v) => adj[v].length > 0 && (adj[v].length !== 2 || gates.includes(v))), nodeOf = new Map<number, number>();
  V.forEach((p, v) => { if (isNode[v]) { nodeOf.set(v, m.nodes.length); m.nodes.push({ id: m.nodes.length, at: p, edges: [], gate: gates.includes(v), signal: false }); } });
  const edgeAt = new Map<number, number>(), chains: number[][] = [];
  for (const [v] of nodeOf) for (const w0 of adj[v]) { if (edgeAt.has(key(v, w0))) continue; const c = [v]; let p = v, q = w0; for (;;) { c.push(q); edgeAt.set(key(p, q), chains.length); if (isNode[q]) break; const n = adj[q].find((x) => x !== p)!; p = q; q = n; } chains.push(c); }

  // đường chính: đường ngắn nhất từ mỗi cổng vào quảng trường, đi theo đoạn đã có đường chính thì rẻ hơn
  const plazaV = new Set(loopOf([hall])!), main = new Set<number>(), nadj = m.nodes.map(() => [] as [number, number, number][]);
  chains.forEach((c, i) => { const a = nodeOf.get(c[0])!, b = nodeOf.get(c[c.length - 1])!, l = length(c.map((v) => V[v])); nadj[a].push([b, i, l]); nadj[b].push([a, i, l]); });
  for (const g of gates) {
    const D = m.nodes.map(() => Infinity), prev = m.nodes.map(() => [-1, -1]), done = new Set<number>(); D[nodeOf.get(g)!] = 0; let end = -1;
    for (;;) { let u = -1; for (let i = 0; i < D.length; i++) if (!done.has(i) && D[i] < Infinity && (u < 0 || D[i] < D[u])) u = i; if (u < 0) break; done.add(u); if ([...nodeOf].some(([v, n]) => n === u && plazaV.has(v))) { end = u; break; }
      for (const [w, i, l] of nadj[u]) { const pe = prev[u][1], turn = pe >= 0 ? 1 - Math.abs(dot(norm(sub(m.nodes[u].at, m.nodes[prev[u][0]].at)), norm(sub(m.nodes[w].at, m.nodes[u].at)))) : 0, c = D[u] + l * (main.has(i) ? 0.6 : 1) + turn * 24; if (c < D[w]) { D[w] = c; prev[w] = [u, i]; } } }
    for (let u = end; u >= 0 && prev[u][0] >= 0; u = prev[u][0]) main.add(prev[u][1]);
  }
  chains.forEach((c, i) => { if (c.some((v, k) => k + 1 < c.length && plazaV.has(v) && plazaV.has(c[k + 1]))) main.add(i); }); // vòng quanh quảng trường
  const bank = new Set<number>(); M.rungs.forEach(([a, b], i) => { const n = M.rungs[(i + 1) % M.rungs.length]; if (!M.ring && i + 1 === M.rungs.length) return; for (const e of [key(a, n[0]), key(b, n[1])]) { const x = edgeAt.get(e); if (x !== undefined) bank.add(x); } });
  const rc = dice(4), bridgeEdge = new Set<number>(); for (const e of bridges) { const x = edgeAt.get(e); if (x !== undefined) bridgeEdge.add(x); }
  chains.forEach((c, i) => {
    const path = c.map((v) => V[v]), onRim = c.every((v) => rimV.has(v)), cls: RoadClass = main.has(i) ? 'main' : bank.has(i) || bridgeEdge.has(i) ? 'street' : rc() < (era === 'medieval' ? 0.45 : era === 'modern' ? 0.12 : 0.2) && !onRim ? 'alley' : 'street', a = nodeOf.get(c[0])!, b = nodeOf.get(c[c.length - 1])!;
    const wide = era === 'medieval' && !bank.has(i) && !bridgeEdge.has(i) && path.every((p) => len(p) > OLD_TOWN), k = wide && cls === 'alley' ? 'street' : cls, N = ROAD.modern[k];
    m.edges.push({ id: i, a, b, cls: k, path, len: length(path), road: W[k][0], walk: wide ? (N[0] + N[1] * 2 - W[k][0]) / 2 : W[k][1], bridge: bridgeEdge.has(i), open: main.has(i), cars: true, lanes: [-1, -1], walks: [-1, -1] }); m.nodes[a].edges.push(i); if (b !== a) m.nodes[b].edges.push(i);
  });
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
      const f = E[(i + 1) % k], u = dirAt(e, n.id), v = dirAt(f, n.id), he = e.road / 2 + e.walk / 2, hf = f.road / 2 + f.walk / 2, cap = Math.min(16, e.len * 0.36, f.len * 0.36), X = k > 1 ? cross(u, v) : 0, Y = dot(u, v), lim = (x: number) => Math.max(-cap, Math.min(cap, x));
      const S = (q: Edge, x: number) => setback.set(`${n.id}:${q.id}`, Math.min(q.len * 0.36, Math.max(setback.get(`${n.id}:${q.id}`) ?? 0, x))); S(e, Math.max(0, meet(X, Y, e.road / 2, f.road / 2))); S(f, Math.max(0, meet(X, Y, f.road / 2, e.road / 2)));
      return { u, v, he, hf, straight: Math.abs(X) < 0.35 && Y < 0, t: lim(meet(X, Y, he, hf)), s: lim(meet(X, Y, hf, he)) };
    });
    gaps.forEach((g, i) => {
      const j = (i + 1) % k, e = E[i], f = E[j];
      if (k > 2 && g.straight) { // mặt phẳng của ngã ba: tách hai góc để vạch sang đường vuông góc với đường
        const p = gaps[(i + k - 1) % k], q = gaps[j], te = Math.max(1.5, Math.min(e.len * 0.36, p.straight ? g.he : p.s)), tf = Math.max(1.5, Math.min(f.len * 0.36, q.straight ? g.hf : q.t));
        L[i] = newWalkNode(add(add(n.at, g.u, te), left(g.u), g.he)); Rr[j] = newWalkNode(add(add(n.at, g.v, tf), left(g.v), -g.hf)); addWalk(L[i], Rr[j], [m.walkNodes[L[i]].at, m.walkNodes[Rr[j]].at], 'side', e.id, n.id);
      } else L[i] = Rr[j] = newWalkNode(k > 1 && (g.t || g.s) ? mix(add(add(n.at, g.u, g.t), left(g.u), g.he), add(add(n.at, g.v, g.s), left(g.v), -g.hf), 0.5) : add(n.at, norm(add(left(g.u), left(g.v), -1)), (g.he + g.hf) / 2));
    });
    E.forEach((e, i) => { corner.set(`${n.id}:${e.id}`, [L[i], Rr[i]]); if (k > 2) { const s = `${n.id}:${e.id}`; setback.set(s, Math.min(e.len * 0.42, setback.get(s)! + e.walk + 0.6)); } });
    if (k > 1) E.forEach((e, i) => { if (k === 2 && i) return; addWalk(L[i], Rr[i], [m.walkNodes[L[i]].at, m.walkNodes[Rr[i]].at], 'cross', e.id, n.id); });
  }
  for (const e of m.edges) {
    const h = e.road / 2 + e.walk / 2, A = corner.get(`${e.a}:${e.id}`)!, B = corner.get(`${e.b}:${e.id}`)!;
    for (const s of [0, 1] as const) { const a = A[s], b = B[1 - s], p = offset(e.path, s ? -h : h); const mid_ = p.slice(1, -1); e.walks[s] = addWalk(a, b, [m.walkNodes[a].at, ...mid_, m.walkNodes[b].at], 'side', e.id); }
    const sa = setback.get(`${e.a}:${e.id}`)!, sb = setback.get(`${e.b}:${e.id}`)!, P = trim(e.path, sa, sb), back = [...P].reverse();
    for (const d of [0, 1] as const) { const path = offset(d ? back : P, -e.road / 4), id = m.lanes.length; m.lanes.push({ id, edge: e.id, dir: d ? -1 : 1, path, len: length(path), speed: W[e.cls][2], turns: [] }); e.lanes[d] = id; }
  }
  for (const n of m.nodes) for (const i of n.edges) for (const o of n.edges) {
    const x = m.edges[i], y = m.edges[o], A = m.lanes[x.b === n.id ? x.lanes[0] : x.lanes[1]], B = m.lanes[y.a === n.id ? y.lanes[0] : y.lanes[1]], { path, s, f } = bend(A.path, B.path), id = m.turns.length;
    m.turns.push({ id, node: n.id, from: A.id, to: B.id, side: i === o ? 'back' : Math.abs(s) < 0.5 && f > 0 ? 'straight' : s > 0 ? 'left' : 'right', path, len: length(path) }); A.turns.push(id);
  }

  // ---- khu và phân khu
  const R = Math.max(...V.map(len)); m.half = R + (era === 'medieval' ? 34 : 22);
  const roots = [...new Set(F.map((_, i) => find(i)))].sort((a, b) => a - b);
  const runs = (l: number[]): Side[] => {
    const n = l.length, at = (i: number) => V[l[((i % n) + n) % n]], sharp = (i: number) => dot(norm(sub(at(i), at(i - 1))), norm(sub(at(i + 1), at(i)))) < 0.9, s0 = Math.max(0, l.findIndex((_, i) => sharp(i))), out: Side[] = [];
    for (let i = 0; i < n; i++) { const j = s0 + i, e = edgeAt.get(key(l[j % n], l[(j + 1) % n])) ?? -1; if (i === 0 || sharp(j)) out.push({ edge: [], pts: [at(j)], len: 0 }); const o = out[out.length - 1]; o.edge.push(e); o.pts.push(at(j + 1)); o.len += dist(at(j), at(j + 1)); }
    return out;
  };
  for (const g of roots) { const l = loopOf([g])!, poly = l.map((v) => V[v]); const sides = runs(l); m.blocks.push({ id: m.blocks.length, poly, area: area(poly), zone: wet.has(g) ? 'water' : g === hall ? 'plaza' : 'field', open: g === hall, lots: [], edges: [...new Set(sides.flatMap((s) => s.edge).filter((x) => x >= 0))], sides }); }
  // đường ra khỏi thành phố: từ cổng thẳng ra ngoài, để người và hàng đi vào từ chân trời
  for (const n of m.nodes) if (n.gate) { const d = norm(n.edges.reduce((s: Vec, i) => sub(s, dirAt(m.edges[i], n.id)), [0, 0] as Vec)), o = norm(n.at), h = dot(d, o) > 0.3 && len(d) > 0.1 ? norm(add(d, o)) : o; m.exits.push({ node: n.id, path: [n.at, add(n.at, h, 26), add(add(n.at, h, 60), left(h), 8), add(add(n.at, h, 130), left(h), 6)] }); }
  // mặt nước
  const rungs = M.rungs, quay = W.street[0] / 2 + W.street[1] + 0.4;
  const A = rungs.map(([a, b]) => add(V[a], norm(sub(V[b], V[a])), quay)), B = rungs.map(([a, b]) => add(V[b], norm(sub(V[a], V[b])), quay));
  if (M.ring) m.water.push([...A, A[0], B[0], ...[...B].reverse()]); else { const n = rungs.length - 1, ends = [add(mix(A[0], B[0], 0.5), norm(sub(mix(A[0], B[0], 0.5), mix(A[1], B[1], 0.5))), 150), add(mix(A[n], B[n], 0.5), norm(sub(mix(A[n], B[n], 0.5), mix(A[n - 1], B[n - 1], 0.5))), 150)], h0 = sub(B[0], A[0]), h1 = sub(B[n], A[n]); m.water.push([add(ends[0], h0, -0.5), ...A, add(ends[1], h1, -0.5), add(ends[1], h1, 0.5), ...[...B].reverse(), add(ends[0], h0, 0.5)]); }
  return m;
}
