import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const [name, q] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 810 } }); const L = [];
p.on('pageerror', (x) => L.push(x.message)); p.on('console', (m) => m.type() === 'error' && L.push(m.text()));
await p.goto(`http://127.0.0.1:5421/games/city/dev-city.html${q}`); await p.waitForTimeout(6000);
const z0 = await p.screenshot({ path: `/private/tmp/city/kiem/${name}-1.png` });
await p.mouse.move(720, 420); for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, -240); await p.waitForTimeout(90); }
await p.waitForTimeout(2000); const z1 = await p.screenshot({ path: `/private/tmp/city/kiem/${name}-2.png` });
console.log(name, 'zoom đổi hình:', !z0.equals(z1), 'chờ shader:', await p.evaluate(() => document.querySelector('canvas')?.pipe?.pending), 'lỗi:', L); await b.close();
