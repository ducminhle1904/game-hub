import { createRequire } from 'node:module';
const ROOT = '__REPO__';
const req = createRequire(ROOT + '/packages/assets/package.json');
const { NodeIO } = await import(req.resolve('@gltf-transform/core'));
const { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions'));
const { MeshoptDecoder } = await import(req.resolve('meshoptimizer')); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(ROOT + '/packages/assets/public/models/kaykit/city.glb');
for (const m of d.getRoot().listMeshes()) {
  if (!/withoutBase|car_sedan|streetlight|trafficlight_A/.test(m.getName())) continue;
  const p = m.listPrimitives()[0], P = p.getAttribute('POSITION'), U = p.getAttribute('TEXCOORD_0'), I = p.getIndices().getArray();
  const n = P.getCount(), par = [...Array(n).keys()], find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  const key = new Map(); for (let i = 0; i < n; i++) { const e = P.getElement(i, []).map((v) => Math.round(v * 500)).join(); if (key.has(e)) par[find(i)] = find(key.get(e)); else key.set(e, i); }
  for (let i = 0; i < I.length; i += 3) { par[find(I[i])] = find(I[i + 1]); par[find(I[i + 1])] = find(I[i + 2]); }
  const c = new Map();
  for (let i = 0; i < I.length; i += 3) { const r = find(I[i]); if (!c.has(r)) c.set(r, { t: 0, mn: [9e9, 9e9, 9e9], mx: [-9e9, -9e9, -9e9], cells: new Set() }); const o = c.get(r); o.t++; for (let k = 0; k < 3; k++) { const e = P.getElement(I[i + k], []); for (let a = 0; a < 3; a++) { o.mn[a] = Math.min(o.mn[a], e[a]); o.mx[a] = Math.max(o.mx[a], e[a]); } const u = U.getElement(I[i + k], []); o.cells.add(`${Math.floor(u[0] * 7.999)}${Math.floor(u[1] * 3.999)}`); } }
  console.log('==', m.getName(), 'comp', c.size);
  for (const o of [...c.values()].sort((a, b) => b.t - a.t).slice(0, 60)) console.log('  t', o.t, o.mx.map((v, i) => (v - o.mn[i]).toFixed(2)).join('x'), 'at', o.mx.map((v, i) => ((v + o.mn[i]) / 2).toFixed(2)).join(','), 'cells', [...o.cells].join(' '));
}
