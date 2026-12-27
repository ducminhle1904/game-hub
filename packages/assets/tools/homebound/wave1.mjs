// Đợt 1: món đồ, mạch tài nguyên, đồ trại thêm, quái và robot.
import { read, fit, lod, bounds, lin, save, tris } from './lib.mjs';

const copy = (g) => ({ pos: [...g.pos], nrm: [...g.nrm], col: [...g.col], idx: [...g.idx] });

/** `made`: Map tên -> khối từ Blender. Trả danh sách node đồ trại thêm vào camp.glb. */
export async function wave1(made) {
  const need = (n) => made.get(n) ?? (() => { throw new Error(`thiếu ${n}`); })();
  // món đồ: cạnh dài nhất đúng 0,34 m, gốc ở tâm đáy (thân và đèn chung phép đổi)
  const items = [];
  for (const name of 'scrap ore fiber crystal gel hop lamp boom berry'.split(' ')) {
    const gs = [need(name), made.get(`${name}Glow`)].filter(Boolean), { lo, hi, size } = bounds(...gs), k = 0.34 / Math.max(...size);
    const at = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    for (const g of gs) g.pos = g.pos.map((v, i) => (v - at[i % 3]) * k);
    // trần 300 tính cả phần sáng
    const lit = gs[1] ? Math.min(tris(gs[1]), 100) : 0;
    items.push({ name, g: lod(gs[0], 298 - lit) });
    if (gs[1]) items.push({ name: `${name}Glow`, g: lod(gs[1], lit) });
  }
  await save(items, 'items.glb');

  const nodes = [];
  for (const name of 'scrap ore fiber crystal hop lamp boom berry'.split(' ').map((n) => `n_${n}`)) {
    const g = need(name), glow = made.get(`${name}Glow`), lit = glow ? tris(glow) : 0;
    for (const [suffix, max] of [['', 448], ['~far', 118]]) {
      const share = glow ? Math.min(lit, Math.floor(max * 0.4)) : 0;
      // bụi sợi nhiều mảnh rời không rút thêm được: bản xa dựng riêng
      nodes.push({ name: name + suffix, g: lod(made.get(name + suffix) ?? g, max - share) });
      if (glow) nodes.push({ name: `${name}Glow${suffix}`, g: lod(glow, share) });
    }
    if (made.has(`${name}~dry`)) nodes.push({ name: `${name}~dry`, g: lod(need(`${name}~dry`), 118) });
  }
  for (const [name, max] of [['boulder', 398], ['chest', 398], ['sprout', 80]]) nodes.push({ name, g: lod(need(name), max) });
  await save(nodes, 'nodes.glb');

  const camp = [];
  for (const [name, max] of [['bench', 900], ['store', 900], ['shield', 900], ['pump', 600], ['plot', 200], ['ruinMast', 500]]) {
    const g = need(name), glow = made.get(`${name}Glow`);
    camp.push({ name, g: lod(g, max - 2 - (glow ? tris(glow) : 0)) });
    if (glow) camp.push({ name: `${name}Glow`, g: glow });
  }
  camp.push({ name: 'ruinDome', g: await ruin('k77', 4.3, 1996, 0.62) }, { name: 'ruinPod', g: await ruin('k60', 2.9, 996, 0.66) });
  return camp;
}

/** Nhà hỏng: bẻ mất một góc trên theo mép răng cưa, sẫm màu, rêu phủ mặt ngửa, lún nghiêng. */
async function ruin(key, h, max, cut) {
  const g = await read(key);
  fit([g], { h });
  const { hi } = bounds(g), idx = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const c = [0, 1, 2].map((i) => [0, 1, 2].reduce((s, k) => s + g.pos[g.idx[t + k] * 3 + i], 0) / 3);
    const jag = 0.16 * Math.sin(c[0] * 4.1) + 0.12 * Math.sin(c[2] * 5.3);
    if (!(c[1] / h + jag * 0.6 + (c[0] / hi[0]) * 0.16 > cut + 0.08 && c[0] > -hi[0] * 0.25)) idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
  }
  g.idx = idx;
  const r = lod(g, Math.floor(max / 2) - 4), moss = lin(0x5d9a4e), grime = lin(0x3f3a52);
  const tilt = -0.07, cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let i = 0; i < r.pos.length / 3; i++) {
    const o = i * 3, [x, y, z] = r.pos.slice(o, o + 3), up = r.nrm[o + 1];
    const patch = Math.sin(x * 2.3 + z * 1.7) * Math.sin(z * 2.9 - x * 1.1 + y) * 0.5 + 0.5;
    const m = Math.min(1, Math.max(0, up * 1.2 - 0.15) * (0.45 + patch) + Math.max(0, 0.22 - y / h) * 3.5);
    for (let k = 0; k < 3; k++) {
      const dull = r.col[o + k] * 0.55 + grime[k] * 0.25;
      r.col[o + k] = dull + (moss[k] * (0.8 + 0.35 * patch) - dull) * m;
    }
    r.pos[o] = x * cos - y * sin; r.pos[o + 1] = x * sin + y * cos;
  }
  const low = bounds(r).lo[1];
  r.pos = r.pos.map((v, i) => (i % 3 === 1 ? v - low : v));
  // đã vỡ thì nhìn được vào trong: thêm mặt lộn ngược, sẫm hơn
  const n = r.pos.length / 3;
  for (const v of [...r.pos]) r.pos.push(v);
  for (const v of [...r.nrm]) r.nrm.push(-v);
  for (const v of [...r.col]) r.col.push(v * 0.45);
  for (let t = 0, len = r.idx.length; t < len; t += 3) r.idx.push(r.idx[t] + n, r.idx[t + 2] + n, r.idx[t + 1] + n);
  return r;
}
