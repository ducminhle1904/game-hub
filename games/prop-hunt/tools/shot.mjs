// Chụp trang bằng Chrome thật (có GPU). node tools/shot.mjs <out.png> <đường dẫn+query> [rộng] [cao] [cổng]
import { chromium } from 'playwright-core';
const [out, url, w = 1600, h = 900, port = 5180] = process.argv.slice(2);
const BASE = process.env.BASE ?? `http://localhost:${port}`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (m.type() !== 'debug') console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
await p.goto(`${BASE}/prop-hunt${url}`);
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 25000 }).catch(() => console.log('KHÔNG SẴN SÀNG sau 25s'));
await p.waitForTimeout(500);
await p.screenshot({ path: out });
await b.close();
