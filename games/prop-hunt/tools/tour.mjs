// Đi qua các map ở độ phân giải Retina, đo khung hình khi đang chạy trong trận: node tools/tour.mjs <thư mục ảnh> <map,map,...> [chế độ] [cổng]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const [dir, maps, mode = 'classic', port = 5192] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const BASE = process.env.BASE ?? `http://localhost:${port}`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1728, height: 1000 }, deviceScaleFactor: 2 }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(`${BASE}/prop-hunt/`); await p.waitForFunction(() => window.__game?.stage); await p.evaluate(() => __game.create()); await p.waitForFunction(() => __game.room);
for (const map of maps.split(',')) {
  await p.evaluate((o) => { const s = (m) => __game.net.send(m); s({ t: 'settings', settings: { map: o.map, mode: o.mode, hideTime: 10, huntTime: 60, rounds: 1, fill: 8, hunters: 2 } }); s({ t: 'ready', on: true }); s({ t: 'start' }); }, { map, mode });
  const t0 = Date.now(); await p.waitForFunction((m) => __game.playing && __game.self && __game.stage?.map.id === m, map, { timeout: 20000 }); const load = Date.now() - t0;
  await p.waitForTimeout(900); await p.keyboard.down('KeyD'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => new Promise((r) => { const l = []; let a = performance.now(); const f = () => { const n = performance.now(); l.push(n - a); a = n; if (l.length < 180) requestAnimationFrame(f); else { l.sort((x, y) => x - y); const i = __game.gfx.renderer.info.render; r({ fps: +(1000 / (l.reduce((x, y) => x + y) / l.length)).toFixed(1), p95: +l[171].toFixed(1), max: +l[179].toFixed(1), calls: i.calls, tris: i.triangles, scale: __game.gfx.scale }); } }; requestAnimationFrame(f); }));
  await p.keyboard.up('KeyD'); await p.screenshot({ path: `${dir}/${map}-${mode}.png` }); console.log(map, mode, 'tải', load + 'ms', JSON.stringify(r));
  await p.evaluate(() => __game.net.send({ t: 'stop' })); await p.waitForFunction(() => __game.room?.phase === 'lobby', null, { timeout: 8000 });
}
console.log('lỗi', errs.length, [...new Set(errs)].slice(0, 5).join('\n')); await b.close(); process.exit(errs.length ? 1 : 0);
