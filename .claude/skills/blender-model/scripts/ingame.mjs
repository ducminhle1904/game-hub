// Chụp model trong trang thật của game, thay GLB lúc tải nên không đụng file đang dùng. Cần vite đang chạy.
// node ingame.mjs <địa chỉ gốc> <thư mục ảnh> [--swap <thư mục GLB thử>] [--size 1600x900] <tên ảnh>=<đường dẫn> ...
//   node ingame.mjs http://127.0.0.1:5180 /tmp/anh --swap /tmp/thu 'radio-1=/homebound/dev-ship.html?spot=radio&bar=0'
// GLB nào có trong thư mục thử thì trang nhận bản đó thay cho file cùng tên. Thoát mã 1 khi trang lỗi hoặc không thay được file nào.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2), opt = (k) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : null);
const swap = opt('--swap'), [width, height] = (opt('--size') ?? '1600x900').split('x').map(Number), [base, out, ...shots] = args;
if (!shots.length || shots.some((s) => !s.includes('='))) { console.error('cách dùng: ingame.mjs <địa chỉ gốc> <thư mục ảnh> [--swap thư mục] [--size RxC] <tên>=<đường dẫn> ...'); process.exit(2); }
const trial = swap ? fs.readdirSync(swap).filter((f) => f.endsWith('.glb')) : [];
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function shoot(shot) {
  const cut = shot.indexOf('='), name = shot.slice(0, cut), log = [], used = new Set(), page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => log.push(e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') log.push(m.text().slice(0, 200)); });
  await page.route('**/*.glb*', (r) => {
    const f = path.basename(new URL(r.request().url()).pathname);
    if (!trial.includes(f)) return r.continue();
    used.add(f);
    return r.fulfill({ path: path.join(swap, f), contentType: 'model/gltf-binary' });
  });
  try {
    await page.goto(new URL(shot.slice(cut + 1), base).href);
    // trang dev báo xong bằng __ready hoặc title, trang game thật thì có __game
    await page.waitForFunction(() => window.__ready || window.__game || document.title === 'ready', null, { timeout: 60000 });
    // core nạp shader ngầm, vật chưa có shader thì chưa vẽ: chờ đủ rồi mới chụp
    await page.evaluate(() => Promise.all([...document.querySelectorAll('canvas')].map((c) => c.pipe?.settle({ all: true }))));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  } catch (e) { log.push(e.message.split('\n')[0]); }
  if (swap && !used.size) log.push(`không thay được file nào, trang không tải ${trial.join(', ') || 'GLB nào trong thư mục thử'}`);
  const info = await page.evaluate(() => document.getElementById('info')?.textContent ?? '').catch(() => '');
  console.log([name, [...used].map((f) => `thay ${f}`).join(', '), info, log.length ? `LỖI ${log.join(' ; ')}` : ''].filter(Boolean).join(' | '));
  await page.close();
  return log.length;
}

let bad = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (shots.length) bad += (await shoot(shots.shift())) ? 1 : 0; }));
await browser.close();
process.exit(bad ? 1 : 0);
