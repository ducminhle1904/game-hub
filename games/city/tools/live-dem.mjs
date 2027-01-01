// Lệnh vẽ, tam giác của bản ghép ở bốn mức zoom, ba mức đồ hoạ, ngày và đêm: node live-dem.mjs [--engine webkit] [--base ...]
import { createRequire } from 'node:module'; const R = new URL('../../../', import.meta.url).pathname, { chromium, webkit } = createRequire(R + 'package.json')('playwright-core');
const a = process.argv.slice(2), opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), base = opt('--base', 'http://127.0.0.1:5411'), CAP = { high: 800, medium: 450, low: 250 };
const b = opt('--engine', 'chrome') === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), errs = [], out = [];
await Promise.all([['high', 2198400], ['medium', 2226600], ['low', 2198400], ['high', 2226600], ['low', 2226600]].map(async ([q, t]) => {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => errs.push(`${q} ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || /WebGL|shader/i.test(m.text())) errs.push(`${q} ${m.text().slice(0, 200)}`); });
  await p.goto(`${base}/games/city/dev-live.html?thoi=${opt('--thoi', 'hien-dai')}&auto=0&q=${q}&t=${t}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 90000 });
  out.push(`${q.padEnd(6)} ${t === 2198400 ? 'ngày' : 'tối '} ` + await p.evaluate(async ([cap]) => {
    const d = window.dev, I = d.gfx.pipe.renderer.info.render, O = []; d.hold(); const house = d.map.buildings.map((h) => [h, d.folk.inHouse(h.id).length]).sort((x, y) => y[1] - x[1])[0][0];
    /* chỗ đông người ngoài trời nhất, ô 40 m */ const G = new Map(), at = d.crowd.at; d.frame(0); for (const f of d.folk.folk) if (f.who >= 0 && f.inside < 0 && at[f.id * 3 + 1] > -50) { const k = `${Math.round(at[f.id * 3] / 40)},${Math.round(at[f.id * 3 + 2] / 40)}`; G.set(k, (G.get(k) ?? 0) + 1); } const [bx, bz] = ([...G].sort((x, y) => y[1] - x[1])[0]?.[0] ?? '0,0').split(',').map((v) => v * 40);
    for (const [n, z, px = bx, pz = bz] of [['thành phố', 0], ['khu phố', 0.33], ['con phố', 0.66], ['chỗ đông', 0.77], ['vỉa hè', 1], ['mở nhà', -1]]) { if (z >= 0) { d.look(px, pz, z); } else d.openHouse(house.id); d.eye.snap(); let c = 0, t = 0; for (let i = 0; i < 60; i++) { d.frame(1 / 60); if (i % 4 === 0) await new Promise((f) => { setTimeout(f, 3); }); if (i > 30) { c = Math.max(c, I.calls); t = Math.max(t, I.triangles); } } O.push(`${n} ${c} lệnh ${Math.round(t / 1000)}k${t / 1000 > cap || c > 60 ? ' VƯỢT' : ''}`); }
    return O.join(' | ');
  }, [CAP[q]])); await p.close();
})); console.log(out.sort().join('\n')); console.log('trần', JSON.stringify(CAP), '60 lệnh; lỗi', errs.length, [...new Set(errs)].slice(0, 5)); await b.close();
