// Lưới ô cho thành phố cảng: biển ở phía đông (x dương), sông đổ ra biển, đất liền ở phía tây. Ba thời dùng chung một cách xếp, chỉ khác cách uốn.
// Ô đánh số (i, j): i đi từ bờ biển vào đất liền, j đi dọc bờ, từ rìa xa sông tới rìa bên kia sông. Gốc toạ độ ở giữa bãi cỏ chung.
// Các dải ô ghép thành khu ngay ở đây, nên khu tháp, sân bóng, cổng đôi luôn đủ rộng và phố chính luôn thẳng một mạch.
import { ROW } from './data.ts';
import { add, area, closer, dist, inside, left, mix, norm, rect, sub } from './geo.ts';
import type { Era, Vec } from './types.ts';

export interface Mesh {
  V: Vec[]; F: number[][]; /** khu của từng ô */ cell: number[]; wet: number; /** hai bờ sông ở từng bậc i: [bờ gần, bờ xa] */ rungs: [near: number, far: number][];
  plaza: number; /** ba khu tháp, đỉnh đứng trước */ tower: number[]; /** khu ghép riêng cho sân bóng, cổng đôi */ big: { stadium: number; arches: number };
  /** cạnh là phố chính */ main: Set<number>; /** phố cổ hẹp */ narrow: Set<number>; /** bậc sông có cầu: cầu treo, cầu gỗ ngày lập phố, cầu thứ ba, cầu để dành */ bridges: { great: number; wood: number; third: number; spare: number };
  gates: number[]; /** đỉnh dọc bờ biển, đi từ rìa xa sông */ coast: number[]; /** đỉnh chân bến: bến giữa, bến phía sông, bến khu tháp, cầu tàu dài, đê ra đảo tượng, mỏm hải đăng */ roots: number[]; /** hai vòng buýt, dãy đỉnh khép kín */ loops: number[][]; /** 1: sông ở phía bắc, -1: phía nam */ sign: 1 | -1;
}
const TAU = Math.PI * 2;
/** cạnh một ô, mét; ba ô là một khu tháp đủ hai hàng nhà 24 m */ const CELL = 26.5;
/** Làm tròn 1/1024 m: sin, cos lệch một nấc giữa các trình duyệt cũng không đổi bản đồ. */
const snap = (V: Vec[]): Vec[] => V.map((p) => [Math.round(p[0] * 1024) / 1024, Math.round(p[1] * 1024) / 1024]);
export const key = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export function buildMesh(era: Era, r: () => number): Mesh {
  const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)], sign = r() < 0.5 ? 1 : -1;
  // ---- các dải: bề ngang tính bằng ô
  const U = [3, 3, 3, ...pick([[2, 2, 2], [4, 2], [2, 4]])], south = pick([[2, 2, 2, 2], [3, 2, 2], [2, 3, 2], [2, 2, 3]]), old = pick([[2], [3], [2, 2]]), far = pick([[2, 2], [2, 3]]);
  const sum = (a: number[]) => a.reduce((s, x) => s + x, 0), I = sum(U), R = [...south, 3, 3, ...old, 1, ...far], J = sum(R), jT = sum(south), jC = jT + 3, jD = jC + 3, jR = jD + sum(old), jF = jR + 1 + far[0], vP = south.length + 1, vT = vP - 1, vW = vP + 1 + old.length;
  const cut = (a: number[]) => { const o = [0]; for (const x of a) o.push(o[o.length - 1] + x); return o; }, ui = cut(U), vj = cut(R), N = I + 1, at = (i: number, j: number) => j * N + i;
  // ---- toạ độ phẳng. Dải ngoài khu giữa rộng hẹp hơn nhau một chút
  const wide = U.map((_, u) => (u < 3 ? 1 : 0.94 + r() * 0.16)), tall = R.map((_, v) => (v === vT || v === vP || v === vW ? 1 : 0.95 + r() * 0.12)), xs = [0], ys = [0], W0 = 44;
  for (let u = 0; u < U.length; u++) for (let k = 0; k < U[u]; k++) xs.push(xs[xs.length - 1] - CELL * wide[u]); for (let v = 0; v < R.length; v++) for (let k = 0; k < R[v]; k++) ys.push(ys[ys.length - 1] + (v === vW ? W0 : CELL * tall[v]));
  const x0 = (xs[3] + xs[6]) / 2, y0 = (ys[jC] + ys[jD]) / 2, fan = era === 'future' ? 800 - x0 : 0, ph = [r() * TAU, r() * TAU, r() * TAU, r() * TAU, r() * TAU];
  /** sông rộng 66 m ở cửa cho tới qua cầu treo, còn 26 m ở thượng nguồn */ const river = (i: number) => (66 - 40 * ease((i - 3.4) / (I - 4))) * (fan ? fan / (fan - (xs[i] - x0)) : 1), bow = (i: number) => (i <= 3 ? 0 : 11 * ease((i - 3) / 3) * Math.sin(i * 0.55 + ph[4]));
  const [A, lx, ly] = { medieval: [10, 19, 27], modern: [6, 42, 55], future: [3, 40, 60] }[era];
  /** Phố uốn: mạnh ở phố cổ, nhẹ ở khu tháp và rìa. */
  const sway = (x: number, y: number): Vec => { const near = era === 'medieval' ? 0.42 + 0.58 * Math.exp(-((x + 20) ** 2 + (y - 85) ** 2) / 120 ** 2) : 1, k = A * near * (0.35 + 0.65 * ease(Math.abs(y - ys[jC] + y0) / 150)); return [k * (0.7 * Math.sin(y / lx + ph[0]) + 0.5 * Math.sin((x * 0.6 + y * 0.8) / ly + ph[1])), k * (0.7 * Math.sin(x / lx + ph[2]) + 0.5 * Math.sin((x * 0.8 - y * 0.6) / ly + ph[3]))]; };
  let V: Vec[] = [];
  for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) {
    const x = xs[i] - x0, mid = ys[jR] + W0 / 2 + bow(i) - y0, w = river(i); let y = ys[j] - y0;
    if (j <= jR) y += (mid - w / 2 - (ys[jR] - y0)) * (j / jR) ** 2; else y += (mid + w / 2 - (ys[jR + 1] - y0)) * (1 - 0.5 * ((j - jR - 1) / (J - jR - 1)));
    const bank = j === jR || j === jR + 1, d = sway(x, bank ? mid : y); let p: Vec = [x + d[0], y + d[1]];
    if (fan) { const q = fan - p[0], a = p[1] / fan; p = [fan - q * Math.cos(a), q * Math.sin(a)]; } V.push([p[0], p[1] * sign]);
  }
  // hai cầu lớn: đường lên cầu thẳng hàng với cầu ít nhất 50 m mỗi bờ, đủ chỗ neo cáp
  for (const i of [3, 9]) { const a = V[at(i, jR)], b = V[at(i, jR + 1)], u = norm(sub(b, a)); for (const k of [1, 2]) { V[at(i, jR - k)] = add(a, u, -dist(a, V[at(i, jR - k)])); V[at(i, jR + 1 + k)] = add(b, u, dist(b, V[at(i, jR + 1 + k)])); } }
  V = snap(V);

  // ---- phố chính là các đường thẳng của lưới: đại lộ qua cầu treo, vòng quanh khu tháp và bãi cỏ, đường ra cổng
  const main = new Set<number>(), narrow = new Set<number>(), locked = new Set<number>(), run = (S: Set<number>, i0: number, j0: number, i1: number, j1: number) => { if (i0 === i1) for (let j = j0; j < j1; j++) S.add(key(at(i0, j), at(i0, j + 1))); else for (let i = i0; i < i1; i++) S.add(key(at(i, j0), at(i + 1, j0))); }, gates4 = era !== 'medieval';
  run(main, 3, 0, 3, J); run(main, 9, jT, 9, jF); run(main, 6, jC, 6, jD); run(main, 0, jC, I, jC); run(main, 3, jD, 9, jD); run(main, 3, jT, 9, jT); run(main, 3, jF, gates4 ? I : 9, jF);
  if (era === 'medieval') { run(narrow, 6, jD, 6, jR + 1); for (let j = jD + old[0]; j < jR; j += old[1]) run(narrow, 0, j, 9, j); for (const e of main) narrow.delete(e); } for (const e of main) locked.add(e); run(locked, 6, jD, 6, jF); for (const j of [vj[1], vj[south.length - 1], jT, jD, jF]) run(locked, 0, j, 3, j); // đầu các phố này là chân bến tàu

  // ---- khu: mỗi cặp dải là một khu, bỏ khu ở góc cho thành phố có dáng tròn, rồi ghép
  interface Plot { u0: number; u1: number; v0: number; v1: number; id: number }
  const id = (u: number, v: number) => v * 10 + u, wet = id(0, vW), owner = new Map<number, number>(), cx = (u: number) => (xs[ui[u]] + xs[ui[u + 1]]) / 2 / xs[I], cy = (v: number) => ((ys[vj[v]] + ys[vj[v + 1]]) / ys[J]) - 1;
  for (let v = 0; v < R.length; v++) for (let u = 0; u < U.length; u++) { if (v === vW) owner.set(id(u, v), wet); else if (cx(u) ** 2 + cy(v) ** 2 < 1.36 || (gates4 && v === vW + 1)) owner.set(id(u, v), id(u, v)); }
  const taken = new Set([id(1, vP), id(0, vT), id(1, vT), id(2, vT), id(2, vP), id(0, vP)]), half = (e: number) => ROW[main.has(e) ? 'main' : 'street'] / 2;
  /** cạnh của khối dải, theo bốn phía */
  const ring = (p: Plot) => { const [i0, i1, j0, j1] = [ui[p.u0], ui[p.u1 + 1], vj[p.v0], vj[p.v1 + 1]], S = [0, 1, 2, 3].map(() => new Set<number>()); run(S[0], i0, j0, i0, j1); run(S[1], i1, j0, i1, j1); run(S[2], i0, j0, i1, j0); run(S[3], i0, j1, i1, j1); return S.flatMap((s) => [...s]); };
  const free = (p: Plot) => { for (let v = p.v0; v <= p.v1; v++) for (let u = p.u0; u <= p.u1; u++) { const k = id(u, v); if (v === vW || taken.has(k) || owner.get(k) !== k) return false; } // không được nuốt phố chính nằm trong lòng
    for (let j = vj[p.v0]; j < vj[p.v1 + 1]; j++) for (let i = ui[p.u0]; i < ui[p.u1 + 1]; i++) { if (i > ui[p.u0] && locked.has(key(at(i, j), at(i, j + 1)))) return false; if (j > vj[p.v0] && locked.has(key(at(i, j), at(i + 1, j)))) return false; } return true; };
  const corners = (p: Plot) => [at(ui[p.u0], vj[p.v0]), at(ui[p.u1 + 1], vj[p.v0]), at(ui[p.u1 + 1], vj[p.v1 + 1]), at(ui[p.u0], vj[p.v1 + 1])].map((k) => V[k]), size = (p: Plot) => Math.abs(area(corners(p))), centre = (p: Plot) => { const c = corners(p); return mix(mix(c[0], c[2], 0.5), mix(c[1], c[3], 0.5), 0.5); };
  /** nền w x d đặt giữa khối có lọt không, chừa nửa bề rộng đường mỗi phía */
  const fits = (p: Plot, w: number, d: number) => { const c = corners(p), m = centre(p), u = norm(sub(mix(c[1], c[2], 0.5), mix(c[0], c[3], 0.5))), q = rect(add(m, left(u), -d / 2), u, w, d); return q.every((v) => inside(v, c)) && ring(p).every((e) => !closer(q, [V[Math.floor(e / 65536)], V[e % 65536]], half(e) + 0.4)); };
  const merge = (p: Plot) => { for (let v = p.v0; v <= p.v1; v++) for (let u = p.u0; u <= p.u1; u++) { owner.set(id(u, v), p.id); taken.add(id(u, v)); } return p.id; };
  const plots = (k: number) => { const L: Plot[] = []; for (let v0 = 0; v0 < R.length; v0++) for (let u0 = 0; u0 < U.length; u0++) for (let v1 = v0; v1 < Math.min(R.length, v0 + k); v1++) for (let u1 = u0; u1 < Math.min(U.length, u0 + k); u1++) { const p = { u0, u1, v0, v1, id: id(u0, v0) }; if (free(p)) L.push(p); } return L; };
  const claim = (w: number, d: number, score: (p: Plot, c: Vec) => number) => { const L = plots(2).filter((p) => fits(p, w, d) || fits(p, d, w)).map((p) => [p, size(p) / 90 + score(p, centre(p))] as const).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id); if (!L.length) throw new Error(`không có khu nào đủ ${w} x ${d}`); return merge(L[0][0]); };
  // cổng đôi muốn nhìn ra biển; sân bóng muốn ở phía xa biển
  const arches = claim(64, 64, (p, c) => (p.u0 ? 40 : 0) + Math.abs(dist(c, [0, 0]) - 190) * 0.3), stadium = claim(82, 68, (p, c) => Math.abs(dist(c, [0, 0]) - 240) * 0.3 + (p.v0 > vW ? 30 : 0));
  for (const p of plots(2).filter((p) => (p.u1 > p.u0) !== (p.v1 > p.v0) && Math.min(ui[p.u1 + 1] - ui[p.u0], vj[p.v1 + 1] - vj[p.v0]) < 3).map((p) => [p, r()] as const).sort((a, b) => a[1] - b[1]).map((x) => x[0])) if (r() < 0.45 && free(p)) merge(p); // chỉ ghép thành khu dài: hai dãy nhà quay lưng vào nhau, không rỗng ruột

  const F: number[][] = [], cell: number[] = []; for (let v = 0; v < R.length; v++) for (let u = 0; u < U.length; u++) { const o = owner.get(id(u, v)); if (o === undefined) continue; for (let j = vj[v]; j < vj[v + 1]; j++) for (let i = ui[u]; i < ui[u + 1]; i++) { const f = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (area(f.map((k) => V[k])) < 0) f.reverse(); F.push(f); cell.push(o); } }
  return { V, F, cell, wet, rungs: Array.from({ length: N }, (_, i) => [at(i, jR), at(i, jR + 1)]), plaza: id(1, vP), tower: [id(1, vT), id(0, vT), id(2, vT)], big: { stadium, arches }, main, narrow, bridges: { great: 3, wood: 6, third: 9, spare: ui[U.length - 1] }, gates: [at(3, 0), at(I, jC), at(3, J), ...(gates4 ? [at(I, jF)] : [])], coast: Array.from({ length: J + 1 }, (_, j) => at(0, j)), roots: [jC, jD, jT, vj[south.length - 1], vj[1], jF].map((j) => at(0, j)), loops: [[jT, jD], [jC, jF]].map(([a, b]) => { const L: number[] = []; for (let i = 3; i < 9; i++) L.push(at(i, a)); for (let j = a; j < b; j++) L.push(at(9, j)); for (let i = 9; i > 3; i--) L.push(at(i, b)); for (let j = b; j > a; j--) L.push(at(3, j)); return L; }), sign };
}
