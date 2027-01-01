// Nướng xe Kenney Car Kit (CC0) cho thành phố: màu vào đỉnh, ba bậc chi tiết, đèn pha, đèn hậu, đèn ưu tiên thành mảnh riêng.
// Dùng (ở gốc repo): RAW_DIR=<thư mục chứa car-kit> node games/city/tools/bake-cars.mjs
// Ra games/city/assets/cars.glb. Mũi xe +Z, gốc ở mặt đường. `_TAG.x`: 1 sơn (đổi màu theo xe), 2 đèn pha, 3 đèn hậu, 4 đèn ưu tiên.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '../../..'), OUT = path.join(ROOT, 'games/city/assets'), RAW = process.env.RAW_DIR ?? '/private/tmp/city/art/raw/kenney';
const req = createRequire(path.join(ROOT, 'packages/assets/package.json')), get = (n) => import(req.resolve(n));
const { NodeIO, Document } = await get('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } = await get('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await get('meshoptimizer'), sharp = (await get('sharp')).default;
const THREE = await import(path.join(ROOT, 'games/prop-hunt/node_modules/three/build/three.module.js'));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

async function sampler(image) {
  const { data, info } = await sharp(Buffer.from(image)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return (u, v) => { const x = Math.min(info.width - 1, Math.floor((((u % 1) + 1) % 1) * info.width)), y = Math.min(info.height - 1, Math.floor((((v % 1) + 1) % 1) * info.height)), o = (y * info.width + x) * 4; return [lin(data[o] / 255), lin(data[o + 1] / 255), lin(data[o + 2] / 255)]; };
}
const mid = (a, b, c) => a.map((v, i) => (v + b[i] + c[i]) / 3);
/** lấy mẫu màu thụt vào trong tam giác một chút: UV nằm đúng ranh hai ô màu thì hay lấy nhầm ô bên */
function corners(prim, tex, m = new THREE.Matrix4(), extra = () => ({})) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices().getArray(), nm = new THREE.Matrix3().getNormalMatrix(m), tris = [];
  for (let i = 0; i < I.length; i += 3) {
    const uv = [0, 1, 2].map((k) => U.getElement(I[i + k], [])), uc = mid(...uv);
    tris.push([0, 1, 2].map((k) => {
      const v = I[i + k], u = uv[k].map((a, q) => a + (uc[q] - a) * 0.04), p = new THREE.Vector3(...P.getElement(v, [])).applyMatrix4(m), n = new THREE.Vector3(...N.getElement(v, [])).applyMatrix3(nm).normalize();
      return { p: p.toArray(), n: n.toArray(), c: tex(u[0], u[1]), t: 0, cell: `${Math.floor(uc[0] * 7.9999)}${Math.floor(uc[1] * 3.9999)}`, ...extra(v) };
    }));
  }
  return tris;
}
const areaOf = (t) => new THREE.Triangle(...t.map((q) => new THREE.Vector3(...q.p))).getArea();
/** màu trung bình theo diện tích của những mặt quay về `dir` */
function tint(ts, dir = null) { const sum = [0, 0, 0]; let w = 0; for (const t of ts) { if (dir && t[0].n[0] * dir[0] + t[0].n[1] * dir[1] + t[0].n[2] * dir[2] < 0.6) continue; const a = areaOf(t) + 1e-6; for (const q of t) for (let k = 0; k < 3; k++) sum[k] += (q.c[k] * a) / 3; w += a; } return w ? sum.map((s) => s / w) : dir ? tint(ts) : [1, 1, 1]; }
const quad = (a, b, c, d, n, col, t = 0) => { const q = (p) => ({ p, n, c: col, t, cell: '' }); return [[q(a), q(b), q(c)], [q(a), q(c), q(d)]]; };
const front = (lo, hi, z, col, t) => quad([lo[0], lo[1], z], [hi[0], lo[1], z], [hi[0], hi[1], z], [lo[0], hi[1], z], [0, 0, 1], col, t);
const topq = (lo, hi, y, col) => quad([lo[0], y, hi[2]], [hi[0], y, hi[2]], [hi[0], y, lo[2]], [lo[0], y, lo[2]], [0, 1, 0], col);

/** rút gọn, giữ ranh màu; `free`: các thuộc tính khác lấy theo đỉnh còn lại */
function simplify(tris, keep, error, { colour = 1, normal = 0.2 } = {}) {
  const key = new Map(), verts = [], idx = [];
  // hàn theo vị trí và màu, bỏ pháp tuyến để cạnh cứng không chặn; pháp tuyến tính lại theo góc
  for (const t of tris) for (const q of t) { const k = [...q.p.map((v) => Math.round(v * 2000)), ...q.c.map((v) => Math.round(v * 40)), q.t, q.zone ?? 0].join(); if (!key.has(k)) { key.set(k, verts.length); verts.push(q); } idx.push(key.get(k)); }
  const P = new Float32Array(verts.flatMap((q) => q.p)), A = new Float32Array(verts.flatMap((q) => [...q.c, ...q.n.map((v) => v * 0.5)]));
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), P, 3, A, 6, [colour, colour, colour, normal, normal, normal], null, Math.max(3, Math.floor(keep) * 3), error, ['Prune']);
  const res = []; for (let i = 0; i < out.length; i += 3) res.push([0, 1, 2].map((k) => ({ ...verts[out[i + k]] })));
  return crease(res.filter((t) => areaOf(t) > 1e-7), 40);
}
function crease(tris, deg) {
  const cos = Math.cos((deg * Math.PI) / 180), at = new Map(), face = tris.map((t) => { const [a, b, c] = t.map((q) => new THREE.Vector3(...q.p)); return b.sub(a).cross(c.sub(a)); });
  tris.forEach((t, i) => t.forEach((q) => { const k = q.p.map((v) => Math.round(v * 2000)).join(); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }));
  const unit = face.map((f) => f.clone().normalize());
  tris.forEach((t, i) => t.forEach((q) => { const n = new THREE.Vector3(); for (const j of at.get(q.p.map((v) => Math.round(v * 2000)).join())) if (unit[i].dot(unit[j]) > cos) n.add(face[j]); q.n = n.normalize().toArray(); }));
  return tris;
}
/** Rút theo dáng, bỏ qua màu, rồi mỗi tam giác lấy lại màu và thuộc tính của mặt gốc gần nhất: ít tam giác hơn hẳn, ranh màu hơi răng cưa nên chỉ dùng cho bản ở xa. */
function shape(tris, keep, error = 0.3, deg = 50) {
  const key = new Map(), P = [], idx = []; for (const t of tris) for (const q of t) { const k = q.p.map((v) => Math.round(v * 500)).join(); if (!key.has(k)) { key.set(k, P.length / 3); P.push(...q.p); } idx.push(key.get(k)); }
  const [out] = MeshoptSimplifier.simplify(Uint32Array.from(idx), Float32Array.from(P), 3, Math.min(tris.length, Math.max(4, Math.round(keep))) * 3, error, ['Prune']), v = (i) => P.slice(i * 3, i * 3 + 3), src = tris.map((t) => ({ t, c: mid(...t.map((q) => q.p)), n: new THREE.Triangle(...t.map((q) => new THREE.Vector3(...q.p))).getNormal(new THREE.Vector3()) })), res = [];
  for (let i = 0; i < out.length; i += 3) {
    const ps = [v(out[i]), v(out[i + 1]), v(out[i + 2])], c = mid(...ps), n = new THREE.Triangle(...ps.map((q) => new THREE.Vector3(...q))).getNormal(new THREE.Vector3());
    const best = (at) => { let b = null, d = 9e9; for (const o of src) { const e = Math.hypot(at[0] - o.c[0], at[1] - o.c[1], at[2] - o.c[2]) + (1 - n.dot(o.n)) * 0.15; if (e < d) { d = e; b = o; } } return b.t; }, own = best(c);
    res.push(ps.map((q) => { let b = own[0], d = 9e9; for (const o of own) { const e = Math.hypot(q[0] - o.p[0], q[1] - o.p[1], q[2] - o.p[2]); if (e < d) { d = e; b = o; } } const j = b.b0 === undefined ? null : best(q).reduce((a, o) => (Math.hypot(q[0] - o.p[0], q[1] - o.p[1], q[2] - o.p[2]) < Math.hypot(q[0] - a.p[0], q[1] - a.p[1], q[2] - a.p[2]) ? o : a)); return { ...b, ...(j && { b0: j.b0, b1: j.b1, w0: j.w0 }), p: q, zone: own[0].zone, t: own[0].t }; }));
  }
  return crease(res.filter((t) => areaOf(t) > 1e-7), deg);
}
function writer(material = 'solid') {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('city'), mat = doc.createMaterial(material).setRoughnessFactor(0.85), stats = {};
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  return {
    stats,
    /** `extra`: tên thuộc tính -> [kiểu, mảng typed, hàm lấy giá trị] */
    add(name, tris, extra = { _TAG: ['VEC4', Uint8Array, (q) => [q.t, 0, 0, q.k ?? 0]] }) {
      const key = new Map(), v = [], idx = [];
      for (const t of tris) for (const q of t) { const k = JSON.stringify([q.p.map((a) => Math.round(a * 4000)), q.n.map((a) => Math.round(a * 60)), q.c.map((a) => Math.round(a * 255)), Object.values(extra).map((e) => e[2](q))]); if (!key.has(k)) { key.set(k, v.length); v.push(q); } idx.push(key.get(k)); }
      const acc = (type, arr, norm = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buf);
      const p = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', v.length > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)))
        .setAttribute('POSITION', acc('VEC3', Float32Array.from(v.flatMap((q) => q.p)))).setAttribute('NORMAL', acc('VEC3', Int8Array.from(v.flatMap((q) => q.n.map((a) => Math.round(a * 127)))), true))
        .setAttribute('COLOR_0', acc('VEC4', Uint16Array.from(v.flatMap((q) => [...q.c, 1].map((a) => Math.round(Math.min(1, a) * 65535)))), true));
      for (const [k, [type, T, f]] of Object.entries(extra)) p.setAttribute(k, acc(type, T.from(v.flatMap(f))));
      scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
      stats[name] = tris.length;
    },
    async save(file) { doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(path.join(OUT, file), doc); console.log(file, fs.statSync(path.join(OUT, file)).size, 'byte'); },
  };
}

// tên trong game -> [file, cỡ nhân, đổi màu được không]
const CARS = { sedan: ['sedan', 1.72, 1], suv: ['suv', 1.7, 1], van: ['van', 1.72, 1], hatchback: ['hatchback-sports', 1.6, 1], truck: ['truck', 1.75, 1], delivery: ['delivery', 1.72, 1], taxi: ['taxi', 1.72, 0], police: ['police', 1.6, 0], ambulance: ['ambulance', 1.72, 0], firetruck: ['firetruck', 2, 0] };
const DIR = path.join(RAW, 'car-kit/kenney_car-kit_3.1/Models/GLB format'), out = writer(), sat = (c) => Math.max(...c) - Math.min(...c), lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const face = (a, b, c, d, n, col, t) => { const q = (p) => ({ p, n, c: col, t, cell: '' }); return [[q(a), q(b), q(c)], [q(a), q(c), q(d)]]; };
function box(x0, x1, y0, y1, z0, z1, col, t = 0) { return [...face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, t), ...face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, t), ...face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, t), ...face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, t), ...face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col, t)]; }
/** bánh xe: trụ nằm ngang `n` cạnh, mặt ngoài có vành sáng */
function wheel(x, y, z, r, w, n) { const T = [0.035, 0.036, 0.05], H = [0.42, 0.44, 0.5], s = Math.sign(x), o = [], at = (i, k, q) => { const a = (i / n) * Math.PI * 2; return [x + q, y + Math.cos(a) * r * k, z + Math.sin(a) * r * k]; }; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, A = at(i, 1, s * w), B = at(i + 1, 1, s * w), C = at(i + 1, 1, -s * w), D = at(i, 1, -s * w); o.push(...(s > 0 ? face(A, D, C, B, [0, Math.cos(a), Math.sin(a)], T, 0) : face(D, A, B, C, [0, Math.cos(a), Math.sin(a)], T, 0))); for (const [k, c, e] of n > 6 ? [[1, T, 0], [0.62, H, 0.012]] : [[1, T, 0]]) { const q = (p) => ({ p, n: [s, 0, 0], c, t: 0, cell: '' }), P = [q([x + s * (w + e), y, z]), q(at(i, k, s * (w + e))), q(at(i + 1, k, s * (w + e)))]; o.push(s > 0 ? [P[0], P[1], P[2]] : [P[0], P[2], P[1]]); } } return o.map((t) => { const g = new THREE.Triangle(...t.map((v) => new THREE.Vector3(...v.p))).getNormal(new THREE.Vector3()); return g.dot(new THREE.Vector3(...t[0].n)) < 0 ? [t[0], t[2], t[1]] : t; }); }
for (const [name, [file, k, dye]] of Object.entries(CARS)) {
  const d = await io.read(path.join(DIR, `${file}.glb`)), tex = await sampler(d.getRoot().listTextures()[0].getImage()), S = new THREE.Matrix4().makeScale(k, k, k), body = [], wheels = [];
  for (const n of d.getRoot().listNodes()) { if (!n.getMesh()) continue; const M = new THREE.Matrix4().multiplyMatrices(S, new THREE.Matrix4().fromArray(n.getWorldMatrix())), ts = n.getMesh().listPrimitives().flatMap((p) => corners(p, tex, M)); if (/wheel/.test(n.getName())) { const P = ts.flat().map((q) => q.p), lo = [0, 1, 2].map((a) => Math.min(...P.map((p) => p[a]))), hi = [0, 1, 2].map((a) => Math.max(...P.map((p) => p[a]))); wheels.push({ c: lo.map((v, a) => (v + hi[a]) / 2), r: (hi[1] - lo[1]) / 2, w: (hi[0] - lo[0]) / 2 }); } else body.push(...ts); }
  const area = {}, hue = (c) => { const m = Math.max(...c), i = c.indexOf(m), l = c.indexOf(Math.min(...c)); return `${i}${l}`; }; for (const t of body) if (sat(t[0].c) > 0.12) area[hue(t[0].c)] = (area[hue(t[0].c)] ?? 0) + areaOf(t); const paint = Object.entries(area).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (dye) for (const t of body) if (sat(t[0].c) > 0.12 && hue(t[0].c) === paint) for (const q of t) q.t = 1;
  const P = body.flat().map((q) => q.p), W = Math.max(...P.map((p) => p[0])), top = Math.max(...P.map((p) => p[1])), at = (s) => Math.max(...P.filter((p) => Math.abs(Math.abs(p[0]) - W * 0.68) < W * 0.34 && p[1] > top * 0.26 && p[1] < top * 0.6).map((p) => p[2] * s)), y = top * (top > 2.3 ? 0.3 : 0.4), F = at(1), R = at(-1), lamps = [];
  for (const s of [-1, 1]) lamps.push(...box(s * W * 0.68 - 0.15, s * W * 0.68 + 0.15, y - 0.08, y + 0.08, F - 0.05, F + 0.03, [1, 0.9, 0.66], 2), ...box(s * W * 0.72 - 0.13, s * W * 0.72 + 0.13, y - 0.07, y + 0.07, -R - 0.03, -R + 0.05, [0.7, 0.03, 0.02], 3));
  if (['police', 'ambulance', 'firetruck'].includes(name)) { const z = name === 'police' ? -0.1 : name === 'ambulance' ? 0.55 : 1.5, Y = Math.max(...P.filter((p) => Math.abs(p[2] - z) < 0.5 && Math.abs(p[0]) < 0.7).map((p) => p[1])); lamps.push(...box(-0.55, -0.02, Y - 0.02, Y + 0.16, z - 0.13, z + 0.13, [0.05, 0.16, 0.8], 4), ...box(0.02, 0.55, Y - 0.02, Y + 0.16, z - 0.13, z + 0.13, [0.8, 0.05, 0.03], 4)); }
  const round = (n) => wheels.flatMap((w) => wheel(w.c[0], w.c[1], w.c[2], w.r, w.w, n)), keepT = (ts) => ts.map((t) => { const v = t.filter((q) => q.t === 1).length > 1 ? 1 : 0; return t.map((q) => ({ ...q, t: q.t > 1 ? q.t : v })); });
  out.add(`${name}~0`, [...keepT(simplify(body, 620, 0.02)), ...lamps, ...round(10)]); out.add(`${name}~1`, [...keepT(simplify(body, 210, 0.08)), ...lamps, ...round(6)]); out.add(`${name}~2`, [...keepT(shape(body, 46, 0.3)), ...lamps.filter((t) => Math.abs(t[0].n[2]) > 0.9), ...wheels.flatMap((w) => wheel(w.c[0], w.c[1], w.c[2], w.r, w.w, 4))]);
}
console.log(out.stats); await out.save('cars.glb');
