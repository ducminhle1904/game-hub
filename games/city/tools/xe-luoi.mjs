// Đồ nghề nướng xe: đọc glb, đổi khung, tìm cụm, bóng khuất, cắt lưới theo mặt phẳng, dựng hộp, khối tiện, bánh, rút gọn, ghi file. Dùng ở bake-xe.mjs.
// `_TAG`: x loại mặt (xem S), y chuyển động (1 lăn, 2 lăn và bẻ lái, 3 xoay theo càng xe ngựa, 4 tới 7 chân ngựa trái trước, phải trước, trái sau, phải sau, 8 bánh trước xe ngựa), z bóng khuất 0-255, w pha đèn ưu tiên. `_HUB`: tâm bánh; ở chân ngựa là z của gối, y và z của hông.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '../../..'), OUT = process.env.OUT_DIR ?? path.join(ROOT, 'games/city/assets/xe'), RAW = process.env.RAW_DIR ?? '/private/tmp/city/render/xe/nguon';
const req = createRequire(path.join(ROOT, 'packages/assets/package.json')), get = (n) => import(req.resolve(n));
const { NodeIO, Document } = await get('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } = await get('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await get('meshoptimizer'), sharp = (await get('sharp')).default;
const THREE = await import(path.join(ROOT, 'games/prop-hunt/node_modules/three/build/three.module.js'));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
/** loại mặt, trùng với render/fleet.ts */
const S = { flat: 0, paint: 1, head: 2, tail: 3, siren: 4, glass: 5, chrome: 6, rubber: 7, turn: 8, dark: 9, sign: 10, decal: 11, fur: 12 };
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), hex = (h) => [16, 8, 0].map((s) => lin(((h >> s) & 255) / 255)), lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const V = (a) => new THREE.Vector3(...a), mid = (t) => [0, 1, 2].map((i) => (t[0].p[i] + t[1].p[i] + t[2].p[i]) / 3), faceN = (t) => new THREE.Triangle(V(t[0].p), V(t[1].p), V(t[2].p)).getNormal(new THREE.Vector3()), areaOf = (t) => new THREE.Triangle(V(t[0].p), V(t[1].p), V(t[2].p)).getArea();

// ── đọc file gốc ──
const cache = new Map();
async function image(t) { if (!t) return null; if (!cache.has(t)) { const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); cache.set(t, { data, w: info.width, h: info.height }); } return cache.get(t); }
const texel = (im, u, v) => { const x = Math.min(im.w - 1, Math.floor((((u % 1) + 1) % 1) * im.w)), y = Math.min(im.h - 1, Math.floor((((v % 1) + 1) % 1) * im.h)), o = (y * im.w + x) * 4; return [lin(im.data[o] / 255), lin(im.data[o + 1] / 255), lin(im.data[o + 2] / 255)]; };
const docs = new Map();
/** tam giác của các nút khớp `only`, màu lấy từ ảnh ở giữa mặt; `mat` là tên vật liệu gốc */
async function read(file, only = /./, /** màu lấy riêng ở từng đỉnh, cho da lông chuyển màu dần */ soft = false) {
  if (!docs.has(file)) docs.set(file, await io.read(path.join(RAW, file))); const out = [];
  for (const n of docs.get(file).getRoot().listNodes()) { const mesh = n.getMesh(); if (!mesh) continue; let name = '', o = n; while (o) { name = `${o.getName()}/${name}`; o = o.getParentNode?.() ?? null; } if (!only.test(name)) continue;
    const m = new THREE.Matrix4().fromArray(n.getWorldMatrix()), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (const p of mesh.listPrimitives()) { const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), I = p.getIndices().getArray(), M = p.getMaterial(), im = await image(M.getBaseColorTexture()), glow = await image(M.getEmissiveTexture()), base = M.getBaseColorFactor();
      for (let i = 0; i < I.length; i += 3) { const uv = [0, 1, 2].map((k) => (T ? T.getElement(I[i + k], []) : [0, 0])), at = (a, b, c) => [0, 1].map((q) => uv[0][q] * a + uv[1][q] * b + uv[2][q] * c), pick = (img) => { const L = [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]].map(([a, b]) => texel(img, ...at(a, b, 1 - a - b))).sort((a, b) => lum(a) - lum(b)); return L[1].map((v, k) => (v + L[2][k]) / 2); }, c = im ? pick(im) : base.slice(0, 3), g = glow ? lum(pick(glow)) : 0;
        const t = [0, 1, 2].map((k) => ({ p: V(P.getElement(I[i + k], [])).applyMatrix4(m).toArray(), n: V(N.getElement(I[i + k], [])).applyMatrix3(nm).normalize().toArray(), uv: uv[k], c: soft && im ? texel(im, ...uv[k]) : c, s: 0, w: 0, hub: [0, 0, 0], k: 0, ao: 1, mat: M.getName(), node: name, glow: g })); if (areaOf(t) > 1e-9) out.push(t); } } }
  return out;
}
const each = (ts, f) => { for (const t of ts) for (const q of t) f(q, t); return ts; };
const box = (ts) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; each(ts, (q) => q.p.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); })); return { lo, hi, d: hi.map((v, i) => v - lo[i]) }; };
/** quay cho mũi về +Z, kéo dài đúng `length`, đặt bánh chạm đất, tâm ở 0 */
function frame(ts, length, turn, ground = null) { const b = box(ts), k = length / b.d[turn % 2 ? 0 : 2], m = new THREE.Matrix4().makeRotationY((turn * Math.PI) / 2).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-(b.lo[0] + b.hi[0]) / 2, -(ground ?? b.lo[1]), -(b.lo[2] + b.hi[2]) / 2)), r = new THREE.Matrix4().makeRotationY((turn * Math.PI) / 2); return each(ts, (q) => { q.p = V(q.p).applyMatrix4(m).toArray(); q.n = V(q.n).applyMatrix4(r).toArray(); }); }
/** cụm tam giác nối nhau (chung đỉnh), để tìm từng món: đèn, bánh, biển số */
function parts(ts) { const at = new Map(), up = ts.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; ts.forEach((t, i) => t.forEach((q) => { const k = q.p.map((v) => Math.round(v * 2000)).join(); if (at.has(k)) up[find(i)] = find(at.get(k)); else at.set(k, i); })); const g = new Map(); ts.forEach((t, i) => { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(t); }); return [...g.values()]; }

// ── bóng khuất: cây hộp bao đủ cho vài chục nghìn tam giác ──
function tree(ts) {
  const T = ts.map((t) => [...t[0].p, ...t[1].p, ...t[2].p]), C = T.map((t) => [0, 1, 2].map((i) => (t[i] + t[i + 3] + t[i + 6]) / 3)), build = (L) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of L) for (let k = 0; k < 9; k++) { lo[k % 3] = Math.min(lo[k % 3], T[i][k]); hi[k % 3] = Math.max(hi[k % 3], T[i][k]); } if (L.length < 9) return { lo, hi, L }; const d = hi.map((v, i) => v - lo[i]), a = d.indexOf(Math.max(...d)); L.sort((x, y) => C[x][a] - C[y][a]); const h = L.length >> 1; return { lo, hi, a: build(L.slice(0, h)), b: build(L.slice(h)) }; }, root = build(T.map((_, i) => i));
  /** tia có trúng gì trong khoảng `far` không */
  return (o, d, far) => { const inv = d.map((v) => 1 / (v || 1e-12)), S_ = [root]; while (S_.length) { const n = S_.pop(); let a = 0.004, b = far; for (let i = 0; i < 3; i++) { const x = (n.lo[i] - o[i]) * inv[i], y = (n.hi[i] - o[i]) * inv[i]; a = Math.max(a, Math.min(x, y)); b = Math.min(b, Math.max(x, y)); } if (a > b) continue; if (!n.L) { S_.push(n.a, n.b); continue; }
    for (const i of n.L) { const t = T[i], e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz; if (Math.abs(det) < 1e-12) continue; const f = 1 / det, sx = o[0] - t[0], sy = o[1] - t[1], sz = o[2] - t[2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * e1[2] - sz * e1[1], qy = sz * e1[0] - sx * e1[2], qz = sx * e1[1] - sy * e1[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) * f; if (v < 0 || u + v > 1) continue; const h = (e2[0] * qx + e2[1] * qy + e2[2] * qz) * f; if (h > 0.004 && h < far) return true; } } return false; };
}
const DIRS = Array.from({ length: 48 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 48, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** bỏ mặt không bao giờ thấy từ ngoài, rồi tính bóng khuất ở từng đỉnh. Tia đi xuống chạm đường thì tính nửa. */
function shade(ts, reach = 0.7) {
  const hit = tree(ts), memo = new Map(), GRID = [[1 / 3, 1 / 3], [0.9, 0.05], [0.05, 0.9], [0.05, 0.05], [0.48, 0.48], [0.04, 0.48], [0.48, 0.04], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]];
  const seen = ts.filter((t) => { const n = faceN(t), big = areaOf(t) > 0.002; return (big ? GRID : GRID.slice(0, 4)).some(([a, b]) => { const c = [0, 1, 2].map((i) => t[0].p[i] * a + t[1].p[i] * b + t[2].p[i] * (1 - a - b) + n.getComponent(i) * 0.004); return DIRS.some((d) => d[1] > -0.35 && d[0] * n.x + d[1] * n.y + d[2] * n.z > 0.02 && !hit(c, d, 30)); }); });
  return each(seen, (q) => { const k = [...q.p.map((v) => Math.round(v * 1000)), ...q.n.map((v) => Math.round(v * 8))].join(); if (!memo.has(k)) { let a = 0, w = 0; const o = q.p.map((v, i) => v + q.n[i] * 0.006); for (const d of DIRS) { const c = d[0] * q.n[0] + d[1] * q.n[1] + d[2] * q.n[2]; if (c <= 0.05) continue; w += c; if (hit(o, d, reach)) continue; a += d[1] < 0 && o[1] / -d[1] < 1.4 ? c * 0.55 : c; } memo.set(k, w ? a / w : 1); } q.ao = memo.get(k); });
}

// ── cắt lưới theo mặt phẳng: ranh màu và khe hở sắc nét mà không cần ảnh dán ──
const blend = (a, b, k) => ({ ...a, p: a.p.map((v, i) => v + (b.p[i] - v) * k), n: V(a.n.map((v, i) => v + (b.n[i] - v) * k)).normalize().toArray(), uv: a.uv.map((v, i) => v + (b.uv[i] - v) * k), ao: a.ao + (b.ao - a.ao) * k });
/** cắt những tam giác thoả `where` dọc theo mặt f(p) = 0 (f tuyến tính) */
function cut(ts, f, where = () => true) { const out = []; for (const t of ts) { const d = t.map((q) => f(q.p)); if (!where(t) || d.every((v) => v > -1e-5) || d.every((v) => v < 1e-5)) { out.push(t); continue; } const i = d.findIndex((v, k) => (v > 0) !== (d[(k + 1) % 3] > 0) && (v > 0) !== (d[(k + 2) % 3] > 0)), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], da = d[i], db = d[(i + 1) % 3], dc = d[(i + 2) % 3], ab = blend(a, b, da / (da - db)), ac = blend(a, c, da / (da - dc)); for (const n of [[a, ab, ac], [ab, b, c], [ab, c, ac]]) if (areaOf(n) > 1e-8) out.push(n.map((q) => ({ ...q }))); } return out; }
/** tô mọi tam giác thoả `where` */
const dye = (ts, where, c, s) => { for (const t of ts) if (where(mid(t), faceN(t), t)) for (const q of t) { q.c = c; if (s !== undefined) q.s = s; } return ts; };
/** vẽ đa giác lồi lên mặt xe: `ax` hai trục của hình chiếu, `P` các đỉnh theo chiều kim đồng hồ hay ngược đều được, `where` chọn phía xe */
function stamp(ts, ax, P, where, c, s) { const o = [0, 1].map((i) => P.reduce((a, p) => a + p[i], 0) / P.length), L = P.map((p, i) => { const q = P[(i + 1) % P.length]; let a = q[1] - p[1], b = p[0] - q[0]; const h = Math.hypot(a, b), g = (a * (o[0] - p[0]) + b * (o[1] - p[1])) / h > 0 ? 1 / h : -1 / h; a *= g; b *= g; return (x) => (x[ax[0]] - p[0]) * a + (x[ax[1]] - p[1]) * b; }), lo = [0, 1].map((i) => Math.min(...P.map((p) => p[i]))), hi = [0, 1].map((i) => Math.max(...P.map((p) => p[i]))), near = (t) => where(mid(t), faceN(t), t) && [0, 1].every((i) => Math.max(...t.map((q) => q.p[ax[i]])) > lo[i] && Math.min(...t.map((q) => q.p[ax[i]])) < hi[i]); for (const f of L) ts = cut(ts, f, near); return dye(ts, (m, n, t) => where(m, n, t) && L.every((f) => f(m) > -1e-6), c, s); }
const rect = (a0, b0, a1, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

// ── hình dựng thêm ──
const Q = (p, n, c, s, more = {}) => ({ p, n, uv: [0, 0], c, s, w: 0, hub: [0, 0, 0], k: 0, ao: 1, mat: '+', node: '+', glow: 0, ...more });
const quad = (a, b, c, d, col, s, more) => { const n = faceN([{ p: a }, { p: b }, { p: c }]).toArray(), q = (p) => Q(p, n, col, s, more); return [[q(a), q(b), q(c)], [q(a), q(c), q(d)]]; };
/** hộp vát mép: `b` là bề rộng mép vát */
function slab(at, size, col, s, b = 0, more = {}) {
  const [X, Y, Z] = size.map((v) => v / 2), o = []; if (!b) { for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const h = [X, Y, Z], u = (ax + 1) % 3, v = (ax + 2) % 3, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[ax] = h[ax] * sg; p[u] = h[u] * i * sg; p[v] = h[v] * j; return p.map((q, k) => q + at[k]); }); o.push(...quad(...P, col, s, more)); } return o; }
  const g = new THREE.BoxGeometry(...size, 3, 3, 3), P = g.attributes.position, I = g.index.array, lim = [X, Y, Z]; const v = (i) => { const p = [P.getX(i), P.getY(i), P.getZ(i)], core = p.map((x, k) => (Math.abs(x) < lim[k] * 0.9 ? Math.sign(x) * (lim[k] - b) : Math.sign(x) * (lim[k] - b))), e = p.map((x, k) => (Math.abs(x) > lim[k] * 0.9 ? Math.sign(x) : 0)), l = Math.hypot(...e), n = e.map((x) => x / l); return Q(core.map((x, k) => x + n[k] * b + at[k]), n, col, s, more); };
  for (let i = 0; i < I.length; i += 3) { const t = [v(I[i]), v(I[i + 1]), v(I[i + 2])]; if (areaOf(t) > 1e-9) o.push(t); } return o;
}
/** khối tiện quanh trục X tại tâm `c`; `R`: [bán kính, x ra ngoài, màu, loại]; `side` 1 trái (+X), -1 phải */
function lathe(c, side, R, n, more) { const o = [], at = ([r, x], i) => { const a = (i / n) * Math.PI * 2; return [c[0] + side * x, c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r]; }, slope = R.slice(1).map((b, j) => { const a = R[j], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / h, -(b[0] - a[0]) / h]; }); for (let j = 0; j + 1 < R.length; j++) { const A = R[j], B = R[j + 1], sm = (k) => (k < 0 || k >= slope.length || slope[k][0] * slope[j][0] + slope[k][1] * slope[j][1] < 0.55 ? slope[j] : slope[k].map((v, q) => v + slope[j][q])), nA = sm(j - 1), nB = sm(j + 1), nr = (d, i) => { const a = (i / n) * Math.PI * 2; return V([side * d[1], Math.cos(a) * d[0], Math.sin(a) * d[0]]).normalize().toArray(); };
    for (let i = 0; i < n; i++) { const a = Q(at(A, i), nr(nA, i), B[2], B[3], more), b = Q(at(A, i + 1), nr(nA, i + 1), B[2], B[3], more), d = Q(at(B, i + 1), nr(nB, i + 1), B[2], B[3], more), e = Q(at(B, i), nr(nB, i), B[2], B[3], more); for (const t of [[a, b, d], [a, d, e]]) if (areaOf(t) > 1e-9) { const g = faceN(t), z = V(t[0].n).add(V(t[1].n)).add(V(t[2].n)); o.push(g.dot(z) < 0 ? [t[0], t[2], t[1]] : t); } } } return o; }
const RUB = hex(0x26272c), RIM = hex(0xb9bec6), HOLE = hex(0x15161a);
/** Bánh xe. `style`: 'alloy' năm chấu, 'steel' mâm thép có lỗ, 'far' chỉ hai vòng. `r` bán kính, `w` bề rộng, mặt ngoài ở `c` + side * w / 2 */
function wheel(c, side, r, w, style, n, steer, rim = RIM) {
  const k = r * 0.66, h = w / 2, more = { hub: c, w: steer ? 2 : 1 }; if (style === 'disc') return lathe(c, side, [[r, h, RUB, S.rubber], [0, h * 0.9, RUB.map((v, i) => v + (rim[i] - v) * 0.3), S.rubber]], n, more); if (style === 'far') return lathe(c, side, [[r * 0.98, -h], [r, h * 0.7, RUB, S.rubber], [k, h, RUB, S.rubber], [0, h * 0.7, rim, S.chrome]], n, more);
  const o = lathe(c, side, [[k, -h * 0.9], [r * 0.93, -h, RUB, S.rubber], [r, -h * 0.72, RUB, S.rubber], [r, h * 0.72, RUB, S.rubber], [r * 0.93, h, RUB, S.rubber], [k * 1.06, h * 1.02, RUB, S.rubber], [k, h * 0.96, rim, S.chrome], [k * 0.94, h * 0.9, rim, S.chrome], [k * 0.9, h * 0.35, style === 'alloy' ? HOLE : rim, style === 'alloy' ? S.dark : S.chrome], [k * 0.3, h * 0.35, style === 'alloy' ? HOLE : rim, style === 'alloy' ? S.dark : S.chrome]], n, more);
  const pt = (rad, a, x) => [c[0] + side * x, c[1] + Math.cos(a) * rad, c[2] + Math.sin(a) * rad], face = (P, col, s) => { const t = quad(...P, col, s, more), f = faceN(t[0]).x * side < 0; for (const q of t) { if (f) { const m = q[1]; q[1] = q[2]; q[2] = m; } const g = faceN(q).toArray(); for (const v of q) v.n = g; o.push(q); } };
  if (style === 'alloy') { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, A = 0.2, B = 0.15; for (const d of [-1, 1]) { const x0 = h * 0.86, x1 = h * 0.7; face([pt(k * 0.2, a + d * 0.6, x1), pt(k * 0.2, a, x1 + 0.006), pt(k * 0.93, a, x0 + 0.006), pt(k * 0.93, a + d * A, x0)], rim, S.chrome); face([pt(k * 0.2, a + d * 0.6, x1), pt(k * 0.93, a + d * A, x0), pt(k * 0.92, a + d * (A - 0.02), h * 0.4), pt(k * 0.24, a + d * 0.55, h * 0.4)], rim.map((v) => v * 0.5), S.chrome); void B; } } o.push(...lathe(c, side, [[k * 0.24, h * 0.5], [k * 0.22, h * 0.8, rim, S.chrome], [0, h * 0.84, rim, S.chrome]], 10, more)); }
  else { for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; face([pt(k * 0.52, a - 0.16, h * 0.4), pt(k * 0.52, a + 0.16, h * 0.4), pt(k * 0.72, a + 0.14, h * 0.4), pt(k * 0.72, a - 0.14, h * 0.4)], HOLE, S.dark); } o.push(...lathe(c, side, [[k * 0.36, h * 0.35], [k * 0.3, h * 0.72, rim, S.chrome], [k * 0.12, h * 0.8, rim, S.chrome], [0, h * 0.8, rim, S.chrome]], 10, more)); }
  return o;
}

// ── rút gọn ──
/** rút mà giữ ranh màu, pháp tuyến và loại mặt; đỉnh còn lại là đỉnh gốc nên mặt vẫn mịn */
function slim(ts, keep, error, { colour = 1, normal = 0.35, lock = false } = {}) {
  if (ts.length <= keep) return ts; const key = new Map(), v = [], idx = [], group = new Map();
  for (const t of ts) for (const q of t) { const k = [...q.p.map((a) => Math.round(a * 4000)), ...q.n.map((a) => Math.round(a * 12)), ...q.c.map((a) => Math.round(a * 60)), q.s, q.k].join(); if (!key.has(k)) { key.set(k, v.length); v.push(q); } idx.push(key.get(k)); } void group;
  const P = Float32Array.from(v.flatMap((q) => q.p)), A = Float32Array.from(v.flatMap((q) => [...q.c, ...q.n.map((a) => a * 0.5), q.s * 0.3, q.ao * 0.3]));
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), P, 3, A, 8, [colour, colour, colour, normal, normal, normal, 1, 0.3], null, Math.floor(keep) * 3, error, lock ? ['LockBorder'] : ['Prune']);
  const res = []; for (let i = 0; i < out.length; i += 3) res.push([0, 1, 2].map((k) => ({ ...v[out[i + k]] }))); return res.filter((t) => areaOf(t) > 1e-8);
}
/** rút theo dáng, bỏ qua màu, rồi lấy lại màu của mặt gốc gần nhất: chỉ cho bậc xa */
function shape(ts, keep, error = 0.3, deg = 42) {
  const key = new Map(), P = [], idx = []; for (const t of ts) for (const q of t) { const k = q.p.map((a) => Math.round(a * 400)).join(); if (!key.has(k)) { key.set(k, P.length / 3); P.push(...q.p); } idx.push(key.get(k)); }
  const [out] = MeshoptSimplifier.simplify(Uint32Array.from(idx), Float32Array.from(P), 3, Math.max(4, Math.round(keep)) * 3, error, ['Prune']), at = (i) => P.slice(i * 3, i * 3 + 3), src = ts.map((t) => ({ t, c: mid(t), n: faceN(t), a: areaOf(t) })), res = [];
  for (let i = 0; i < out.length; i += 3) { const ps = [at(out[i]), at(out[i + 1]), at(out[i + 2])], g = ps.map((p) => ({ p })); if (areaOf(g) < 1e-6) continue; const c = mid(g), n = faceN(g), vote = new Map(); // nhiều mẫu trong mặt mới bầu màu: lấy mỗi tâm thì hay trúng một chi tiết nhỏ
    for (const [a, b] of [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2], [0.45, 0.45], [0.1, 0.45], [0.45, 0.1]]) { const p = [0, 1, 2].map((k) => ps[0][k] * a + ps[1][k] * b + ps[2][k] * (1 - a - b)); let best = null, d = 9e9; for (const o of src) { const e = Math.hypot(p[0] - o.c[0], p[1] - o.c[1], p[2] - o.c[2]) - Math.min(0.3, Math.sqrt(o.a)) * 0.5 + (1 - n.dot(o.n)) * 0.4; if (e < d) { d = e; best = o.t; } } const k = `${best[0].c.map((v) => Math.round(v * 20))}|${best[0].s}`, e = vote.get(k) ?? { t: best, n: 0, ao: 0 }; e.n++; e.ao += (best[0].ao + best[1].ao + best[2].ao) / 3; vote.set(k, e); }
    const e = [...vote.values()].sort((a, b) => b.n - a.n)[0]; void c; res.push(ps.map((p) => Q(p, n.toArray(), e.t[0].c, e.t[0].s, { ao: e.ao / e.n, k: e.t[0].k }))); }
  const cos = Math.cos((deg * Math.PI) / 180), by = new Map(), F = res.map((t) => faceN(t)); res.forEach((t, i) => t.forEach((q) => { const k = q.p.map((v) => Math.round(v * 400)).join(); if (!by.has(k)) by.set(k, []); by.get(k).push(i); })); res.forEach((t, i) => t.forEach((q) => { const n = new THREE.Vector3(); for (const j of by.get(q.p.map((v) => Math.round(v * 400)).join())) if (F[i].dot(F[j]) > cos) n.addScaledVector(F[j], areaOf(res[j])); q.n = n.normalize().toArray(); })); return res;
}

// ── ghi file ──
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('xe'), mat = doc.createMaterial('solid').setRoughnessFactor(0.6), stats = {}; doc.createExtension(KHRMeshQuantization).setRequired(true);
function add(name, ts) {
  const key = new Map(), v = [], idx = []; for (const t of ts) for (const q of t) { const k = JSON.stringify([q.p.map((a) => Math.round(a * 5000)), q.n.map((a) => Math.round(a * 60)), q.c.map((a) => Math.round(a * 255)), q.s, q.w, q.k, q.hub, Math.round(q.ao * 60), q.s > 9.5 ? q.uv.map((a) => Math.round(a * 2048)) : 0]); if (!key.has(k)) { key.set(k, v.length); v.push(q); } idx.push(key.get(k)); }
  const acc = (type, arr, norm = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buf), u8 = (a) => Math.max(0, Math.min(255, Math.round(a)));
  const p = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', Uint16Array.from(idx))).setAttribute('POSITION', acc('VEC3', Float32Array.from(v.flatMap((q) => q.p)))).setAttribute('NORMAL', acc('VEC3', Int8Array.from(v.flatMap((q) => q.n.map((a) => Math.round(a * 127)))), true))
    .setAttribute('COLOR_0', acc('VEC4', Uint8Array.from(v.flatMap((q) => [...q.c.map((a) => u8(Math.sqrt(Math.min(1, a)) * 255)), 255])), true)).setAttribute('_TAG', acc('VEC4', Uint8Array.from(v.flatMap((q) => [q.s, q.w, u8(q.ao * 255), q.k])))).setAttribute('_HUB', acc('VEC3', Float32Array.from(v.flatMap((q) => q.hub))));
  p.setAttribute('TEXCOORD_0', acc('VEC2', Uint16Array.from(v.flatMap((q) => (q.s > 9.5 ? q.uv.map((a) => Math.round(Math.min(1, Math.max(0, a)) * 65535)) : [0, 0]))), true)); scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p))); stats[name] = `${ts.length}△ ${v.length} đỉnh`;
}
async function save(file) { fs.mkdirSync(OUT, { recursive: true }); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(path.join(OUT, file), doc); console.log(JSON.stringify(stats, null, 1), file, fs.statSync(path.join(OUT, file)).size, 'byte'); }
export { S, read, each, box, frame, parts, shade, cut, dye, stamp, rect, quad, slab, lathe, wheel, slim, shape, add, save, hex, lin, lum, mid, faceN, areaOf, blend, Q, THREE, sharp, RAW, OUT, RUB, RIM, HOLE, doc };
