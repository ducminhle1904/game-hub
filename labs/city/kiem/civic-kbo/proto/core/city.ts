// Bản đồ đường và tìm đường. Bản thử tự sinh lưới méo; bản thật nhận bản đồ của nhóm art, miễn có nút, cạnh và cửa nhà nằm trên cạnh.
import type { CityMap, Edge, Node, Place, Route } from './types.ts';
import { unit } from './rand.ts';

/** số xe một làn xe chịu được trong nửa giờ trước khi bắt đầu chậm */ export const LANE = 8;

const BLOCK = 110;
/** số chỗ dựng nhà mỗi bên một đoạn đường */ export const LOTS = 4;

/** quét từ mọi đích: dist[u*n+d] là mét, next[u*n+d] là nút kế trên đường tới d. Đoạn bị chặn tính đắt gấp 40 lần nên chỉ đi khi hết lối */
export const reroute = (m: CityMap): void => {
  const n = m.nodes.length, q = new Int32Array(n * 8), inq = new Uint8Array(n), shut = new Set(m.blocked);
  for (let d = 0; d < n; d++) {
    for (let u = 0; u < n; u++) m.dist[u * n + d] = Infinity;
    m.dist[d * n + d] = 0; m.next[d * n + d] = d;
    let h = 0, t = 0; q[t++] = d;
    while (h !== t) {
      const u = q[h++ % q.length]; inq[u] = 0; const du = m.dist[u * n + d];
      for (const e of m.adj[u]) {
        if (!m.open[e]) continue;
        const { a, b, len } = m.edges[e], v = a === u ? b : a, c = du + (shut.has(e) ? len * 40 : len);
        if (c < m.dist[v * n + d]) { m.dist[v * n + d] = c; m.next[v * n + d] = u; if (!inq[v]) { inq[v] = 1; q[t++ % q.length] = v; } }
      }
    }
  }
};

export const buildMap = (seed: number, lots: number): CityMap => {
  let w = 3; while (2 * w * (w - 1) * LOTS * 2 < lots * 1.25) w++;
  const nodes: Node[] = [], edges: Edge[] = [];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) nodes.push({ x: Math.round((x + (unit(seed, 1, x, y) - 0.5) * 0.35) * BLOCK), y: Math.round((y + (unit(seed, 2, x, y) - 0.5) * 0.35) * BLOCK) });
  const link = (a: number, b: number) => { const dx = nodes[a].x - nodes[b].x, dy = nodes[a].y - nodes[b].y; edges.push({ a, b, len: Math.round(Math.sqrt(dx * dx + dy * dy)) }); };
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, inner = x > 0 && y > 0 && x < w - 2 && y < w - 2;
    // bỏ lác đác vài đoạn ở giữa cho phố bớt đều, không bao giờ bỏ hai đoạn cùng một nút
    if (x < w - 1 && !(inner && (x + y) % 2 === 0 && unit(seed, 3, x, y) < 0.12)) link(i, i + 1);
    if (y < w - 1) link(i, i + w);
  }
  // một con sông chảy dọc giữa hai cột nút: đoạn nào cắt sông là chỗ bắc cầu được
  const n = nodes.length, col = Math.floor(w * 0.6) - 1, m: CityMap = { nodes, edges, adj: nodes.map(() => []), dist: new Float64Array(n * n), next: new Int16Array(n * n), blocked: [], onEdge: edges.map(() => []), open: edges.map(() => true), wet: edges.map((e) => e.b === e.a + 1 && e.a % w === col), lanes: edges.map(() => 1), flow: edges.map(() => 0), ft: edges.map(() => 0), cnt: edges.map(() => 0) };
  edges.forEach((e, i) => { m.adj[e.a].push(i); m.adj[e.b].push(i); });
  reroute(m);
  return m;
};

/** từ chỗ (e0, o0 mét tính từ đầu a) tới chỗ (e1, o1) */
export const route = (m: CityMap, e0: number, o0: number, e1: number, o1: number): Route => {
  if (e0 === e1) return { nodes: [], e0, o0, e1, o1, len: Math.abs(o0 - o1) };
  const n = m.nodes.length, A = m.edges[e0], B = m.edges[e1];
  let best = Infinity, u = 0, v = 0;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = i ? A.b : A.a, y = j ? B.b : B.a, c = (i ? A.len - o0 : o0) + m.dist[x * n + y] + (j ? B.len - o1 : o1);
    if (c < best) { best = c; u = x; v = y; }
  }
  const nodes = [u];
  let len = (u === A.a ? o0 : A.len - o0) + (v === B.a ? o1 : B.len - o1);
  while (u !== v) { const w = m.next[u * n + v]; len += edgeLen(m, u, w); u = w; nodes.push(u); }
  return { nodes, e0, o0, e1, o1, len };
};
export const edgeOf = (m: CityMap, u: number, v: number): number => { for (const e of m.adj[u]) { const E = m.edges[e]; if ((E.a === u && E.b === v) || (E.b === u && E.a === v)) return e; } return -1; };
const edgeLen = (m: CityMap, u: number, v: number): number => m.edges[edgeOf(m, u, v)].len;

/** đang ở đâu sau khi đi được `s` mét: đoạn nào, cách đầu a bao nhiêu mét */
export const along = (m: CityMap, r: Route, s: number): { edge: number; off: number } => {
  if (!r.nodes.length) return { edge: r.e0, off: r.o1 > r.o0 ? Math.min(r.o1, r.o0 + s) : Math.max(r.o1, r.o0 - s) };
  const A = m.edges[r.e0], first = r.nodes[0] === A.a ? r.o0 : A.len - r.o0;
  if (s < first) return { edge: r.e0, off: r.nodes[0] === A.a ? r.o0 - s : r.o0 + s };
  s -= first;
  for (let i = 1; i < r.nodes.length; i++) {
    const e = edgeOf(m, r.nodes[i - 1], r.nodes[i]), E = m.edges[e];
    if (s < E.len) return { edge: e, off: E.a === r.nodes[i - 1] ? s : E.len - s };
    s -= E.len;
  }
  const B = m.edges[r.e1], end = r.nodes[r.nodes.length - 1];
  return { edge: r.e1, off: end === B.a ? Math.min(s, r.o1) : Math.max(B.len - s, r.o1) };
};
export const xy = (m: CityMap, edge: number, off: number): Node => { const E = m.edges[edge], a = m.nodes[E.a], b = m.nodes[E.b], k = off / E.len; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };

/** mét đường đi giữa hai nơi, không dựng lộ trình */
export const metres = (m: CityMap, p: Place, q: Place): number => {
  if (p.edge === q.edge) return Math.abs(p.off - q.off);
  const n = m.nodes.length, A = m.edges[p.edge], B = m.edges[q.edge];
  let best = Infinity;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) best = Math.min(best, (i ? A.len - p.off : p.off) + m.dist[(i ? A.b : A.a) * n + (j ? B.b : B.a)] + (j ? B.len - q.off : q.off));
  return best;
};
/** chia chỗ dựng nhà: gần trung tâm trước, trả về [cạnh, mét, bên nào] */
export const lots = (m: CityMap, seed: number): { edge: number; off: number; side: 1 | -1; d: number }[] => {
  const c = m.nodes.reduce((s, n) => ({ x: s.x + n.x / m.nodes.length, y: s.y + n.y / m.nodes.length }), { x: 0, y: 0 });
  const out: { edge: number; off: number; side: 1 | -1; d: number }[] = [];
  m.edges.forEach((E, edge) => {
    for (let i = 0; i < LOTS; i++) for (const side of [1, -1] as const) {
      const off = Math.round((E.len * (i + 0.8)) / (LOTS + 0.6)), p = xy(m, edge, off), dx = p.x - c.x, dy = p.y - c.y;
      out.push({ edge, off, side, d: Math.sqrt(dx * dx + dy * dy) * (0.8 + 0.4 * unit(seed, 5, edge, i * 2 + side)) });
    }
  });
  return out.sort((a, b) => a.d - b.d);
};

/** xe chạy hết lộ trình mất bao nhiêu giây khi đường đang đông thế này. `add`: chuyến này có góp thêm vào chỗ đông không; `feel` 0..1: bị kẹt ảnh hưởng bao nhiêu (xe cứu thương luồn được) */
export const haul = (m: CityMap, r: Route, v: number, cap: number, t: number, add: boolean, feel = 1): number => {
  let s = 0;
  const go = (e: number, len: number) => {
    const f = Math.max(0, m.flow[e] * (1 - (t - m.ft[e]) / 1800)), x = f / (m.lanes[e] * LANE * cap), jam = 1 + feel * Math.min(20, 0.8 * x * x * x);
    s += (len / v) * jam; if (add) { m.flow[e] = f + 1; m.ft[e] = t; m.cnt[e]++; }
  };
  if (!r.nodes.length) { go(r.e0, r.len); return s; }
  const A = m.edges[r.e0], B = m.edges[r.e1], end = r.nodes[r.nodes.length - 1];
  go(r.e0, r.nodes[0] === A.a ? r.o0 : A.len - r.o0); for (let i = 1; i < r.nodes.length; i++) { const e = edgeOf(m, r.nodes[i - 1], r.nodes[i]); go(e, m.edges[e].len); } go(r.e1, end === B.a ? r.o1 : B.len - r.o1);
  return s;
};
