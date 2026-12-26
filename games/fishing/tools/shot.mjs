// Chụp trang bằng Chrome thật (GPU Metal). node tools/shot.mjs <out.png> <đường dẫn+query> [rộng] [cao] [đoạn JS chạy trước khi chụp] [chờ ms]
import { chromium } from 'playwright-core';
const [out, url, w = 1600, h = 900, js = '', wait = 600] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (m.type() !== 'debug') console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
await p.goto(`${process.env.BASE ?? 'http://localhost:5180'}/fishing${url}`);
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 25000 }).catch(() => console.log('KHÔNG SẴN SÀNG sau 25s'));
if (js) console.log('js →', JSON.stringify(await p.evaluate(js)));
await p.waitForTimeout(+wait);
await p.screenshot({ path: out });
await b.close();
