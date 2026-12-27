// Model của Đường Về: public/models/homebound/*.glb. Nguồn CC0 Quaternius (poly.pizza) và đồ tự dựng ở homebound/models/*.py.
// Mét, y lên, gốc ở tâm đáy, mặt trước +Z, màu ở đỉnh, một vật liệu `solid`; phần tự sáng ở node `<tên>Glow`.
// Dùng: node tools/build-homebound.mjs. RAW_DIR: chỗ chứa file tải về; OUT_DIR: ghi chỗ khác; BPY_PYTHON: xem dungeon/pack.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { fetchMissing, MODELS } from './homebound/fetch.mjs';
import { read, fit, split, lod, facet, near, lin, bounds, save, out } from './homebound/lib.mjs';
import { wave1 } from './homebound/wave1.mjs';
import { crew, foe, fly, thief, robot, boss } from './homebound/actors.mjs';
import { built } from './dungeon/pack.mjs';

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
await fetchMissing();
await crew();
await foe();
await robot();

// ── Trại ──
const camp = [];
for (const [name, key, h] of [['dome', 'k77', 4.6], ['pod', 'k60', 3.2], ['garden', 'k70', 3.0], ['solar', 'k39', 1.7], ['radar', 'k61', 3.6], ['rover', 'k07', 2.0], ['crate', 'k44', 0.9], ['jar', 'k45', 0.6], ['wreck', 'k57', 3.2]]) {
  let g = await read(key), glow = null;
  // toạ độ gốc của file: ô tròn và lỗ đỉnh của dome là màu sẫm nhất, kính pod là mặt phẳng lùi vào trong vành
  const b = bounds(g);
  if (name === 'dome') [g, glow] = split(g, (c, p) => near(c, 0x222222) && p[1] > b.lo[1] + b.size[1] * 0.2);
  if (name === 'pod') [g, glow] = split(g, (c, p, n) => n[2] > 0.97 && Math.abs(p[2] - 1.59) < 0.03 && !near(c, 0x383838));
  if (name === 'jar') [g, glow] = split(g, (c) => near(c, 0xfcb43a));
  fit(glow ? [g, glow] : [g], { h });
  // rover nặng nhất trại; khoang rơi chia nhỏ để có vệt khói rồi rút lại cho vừa trần
  if (name === 'rover') g = lod(g, 3450);
  if (name === 'wreck') { soot((g = subdivide(g))); g = lod(g, 2950); }
  camp.push({ name, g });
  if (glow) camp.push({ name: `${name}Glow`, g: glow });
}

/** Chia mỗi tam giác làm bốn: đủ đỉnh cho vệt khói chuyển mềm. */
function subdivide(g) {
  const to = { pos: [], nrm: [], col: [], idx: [] }, seen = new Map();
  const add = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!seen.has(key)) { seen.set(key, to.pos.length / 3); for (const k of ['pos', 'nrm', 'col']) to[k].push(...[0, 1, 2].map((i) => (g[k][a * 3 + i] + g[k][b * 3 + i]) / 2)); }
    return seen.get(key);
  };
  for (let t = 0; t < g.idx.length; t += 3) {
    const [a, b, c] = g.idx.slice(t, t + 3), [x, y, z] = [add(a, a), add(b, b), add(c, c)], [ab, bc, ca] = [add(a, b), add(b, c), add(c, a)];
    to.idx.push(x, ab, ca, ab, y, bc, ca, bc, z, ab, bc, ca);
  }
  return to;
}

/** Ám khói: đậm dần về đáy và quanh miệng khoang (vành tròn phía +Z). */
function soot(g) {
  const { hi, size } = bounds(g), dark = lin(0x2a2320), H = size[1];
  for (let i = 0; i < g.pos.length / 3; i++) {
    const [x, y, z] = g.pos.slice(i * 3, i * 3 + 3);
    const low = Math.min(1, Math.max(0, 1 - y / (H * 0.7)) * 1.6);
    const mouth = Math.max(0, 1 - Math.abs(hi[2] - z) / (H * 0.3)) * 0.8 + Math.max(0, 1 - Math.hypot(x, y - H / 2, hi[2] - z) / (H * 0.45));
    const k = Math.min(0.95, low * 1.1 + mouth) * (0.82 + 0.18 * Math.sin(x * 7.3 + z * 5.1 + y * 3.7));
    dark.forEach((d, c) => { g.col[i * 3 + c] += (d - g.col[i * 3 + c]) * k; });
  }
}
// đồ tự dựng: gốc giữ như file .py; cột chất lỏng của ba lô là node con, gốc ở đáy cột để game co theo y
const made = new Map(built('../homebound/props'));
for (const name of ['core', 'coreGlow', 'dock', 'dockGlow', 'pack', 'packGlass', 'packHp', 'packO2', 'packEn']) {
  const g = made.get(name);
  if (!/^pack./.test(name)) { camp.push({ name, g }); continue; }
  let at;
  if (name !== 'packGlass') {
    const { lo, hi } = bounds(g);
    at = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2].map((v) => Math.round(v * 1e4) / 1e4);
    g.pos = g.pos.map((v, i) => v - at[i % 3]);
  }
  camp.push({ name, g, at, parent: 'pack' });
}
camp.push(...(await wave1(made)));
await boss(made);
await fly(made);
await thief(made);
await save(camp, 'camp.glb');

// ── Cây, cỏ, đá ──
const flora = [];
/** max: trần tam giác của cả thân lẫn đèn; far: trần bản ~far */
async function plant(name, key, h, max, far) {
  let g = await read(key), [body, glow] = split(g, (c) => near(c, 0xc59d0a));
  const lit = glow.idx.length > 0;
  fit(lit ? [body, glow] : [body], { h });
  for (const [suffix, total] of far ? [['', max], ['~far', far]] : [['', max]]) {
    // đèn tròn giữ phần lớn hơn thân: cầu mà thiếu tam giác trông như cục đá
    const share = lit ? Math.min(glow.idx.length / 3, Math.floor(total * 0.45)) : 0;
    flora.push({ name: name + suffix, g: lod(body, total - share - 1) });
    if (lit) flora.push({ name: `${name}Glow${suffix}`, g: lod(glow, share) });
  }
}
await plant('swirl1', 'k59', 3.8, 690, 195);
await plant('swirl2', 'k62', 4.0, 690, 195);
await plant('lightTree1', 'k48', 3.4, 690, 195);
await plant('lightTree2', 'k56', 3.7, 690, 195);
await plant('fern', 'k67', 1.5, 345, 98);
await plant('reed', 'k42', 0.6, 145);
await plant('bulb', 'k26', 0.9, 245, 98);
for (const [i, key] of ['k29', 'k31', 'k27', 'k33'].entries()) {
  const g = await read(key);
  fit([g], { w: 1.5 });
  flora.push({ name: `rock${i + 1}`, g: facet(g, 140, lin(0x6f7f78)) });
}
await save(flora, 'flora.glb');

// ── Trời ──
const sky = [];
for (const [name, key] of [['planetRing', 'k78'], ['planetLava', 'k75'], ['moon', 'k76']]) {
  const g = await read(key), { size } = bounds(g);
  fit([g], { h: size[1] / Math.max(...size) });
  sky.push({ name, g: lod(g, 2450) });
}
await save(sky, 'sky.glb');

// model tự dựng của A2 (tàu, rùa, vật giao diện)
if (fs.existsSync(path.join(import.meta.dirname, 'homebound/heroes.mjs'))) await import('./homebound/heroes.mjs');

fs.writeFileSync(path.join(import.meta.dirname, 'homebound/CREDITS.md'), `# Model của Đường Về\n\nCC0 1.0, Quaternius, tải từ poly.pizza. Lõi lò, ổ cắm, ba lô, món đồ, mạch tài nguyên và đồ trại đợt 1 tự dựng ở \`props/*.py\`; tàu, rùa và vật giao diện ở \`models/*.py\`; năm món buồng lái ở \`cockpit/*.py\`. Nhà hỏng là dome và pod ở trên, bẻ và phủ rêu bằng script.\n\n${Object.entries(MODELS).map(([k, [id, t]]) => `- \`${k}\`: [${t}](https://poly.pizza/m/${id})`).join('\n')}\n`);
console.log('tổng', (fs.readdirSync(out).reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(2), 'MB');
