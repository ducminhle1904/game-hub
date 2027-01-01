// Ảnh nền cho màn chọn thời: đúng khung đầu tiên của dev-live.html mỗi thời, ngang 1920 x 1080 và dọc 390 x 844 (x2). Chạy lại khi cảnh đổi nhiều:
//   node games/city/tools/chup-thoi.mjs [thuoc-dia hien-dai tuong-lai]   (cần server ở cổng 5411, hoặc đặt GOC=http://...)
import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs';
const ages = process.argv.slice(2), base = process.env.GOC ?? 'http://127.0.0.1:5411', out = new URL('../assets/thoi/', import.meta.url), b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const age of ages.length ? ages : ['thuoc-dia', 'hien-dai', 'tuong-lai']) for (const [tag, width, height, dpr] of [['', 1920, 1080, 1], ['-doc', 390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: !!tag, hasTouch: !!tag }); await p.goto(`${base}/games/city/dev-live.html?thoi=${age}&q=high&speed=0&nen=0${process.env.THEM ?? ""}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 }); await p.addStyleTag({ content: '#ui { visibility: hidden !important; } #ui * { visibility: hidden !important; }' }); await p.waitForTimeout(300);
  const png = (await p.screenshot()).toString('base64'), webp = await p.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png);
  const buf = Buffer.from(webp, 'base64'); writeFileSync(new URL(`canh-${age}${tag}.webp`, out), buf); console.log(age, tag || 'ngang', (buf.length / 1024).toFixed(0), 'KB'); await p.close();
} await b.close();
