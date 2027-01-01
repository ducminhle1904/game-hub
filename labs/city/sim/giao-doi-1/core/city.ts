// Hai lưới đường lấy từ bản đồ của `art`: vỉa hè (hai chiều, cho người) và làn xe (một chiều, nối nhau bằng chỗ rẽ).
// Vị trí của người và xe luôn là "liên kết nào, mét thứ mấy", nên chỗ đứng trong mô phỏng cũng chính là chỗ đứng trên màn hình.
import type { CityMap, Net, Route, Spot, Vec } from './types.ts';

/** quét từ mọi đích. Đoạn bị chặn tính đắt gấp 40 lần nên chỉ đi khi hết lối */
export const sweepNet = (g: Net, shut: ReadonlySet<number>): void => {
  const n = g.n, back: [u: number, cost: number, link: number][][] = Array.from({ length: n }, () => []), q = new Int32Array(n + 1), inq = new Uint8Array(n);
  for (let u = 0; u < n; u++) for (const [v, c, l] of g.arc[u]) back[v].push([u, shut.has(g.road[l]) || shut.has(g.road[g.lane ? v : l]) ? c * 40 : c, l]);
  g.dist.fill(Infinity); g.next.fill(-1);
  for (let d = 0; d < n; d++) {
    g.dist[d * n + d] = 0; let h = 0, t = 0, k = 1; q[t++] = d; inq[d] = 1;
    while (k) {
      const v = q[h]; h = h === n ? 0 : h + 1; k--; inq[v] = 0; const dv = g.dist[v * n + d];
      for (const [u, c, l] of back[v]) if (dv + c < g.dist[u * n + d]) { g.dist[u * n + d] = dv + c; g.next[u * n + d] = l; if (!inq[u]) { inq[u] = 1; q[t] = u; t = t === n ? 0 : t + 1; k++; } }
    }
  }
};
/** chỉ lưới xe đổi khi đường bị chặn: người đi bộ lách qua được trên vỉa hè */
export const reroute = (m: CityMap): void => sweepNet(m.ride, new Set(m.blocked));

type Way = [len: number, u: number, v: number];
const walkWay = (m: CityMap, p: Spot, q: Spot): Way => {
  const g = m.walk, L = g.len, best: Way = [Infinity, -1, -1];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const u = i ? g.b[p.wl] : g.a[p.wl], v = j ? g.b[q.wl] : g.a[q.wl], c = (i ? L[p.wl] - p.wo : p.wo) + g.dist[u * g.n + v] + (j ? L[q.wl] - q.wo : q.wo);
    if (c < best[0]) { best[0] = c; best[1] = u; best[2] = v; }
  }
  if (p.wl === q.wl && Math.abs(p.wo - q.wo) <= best[0]) { best[0] = Math.abs(p.wo - q.wo); best[1] = -1; }
  return best;
};
/** mét đi bộ giữa hai nơi, tính cả từ ngưỡng cửa ra vỉa hè */
export const metres = (m: CityMap, p: Spot, q: Spot): number => (p === q ? 0 : walkWay(m, p, q)[0] + p.stub + q.stub);
/** mét xe chạy: làn một chiều nên đi và về khác nhau, có khi phải vòng cả khu phố */
export const rideM = (m: CityMap, p: Spot, q: Spot): number => {
  if (p.rl === q.rl && q.ro >= p.ro) return q.ro - p.ro;
  const g = m.ride, L = g.len; if (p.rl === q.rl) { let c = Infinity; for (const [v, k] of g.arc[p.rl]) c = Math.min(c, k + g.dist[v * g.n + q.rl]); return L[p.rl] - p.ro + c - L[q.rl] + q.ro; }
  return L[p.rl] - p.ro + g.dist[p.rl * g.n + q.rl] - L[q.rl] + q.ro;
};
export const route = (m: CityMap, net: 0 | 1, p: Spot, q: Spot): Route => {
  const seg: number[] = [];
  if (net === 0) {
    const g = m.walk, L = g.len, [c, u0, v] = walkWay(m, p, q); let u = u0;
    if (u < 0) seg.push(p.wl, p.wo, q.wo); else {
      seg.push(p.wl, p.wo, u === g.a[p.wl] ? 0 : L[p.wl]);
      while (u !== v) { const l = g.next[u * g.n + v], fwd = g.a[l] === u; seg.push(l, fwd ? 0 : L[l], fwd ? L[l] : 0); u = fwd ? g.b[l] : g.a[l]; }
      seg.push(q.wl, v === g.a[q.wl] ? 0 : L[q.wl], q.wo);
    }
    return { net, seg, s0: p.stub, s1: q.stub, len: c + p.stub + q.stub, a: [p.x, p.y], b: [q.x, q.y] };
  }
  const g = m.ride, L = g.len, end = q.rl; let u = p.rl, len = 0;
  const add = (l: number, a: number, b: number) => { seg.push(l, a, b); len += b - a; };
  if (u === end && q.ro >= p.ro) add(u, p.ro, q.ro); else {
    add(u, p.ro, L[u]);
    let first = u === end;
    while (u !== end || first) {
      let t = -1, to = -1;
      if (first) { let c = Infinity; for (const [v, k, l] of g.arc[u]) if (k + g.dist[v * g.n + end] < c) { c = k + g.dist[v * g.n + end]; t = l; to = v; } first = false; } else { t = g.next[u * g.n + end]; to = g.b[t]; }
      add(t, 0, L[t]); u = to; if (u !== end) add(u, 0, L[u]);
    }
    add(end, 0, q.ro);
  }
  // từ cửa ra chỗ xe đậu và ngược lại: xe đứng yên trong quãng này
  const walkOut = (x: Spot): number => { const [a, b] = xy(m, 1, x.rl, x.ro); return q16(Math.sqrt((a - x.x) ** 2 + (b - x.y) ** 2)); }, s0 = walkOut(p), s1 = walkOut(q);
  return { net, seg, s0, s1, len: len + s0 + s1, a: [p.x, p.y], b: [q.x, q.y] };
};

export const pointOn = (p: readonly Vec[], s: number): Vec => {
  for (let i = 0; i + 1 < p.length; i++) { const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.sqrt(dx * dx + dy * dy); if (s <= l || i + 2 === p.length) { const k = l ? Math.min(1, Math.max(0, s / l)) : 0; return [p[i][0] + dx * k, p[i][1] + dy * k]; } s -= l; }
  return p[0];
};
/** điểm gần nhất trên đường gấp khúc: [cách bao xa, mét thứ mấy] */
export const nearOn = (p: readonly Vec[], x: number, y: number): [d: number, s: number] => {
  let d = Infinity, s = 0, run = 0;
  for (let i = 0; i + 1 < p.length; i++) { const ex = p[i + 1][0] - p[i][0], ey = p[i + 1][1] - p[i][1], l2 = ex * ex + ey * ey, l = Math.sqrt(l2), k = l2 ? Math.min(1, Math.max(0, ((x - p[i][0]) * ex + (y - p[i][1]) * ey) / l2)) : 0, qx = p[i][0] + ex * k - x, qy = p[i][1] + ey * k - y, q = Math.sqrt(qx * qx + qy * qy); if (q < d) { d = q; s = run + k * l; } run += l; }
  return [d, s];
};
const netOf = (m: CityMap, r: Route): Net => (r.net ? m.ride : m.walk);
/** đi được `s` mét thì đang ở đâu. Ở ngay cửa thì tính là đầu đoạn đầu tiên */
export const along = (m: CityMap, r: Route, s: number): { link: number; off: number; road: number } => {
  s = Math.max(0, s - r.s0); const g = netOf(m, r), S = r.seg;
  for (let i = 0; i < S.length; i += 3) { const d = Math.abs(S[i + 2] - S[i + 1]); if (s <= d || i + 3 >= S.length) { const k = Math.min(s, d); return { link: S[i], off: S[i + 2] > S[i + 1] ? S[i + 1] + k : S[i + 1] - k, road: g.road[S[i]] }; } s -= d; }
  return { link: S[0], off: S[1], road: g.road[S[0]] };
};
export const xy = (m: CityMap, net: 0 | 1, link: number, off: number): Vec => pointOn((net ? m.ride : m.walk).path[link], off);
/** người đi được `s` mét thì đứng ở đâu, tính cả quãng từ ngưỡng cửa ra vỉa hè hay ra xe. `along` là chỗ của chiếc xe */
export const pointAt = (m: CityMap, r: Route, s: number): Vec => {
  const S = r.seg, end = r.len - r.s1, mix = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  if (s < r.s0) return mix(r.a, xy(m, r.net, S[0], S[1]), s / r.s0); if (s > end && r.s1 > 0) return mix(xy(m, r.net, S[S.length - 3], S[S.length - 1]), r.b, Math.min(1, (s - end) / r.s1));
  const a = along(m, r, s); return xy(m, r.net, a.link, a.off);
};
/** Xuống xe, lên xe là đi bộ: kéo dài hai đầu lộ trình xe để quãng đó mất đúng thời gian đi bộ. `k`: xe nhanh gấp mấy lần người */
export const onFoot = (r: Route, k: number): Route => { const s0 = q16(r.s0 * k), s1 = q16(r.s1 * k); return { ...r, s0, s1, len: r.len - r.s0 - r.s1 + s0 + s1 }; };
/** Xe tới ngã rẽ phải chậm lại: mỗi lần rẽ mất thêm `s` giây. Trả về tốc độ trung bình của cả quãng xe chạy, nên hình vẫn nội suy đều mà giờ tới thì đúng */
export const cruise = (m: CityMap, r: Route, v: number, s: number): number => { let n = 0; for (let i = 0; i < r.seg.length; i += 3) n += m.ride.bend[r.seg[i]]; const d = r.len - r.s0 - r.s1; return n ? d / (d / v + n * s) : v; };
/** chỗ một chiếc xe đang đứng, đổi ra một điểm mà cả người đi bộ lẫn xe cứu hộ đều tới được */
export const spotAt = (m: CityMap, r: Route, s: number): Spot => {
  const a = along(m, r, s), [x, y] = xy(m, r.net, a.link, a.off), g = m.ride, turn = a.link >= g.n, rl = turn ? g.a[a.link] : a.link;
  return { road: a.road, x, y, rl, ro: turn ? g.len[rl] : a.off, ...kerb(m, x, y, a.road) };
};
export const kerb = (m: CityMap, x: number, y: number, road = -1, on?: boolean[]): { wl: number; wo: number; stub: number } => {
  let wl = 0, wo = 0, stub = Infinity; const g = m.walk;
  for (let l = 0; l < g.len.length; l++) { if ((road >= 0 && g.road[l] !== road) || (on && !on[l])) continue; const [d, s] = nearOn(g.path[l], x, y); if (d < stub) { stub = d; wl = l; wo = Math.min(g.len[l], q16(s)); } }
  return stub === Infinity && road >= 0 ? kerb(m, x, y, -1, on) : { wl, wo, stub: q16(stub) };
};
export const lane = (m: CityMap, x: number, y: number, on?: boolean[]): { rl: number; ro: number; road: number } => { let rl = 0, ro = 0, b = Infinity; const g = m.ride; for (let l = 0; l < g.n; l++) { if (on && !on[l]) continue; const [d, s] = nearOn(g.path[l], x, y); if (d < b) { b = d; rl = l; ro = Math.min(g.len[l], q16(s)); } } return { rl, ro, road: g.road[rl] }; };
/** làm tròn 1/16 mét: bản đồ có dùng sin, cos nên bit cuối có thể lệch giữa các trình duyệt; làm tròn xong thì hết lệch */
export const q16 = (x: number): number => Math.round(x * 16) / 16;
/** cách nhau theo đường chim bay */
export const gap = (a: { x: number; y: number }, b: { x: number; y: number }): number => { const dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); };
