import type { Vec } from './types.ts';
export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const len = (a: Vec) => Math.sqrt(a[0] * a[0] + a[1] * a[1]);
export const dist = (a: Vec, b: Vec) => len(sub(a, b));
export const norm = (a: Vec): Vec => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
/** pháp tuyến bên trái */ export const left = (a: Vec): Vec => [-a[1], a[0]];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1];
export const cross = (a: Vec, b: Vec) => a[0] * b[1] - a[1] * b[0];
export const area = (p: readonly Vec[]) => { let s = 0; for (let i = 0; i < p.length; i++) s += cross(p[i], p[(i + 1) % p.length]); return s / 2; };
export const mid = (p: readonly Vec[]): Vec => { let x = 0, y = 0, s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = cross(a, b); x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; s += c; } return s ? [x / (3 * s), y / (3 * s)] : p[0]; };
export const inside = (p: Vec, poly: readonly Vec[]) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
/** điểm gần nhất trên đường gấp khúc: khoảng cách, số mét từ đầu, điểm */
export function near(p: Vec, path: readonly Vec[]) {
  let best = { d: Infinity, s: 0, at: path[0] }, run = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], e = sub(b, a), l = len(e), t = l ? Math.min(1, Math.max(0, dot(sub(p, a), e) / (l * l))) : 0, q = mix(a, b, t), d = dist(p, q);
    if (d < best.d) best = { d, s: run + t * l, at: q };
    run += l;
  }
  return best;
}
export const length = (p: readonly Vec[]) => { let s = 0; for (let i = 0; i + 1 < p.length; i++) s += dist(p[i], p[i + 1]); return s; };
export function along(p: readonly Vec[], s: number): Vec { for (let i = 0; i + 1 < p.length; i++) { const l = dist(p[i], p[i + 1]); if (s <= l || i + 2 === p.length) return mix(p[i], p[i + 1], l ? Math.min(1, Math.max(0, s / l)) : 0); s -= l; } return p[0]; }
/** cắt bớt hai đầu */
export function trim(p: readonly Vec[], a: number, b: number): Vec[] {
  const L = length(p), z = L - b, out: Vec[] = [along(p, a)]; let run = 0;
  for (let i = 0; i + 1 < p.length; i++) { run += dist(p[i], p[i + 1]); if (run > a + 1e-6 && run < z - 1e-6) out.push(p[i + 1]); }
  out.push(along(p, z)); return out;
}
/** dời song song sang trái `k` mét (âm: sang phải), góc nối theo phân giác */
export function offset(p: readonly Vec[], k: number): Vec[] {
  return p.map((q, i) => {
    const a = i ? norm(sub(q, p[i - 1])) : null, b = i + 1 < p.length ? norm(sub(p[i + 1], q)) : null, n = left(a ?? b!), m = left(b ?? a!), h = norm(add(n, m));
    return add(q, h, k / Math.max(0.5, dot(h, n)));
  });
}
/** bốn góc của hình chữ nhật: gốc giữa mặt tiền, `u` dọc mặt tiền, sâu về bên trái của `u` */
export const rect = (at: Vec, u: Vec, w: number, d: number): Vec[] => { const v = left(u); return [add(at, u, -w / 2), add(at, u, w / 2), add(add(at, u, w / 2), v, d), add(add(at, u, -w / 2), v, d)]; };
/** hai đa giác lồi có đè lên nhau quá `eps` mét không */
export function overlap(a: readonly Vec[], b: readonly Vec[], eps = 0.02) {
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) {
    const n = norm(left(sub(p[(i + 1) % p.length], p[i]))); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of a) { const s = dot(q, n); a0 = Math.min(a0, s); a1 = Math.max(a1, s); } for (const q of b) { const s = dot(q, n); b0 = Math.min(b0, s); b1 = Math.max(b1, s); }
    if (a1 - b0 < eps || b1 - a0 < eps) return false;
  }
  return true;
}
const hit = (a: Vec, b: Vec, c: Vec, d: Vec) => { const r = sub(b, a), s = sub(d, c), k = cross(r, s); if (Math.abs(k) < 1e-9) return false; const t = cross(sub(c, a), s) / k, u = cross(sub(c, a), r) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
export const segGap = (a: Vec, b: Vec, c: Vec, d: Vec) => hit(a, b, c, d) ? 0 : Math.min(near(a, [c, d]).d, near(b, [c, d]).d, near(c, [a, b]).d, near(d, [a, b]).d);
export const gap = (poly: readonly Vec[], path: readonly Vec[]) => { let m = Infinity; for (let i = 0; i < poly.length; i++) for (let j = 0; j + 1 < path.length; j++) m = Math.min(m, segGap(poly[i], poly[(i + 1) % poly.length], path[j], path[j + 1])); return m; };
/** `gap(poly, path) < k`, loại sớm bằng khung bao: phần lớn cặp ở xa nhau nên khỏi tính từng cạnh. Cùng đáp số với gọi `gap`. */
export function closer(poly: readonly Vec[], path: readonly Vec[], k: number) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of poly) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } x0 -= k; x1 += k; y0 -= k; y1 += k;
  for (let j = 0; j + 1 < path.length; j++) { const a = path[j], b = path[j + 1]; if ((a[0] < x0 && b[0] < x0) || (a[0] > x1 && b[0] > x1) || (a[1] < y0 && b[1] < y0) || (a[1] > y1 && b[1] > y1)) continue; for (let i = 0; i < poly.length; i++) if (segGap(poly[i], poly[(i + 1) % poly.length], a, b) < k) return true; } return false;
}
/** Số ngẫu nhiên có hạt giống: cùng công thức với `rng` của @hub/core/math.ts, khi vào repo thì dùng bản đó. */
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
