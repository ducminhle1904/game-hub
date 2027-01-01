// Thẻ có nói đúng cảnh đang vẽ không: 300 người ở 8 thời điểm, chữ "đang lái, ngồi xe, đi bộ, ở nhà" phải khớp trạng thái trên hình. node live-the.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('playwright-core');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:5411/games/city/dev-live.html?q=low&speed=1&z=0'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
console.log(JSON.stringify(await p.evaluate(async () => {
  const d = window.dev, out = { xem: 0, lech: 0, vd: [] }; d.hold(); const F = d.folk.folk.filter((q) => q.who >= 0);
  for (let k = 0; k < 8; k++) { const T = d.clock + 1777; while (d.clock < T) { while (d.clock + 10 > d.have) { d.play(0); await new Promise((f) => { setTimeout(f, 1); }); } d.play(10 / 30); }
    for (let i = 0; i < 300; i++) { const f = F[(i * 37 + k * 11) % F.length]; if (f.who < 0) continue; const c = await d.call({ t: 'who', id: f.who, at: d.shown(f.who) }), s = c.doing, ride = f.ride >= 0 || (f.tail >= 0 && d.cars.left(f.tail) >= 5), txt = /^Đang (lái|ngồi) xe|^Đang trên/.test(s) ? 'xe' : /^Đang đi bộ|chạy đi/.test(s) ? 'bộ' : 'yên', pic = ride ? 'xe' : f.state === 1 && f.unit < 0 && !f.then ? 'bộ' : 'yên'; out.xem++;
      if (txt !== pic && !(txt !== 'yên' && f.state === 0 && f.way)) { out.lech++; if (out.vd.length < 8) out.vd.push([s, pic, f.state, f.way ? Math.round(f.way.t0 - d.clock) : null, f.ride]); } } }
  return out;
}))); console.log('lỗi', errs.length); await b.close();
