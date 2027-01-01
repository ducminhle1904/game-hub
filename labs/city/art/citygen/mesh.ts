// Lưới tứ giác cho ba kiểu phố. Cả ba trả cùng một dạng nên phần sau dùng chung: dải nước là một chuỗi mặt kề nhau, bậc ngang của dải là chỗ có thể bắc cầu.
import { add, area, dist, left, len, mix, norm, rng, sub } from './geo.ts';
import type { Era, Vec } from './types.ts';

export interface Mesh { V: Vec[]; F: number[][]; /** mặt nước theo thứ tự dòng chảy */ water: number[]; /** các bậc ngang của dải nước, bậc i nằm giữa mặt i-1 và i */ rungs: [number, number][]; ring: boolean; plaza: number[]; /** cạnh bỏ ngay từ đầu, chỉ để đường cong có thêm điểm uốn */ pre: [number, number][] }
const TAU = Math.PI * 2;
/** Thành phố lập từ trung cổ còn phải sống tới tương lai: ngoài bán kính này phố thẳng, khu to hơn và lộ giới chừa sẵn cho đường hiện đại (vỉa hè đất rộng, sau này lấn vào mà mở lòng đường). */
export const OLD_TOWN = 125;
/** Làm tròn 1/1024 m: sin, cos lệch một nấc giữa các trình duyệt cũng không đổi bản đồ. */
const snap = (V: Vec[]): Vec[] => V.map((p) => [Math.round(p[0] * 1024) / 1024, Math.round(p[1] * 1024) / 1024]);
export const key = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);

/** Trung cổ: lưới lục giác tam giác, ghép ngẫu nhiên từng cặp thành tứ giác, chia nhỏ, rồi nắn cho gần vuông (cách của Oskar Stålberg). */
function organic(R: number, side: number, river: number, r: () => number): Mesh {
  const V: Vec[] = [], id = new Map<string, number>(), at = (q: number, s: number) => { const k = `${q},${s}`; let i = id.get(k); if (i === undefined) { i = V.length; id.set(k, i); V.push([side * (q + s / 2), (side * s * Math.sqrt(3)) / 2]); } return i; };
  const tris: number[][] = [];
  for (let q = -R; q < R; q++) for (let s = -R; s < R; s++) {
    if (Math.abs(q + s) <= R && Math.abs(q + 1 + s) <= R && Math.abs(q + s + 1) <= R) tris.push([at(q, s), at(q + 1, s), at(q, s + 1)]);
    if (Math.abs(q + 1 + s) <= R && Math.abs(q + s + 2) <= R && Math.abs(q + s + 1) <= R) tris.push([at(q + 1, s), at(q + 1, s + 1), at(q, s + 1)]);
  }
  const by = new Map<number, number[]>(); tris.forEach((t, i) => t.forEach((a, k) => { const e = key(a, t[(k + 1) % 3]); by.set(e, [...(by.get(e) ?? []), i]); }));
  const es = [...by.entries()].filter(([, f]) => f.length === 2); for (let i = es.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [es[i], es[j]] = [es[j], es[i]]; }
  // lõi ghép ngẫu nhiên nên phố ngoằn ngoèo; ra khỏi phố cổ thì mỗi phía bỏ cùng một hướng cạnh, thành lưới đều: khu mở về sau được quy hoạch chứ không mọc tự do
  const turn = r() * TAU, tidy = (e: number) => { const a = V[Math.floor(e / 65536)], b = V[e % 65536], c = mix(a, b, 0.5); if (len(c) < OLD_TOWN * 0.92) return 1; const side_ = Math.floor((((Math.atan2(c[1], c[0]) + turn) / TAU + 2) % 1) * 3), d = ((Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (TAU / 6)) % 3) + 3) % 3; return d === side_ ? 0 : 2; };
  es.sort((p, q) => tidy(p[0]) - tidy(q[0]));
  const used = new Set<number>(), polys: number[][] = [];
  for (const [e, [f, g]] of es) {
    if (used.has(f) || used.has(g)) continue; used.add(f); used.add(g);
    const a = Math.floor(e / 65536), b = e % 65536, t = tris[f], k = t.findIndex((x) => x !== a && x !== b), far = tris[g].find((x) => x !== a && x !== b)!;
    polys.push([t[k], t[(k + 1) % 3], far, t[(k + 2) % 3]]);
  }
  tris.forEach((t, i) => used.has(i) || polys.push(t));
  const half = new Map<number, number>(), F: number[][] = [];
  const m = (a: number, b: number) => { const k = key(a, b); let i = half.get(k); if (i === undefined) { i = V.length; half.set(k, i); V.push(mix(V[a], V[b], 0.5)); } return i; };
  for (const p of polys) { const c = V.length; V.push([p.reduce((s, i) => s + V[i][0], 0) / p.length, p.reduce((s, i) => s + V[i][1], 0) / p.length]); p.forEach((a, i) => F.push([a, m(a, p[(i + 1) % p.length]), c, m(p[(i + p.length - 1) % p.length], a)])); }
  // viền ngoài kéo về hình tròn hơi méo để tường thành cong
  const rim = new Map<number, number>(); F.forEach((f) => f.forEach((a, i) => { const k = key(a, f[(i + 1) % 4]); rim.set(k, (rim.get(k) ?? 0) + 1); }));
  const edge = new Set<number>(); for (const [k, n] of rim) if (n === 1) { edge.add(Math.floor(k / 65536)); edge.add(k % 65536); }
  const ph = r() * TAU, rad = side * R * 0.93, rimAt = (p: Vec): Vec => { const a = Math.atan2(p[1], p[0]), q = rad * (1 + 0.055 * Math.sin(2 * a + ph) + 0.035 * Math.sin(3 * a + ph * 2)); return [q * Math.cos(a), q * Math.sin(a)]; };
  // chọn dải nước trước khi nắn, để lưới tự dàn ra quanh sông
  const strip = pickStrip(V, F, r, rad), rungs = strip.rungs;
  let P = V.slice();
  for (let it = 0; it < 90; it++) {
    const f: [number, number][] = P.map(() => [0, 0]), n = P.map(() => 0);
    for (const q of F) {
      const c: Vec = [(P[q[0]][0] + P[q[1]][0] + P[q[2]][0] + P[q[3]][0]) / 4, (P[q[0]][1] + P[q[1]][1] + P[q[2]][1] + P[q[3]][1]) / 4];
      let x = 0, y = 0; q.forEach((a, i) => { const d = sub(P[a], c), e: Vec = i === 0 ? d : i === 1 ? [d[1], -d[0]] : i === 2 ? [-d[0], -d[1]] : [-d[1], d[0]]; x += e[0] / 4; y += e[1] / 4; });
      const l = Math.sqrt(x * x + y * y) || 1, z = (side / 2) * 0.72 / l; x *= 0.5 + 0.5 * z; y *= 0.5 + 0.5 * z;
      q.forEach((a, i) => { const e = i === 0 ? [x, y] : i === 1 ? [-y, x] : i === 2 ? [-x, -y] : [y, -x]; f[a][0] += c[0] + e[0] - P[a][0]; f[a][1] += c[1] + e[1] - P[a][1]; n[a]++; });
    }
    P = P.map((p, i) => { const q: Vec = [p[0] + (f[i][0] / n[i]) * 0.35, p[1] + (f[i][1] / n[i]) * 0.35]; return edge.has(i) ? mix(q, rimAt(q), 0.5) : q; });
    for (const [a, b] of rungs) { const c = mix(P[a], P[b], 0.5), d = norm(sub(P[b], P[a])); P[a] = mix(P[a], add(c, d, -river / 2), 0.6); P[b] = mix(P[b], add(c, d, river / 2), 0.6); }
  }
  for (const [a, b] of rungs) { const c = mix(P[a], P[b], 0.5), d = norm(sub(P[b], P[a])); P[a] = add(c, d, -river / 2); P[b] = add(c, d, river / 2); }
  // quảng trường: hai mặt kề nhau gần tâm nhất, không phải nước
  const cen = (f: number[]) => Math.abs(f.reduce((s, i) => s + P[i][0], 0)) ** 2 + f.reduce((s, i) => s + P[i][1], 0) ** 2, ord = F.map((_, i) => i).filter((i) => !strip.faces.includes(i)).sort((a, b) => cen(F[a]) - cen(F[b]) || a - b), p0 = ord[0];
  const p1 = ord.find((i) => i !== p0 && F[i].filter((a) => F[p0].includes(a)).length === 2)!;
  return { V: snap(P), F, water: strip.faces, rungs, ring: false, plaza: [p0, p1], pre: [] };
}

/** Đi từ một cạnh biên qua cạnh đối của từng tứ giác tới biên bên kia: dải nào cũng tự khép ở biên nên sông luôn chảy ra ngoài. */
function pickStrip(V: Vec[], F: number[][], r: () => number, rad: number) {
  const by = new Map<number, number[]>(); F.forEach((f, i) => f.forEach((a, k) => { const e = key(a, f[(k + 1) % 4]); by.set(e, [...(by.get(e) ?? []), i]); }));
  const all: { faces: number[]; rungs: [number, number][]; near: number }[] = [];
  F.forEach((f, i) => f.forEach((a, k) => {
    if (by.get(key(a, f[(k + 1) % 4]))!.length !== 1) return;
    const faces: number[] = []; let L = a, Q = f[(k + 1) % 4], g = i; const rungs: [number, number][] = [[L, Q]];
    for (;;) {
      if (faces.includes(g)) return; faces.push(g);
      const h = F[g], n = h.indexOf(L); [L, Q] = h[(n + 1) % 4] === Q ? [h[(n + 3) % 4], h[(n + 2) % 4]] : [h[(n + 1) % 4], h[(n + 2) % 4]]; rungs.push([L, Q]);
      const nx = by.get(key(L, Q))!.find((x) => x !== g); if (nx === undefined) break; g = nx;
    }
    if (new Set(rungs.flat()).size !== rungs.length * 2) return; // sông tự chạm mình ở một đỉnh thì bờ bị thắt
    all.push({ faces, rungs, near: Math.min(...rungs.map(([p, q]) => Math.sqrt((V[p][0] + V[q][0]) ** 2 + (V[p][1] + V[q][1]) ** 2) / 2)) / rad });
  }));
  const good = all.filter((s) => s.near > 0.22 && s.near < 0.62 && s.faces.length > 5), pool = good.length ? good : all;
  return pool[Math.floor(r() * pool.length)];
}

/** Hiện đại: lưới chữ nhật, cỡ ô không đều, cả lưới uốn nhẹ; một cột hẹp là sông. */
function grid(nx: number, ny: number, river: number, r: () => number): Mesh {
  const col = 1 + Math.floor(r() * 2) + (nx > 5 ? 1 : 0), xs = [0], ys = [0];
  for (let i = 0; i <= nx; i++) xs.push(xs[i] + (i === col ? river : 50 + r() * 22)); for (let j = 0; j < ny; j++) ys.push(ys[j] + 44 + r() * 14);
  const W = xs[nx + 1], H = ys[ny], a = r() * TAU, b = r() * TAU, turn = (r() - 0.5) * 0.3, V: Vec[] = [], F: number[][] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx + 1; i++) {
    const x = xs[i] - W / 2, y = ys[j] - H / 2, X = x + 9 * Math.sin((y / H) * 4.2 + a), Y = y + 7 * Math.sin((x / W) * 4.6 + b);
    V.push([X * Math.cos(turn) - Y * Math.sin(turn), X * Math.sin(turn) + Y * Math.cos(turn)]);
  }
  const N = nx + 2, at = (i: number, j: number) => j * N + i;
  for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) F.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
  const water = Array.from({ length: ny }, (_, j) => j * (nx + 1) + col), rungs = Array.from({ length: ny + 1 }, (_, j) => [at(col, j), at(col + 1, j)] as [number, number]);
  const cj = Math.floor(ny / 2), ci = Math.min(nx, Math.max(col + 1, Math.round(nx / 2)));
  return { V: snap(V), F, water, rungs, ring: false, plaza: [cj * (nx + 1) + ci], pre: [] };
}

/** Tương lai: vòng đồng tâm và nan hoa quanh một quảng trường tròn; vòng hẹp là kênh nước. */
function radial(n: number, radii: number[], canal: number, r: () => number): Mesh {
  const V: Vec[] = [], F: number[][] = [], ph = r() * TAU, tilt = r() * TAU, squash = 0.88 + r() * 0.1;
  radii.forEach((R, k) => { for (let i = 0; i < n; i++) { const a = tilt + (TAU * i) / n, q = R * (1 + 0.03 * k * Math.sin(2 * a + ph)); V.push([q * Math.cos(a), q * Math.sin(a) * squash]); } });
  F.push(Array.from({ length: n }, (_, i) => i));
  for (let k = 0; k + 1 < radii.length; k++) for (let i = 0; i < n; i++) F.push([k * n + i, (k + 1) * n + i, (k + 1) * n + ((i + 1) % n), k * n + ((i + 1) % n)]);
  // nửa số nan hoa chỉ để vòng tròn cong; vòng trong bỏ thêm cho khu đủ rộng, vòng ngoài lệch nan cho phố khỏi thẳng tắp
  const pre: [number, number][] = []; for (let k = 0; k + 1 < radii.length; k++) for (let i = 0; i < n; i++) if (k !== canal && (k === 0 ? i % 4 : (i + (k > 2 ? 1 : 0)) % 2)) pre.push([k * n + i, (k + 1) * n + i]);
  return { V: snap(V), F, water: Array.from({ length: n }, (_, i) => 1 + canal * n + i), rungs: Array.from({ length: n }, (_, i) => [canal * n + i, (canal + 1) * n + i]), ring: true, plaza: [0], pre };
}

export function buildMesh(era: Era, r: () => number, k: number): Mesh {
  const m = era === 'medieval' ? organic(5, 46 * k, 19, r) : era === 'modern' ? grid(7, 7, 27, r) : radial(24, [27, 66, 92, 136, 180, 226, 270].map((x) => x * k), 1, r);
  for (const f of m.F) if (area(f.map((i) => m.V[i])) < 0) f.reverse();
  return m;
}
export { dist, left };
