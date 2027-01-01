import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 810 } }); const L = [];
p.on('pageerror', (x) => L.push(x.message)); p.on('console', (m) => m.type() === 'error' && L.push(m.text()));
await p.goto('http://127.0.0.1:5421/games/city/dev-city.html?map=log&seed=8&tour=20&for=50');
for (const s of [50]) { await p.waitForTimeout(s * 1000); await p.screenshot({ path: `/private/tmp/city/kiem/tron-${s}.png` }); console.log(await p.evaluate(() => document.querySelector('#hud').textContent)); }
console.log('lỗi:', L); await b.close();
