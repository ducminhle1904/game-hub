// Mở trang, chạy một đoạn mã, chụp: node soi.mjs <engine> <WxH> 'tên|tham số|mã js (async, có dev)|chờ ms' ... ; BASE= đổi gốc
const pw = await import('/private/tmp/city/render/wt2/node_modules/playwright-core/index.mjs'), [eng, size, ...list] = process.argv.slice(2), [W, H] = size.split('x').map(Number), base = process.env.BASE ?? 'http://127.0.0.1:5413';
const b = await pw[eng].launch(eng === 'chromium' ? { channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } : {}); let bad = 0;
for (const it of list) {
  const [name, q, js = '', wait = '600'] = it.split('|'), p = await b.newPage({ viewport: { width: W, height: H }, ...(W < 500 ? { hasTouch: true, isMobile: eng === 'chromium', deviceScaleFactor: 2 } : {}) }), errs = []; p.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 3).join(' '))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const t0 = Date.now(); await p.goto(`${base}/games/city/dev-live.html?${q}`); try { await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); } catch (e) { errs.push('KHÔNG MỞ ĐƯỢC sau 60 s'); }
  const load = Date.now() - t0; let out = ''; if (js && !errs.length) out = await p.evaluate(`(async()=>{const wait=(ms)=>new Promise(f=>setTimeout(f,ms));${js}})()`).catch((e) => { errs.push(e.message.slice(0, 400)); return ''; });
  await p.waitForTimeout(+wait); await p.screenshot({ path: `/tmp/cityspike/m9/${name}.jpg`, type: 'jpeg', quality: 82 }); console.log(name, `${load} ms`, 'lỗi', errs.length, errs.slice(0, 3).join(' || '), out === undefined ? '' : JSON.stringify(out)?.slice(0, 1500)); bad += errs.length; await p.close();
} await b.close(); process.exit(bad ? 1 : 0);
