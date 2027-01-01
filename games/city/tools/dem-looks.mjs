// Đếm tam giác, lệnh vẽ, bộ nhớ, dung lượng tải của người và xe: bản cũ (`cu`) và bản đang dùng (`c`); KIEU=cu,b,c để chọn. Không đo ms. Ba mức đồ hoạ, mỗi lần ba trang song song. Dùng (ở gốc repo, vite ở 5411): node games/city/tools/dem-looks.mjs [số người] [số xe] [ra.json]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const ROOT = path.resolve(import.meta.dirname, '../../..'), { chromium } = createRequire(path.join(ROOT, 'package.json'))('playwright-core'), [N = '2500', M = '400', OUT = ''] = process.argv.slice(2), BASE = process.env.BASE ?? 'http://127.0.0.1:5411', A = path.join(ROOT, 'games/city/assets'), KIEU = (process.env.KIEU ?? 'c').split(','), MAP = process.env.MAP ?? 'map=modern&x=-24&z0=14';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), rows = [];
for (const Q of ['high', 'medium', 'low']) await Promise.all(KIEU.map(async (k) => {
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) bad.push(m.text().slice(0, 160)); });
  await p.goto(`${BASE}/games/city/dev-city.html?${MAP}&n=${N}&m=${M}&h=${process.env.H ?? 12}&hud=0&q=${Q}&verts=1200&index=3200&looks=${k}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
  const r = await p.evaluate(async () => {
    const d = window.dev, I = d.gfx.pipe.renderer.info.render, out = {}; d.hold(); await new Promise((f) => setTimeout(f, 60));
    for (const [name, z] of [['cả thành phố', 0], ['khu phố', 0.33], ['con phố', 0.66], ['vỉa hè', 1]]) { d.set({ z, x: -24, z0: 14, snap: true }); let calls = 0, tris = 0; for (let i = 0; i < 40; i++) { d.frame(1 / 60); if (i % 8 === 0) await d.calm(); if (i > 19) { calls = Math.max(calls, I.calls); tris = Math.max(tris, I.triangles); } } // riêng người, xe: cộng số bản vẽ x tam giác, chưa kể lần vẽ bóng
      const own = (g) => { let t = 0, c = 0; g.traverse((o) => { const n = o.geometry?.instanceCount; if (!n || !o.visible) return; t += n * o.geometry.index.count / 3; c++; }); return [Math.round(t), c]; }; out[name] = { lenh: calls, tamGiac: tris, nguoi: own(d.crowd.group), xe: own(d.traffic.group), bacNguoi: [...d.crowd.stats.lod], bacXe: [...d.traffic.stats.lod], cpu: [d.cost.folk, d.cost.cars] }; }
    const mem = (g) => { const seen = new Set(); let v = 0; g.traverse((o) => { if (!o.geometry) return; for (const a of [o.geometry.index, ...Object.values(o.geometry.attributes)]) { const x = a?.isInterleavedBufferAttribute ? a.data.array : a?.array; if (x && !seen.has(x)) { seen.add(x); v += x.byteLength; } } }); return v / 1048576; };
    return { out, nho: { nguoi: mem(d.crowd.group), xe: mem(d.traffic.group) }, cho: d.gfx.pipe.pending };
  });
  await p.context().close(); rows.push({ k, muc: Q, ...r, bad });
}));
await b.close(); rows.sort((x, y) => KIEU.indexOf(x.k) - KIEU.indexOf(y.k));
const size = (...f) => f.reduce(([a, g], x) => { const d = fs.readFileSync(path.join(A, x)); return [a + d.length, g + (/(webp)$/.test(x) ? d.length : zlib.gzipSync(d).length)]; }, [0, 0]).map((v) => `${(v / 1024).toFixed(0)} KB`).join(' / gzip '), P = ['people.glb', 'people.bin', 'people.json'];
const tai = { cu: { nguoi: size(...P), xe: size('cars.glb') }, b: { nguoi: size(...P.map((f) => `nguoi/b/${f}`)), xe: size('xe/b.glb') }, c: { nguoi: size(...P.map((f) => `nguoi/b/${f}`), ...fs.readdirSync(path.join(A, 'nguoi/c')).map((f) => `nguoi/c/${f}`)), xe: size('xe/b.glb', 'xe/c.webp') } };
for (const r of rows) { console.log(`\n== ${r.k} ${r.muc}: tải người ${tai[r.k].nguoi}, xe ${tai[r.k].xe}; hình trong bộ nhớ người ${r.nho.nguoi.toFixed(1)} MB, xe ${r.nho.xe.toFixed(1)} MB; chờ shader ${r.cho}; lỗi ${r.bad.length} ${r.bad[0] ?? ''}`); for (const [z, v] of Object.entries(r.out)) console.log(`${z}: ${v.lenh} lệnh, ${(v.tamGiac / 1000).toFixed(0)} nghìn tam giác | người ${v.nguoi} [${v.bacNguoi}] | xe ${v.xe} [${v.bacXe}]`); }
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ N, M, tai, rows }, null, 1));
