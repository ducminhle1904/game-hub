// Chơi thử tự động trong Chrome: node tools/play.mjs <thư mục ảnh> [map] [prop|hunter] [giây săn] [cổng]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [dir, map = 'apartment', want = 'prop', hunt = 40, port = 5180] = process.argv.slice(2);
const BASE = process.env.BASE ?? `http://localhost:${port}`;
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: +(process.env.DPR ?? 1) });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { errs.push(m.text().slice(0, 300)); } }); p.on('pageerror', (e) => errs.push('PAGE ' + e.stack?.slice(0, 700)));
const shot = (n) => p.screenshot({ path: `${dir}/${map}-${want}-${n}.png` });
const G = (f, a) => p.evaluate(f, a);
await p.goto(`${BASE}/prop-hunt/`); await p.waitForTimeout(3000); await shot('0menu');
await G(() => __game.create()); await p.waitForFunction(() => __game.room, null, { timeout: 5000 });
await G((o) => __game.net.send({ t: 'settings', settings: { map: o.map, hideTime: 10, huntTime: +o.hunt, rounds: 2, fill: 8, hunters: 2 } }), { map, hunt });
await p.waitForTimeout(3500); await shot('1lobby');
await G(() => { __game.net.send({ t: 'ready', on: true }); __game.net.send({ t: 'start' }); });
const team = () => G(() => __game.room?.players.find((q) => q.id === __game.me)?.team);
await p.waitForFunction(() => __game.playing && __game.self, null, { timeout: 25000 });
let t = await team(); console.log('vai', t);
if (t !== want) { // chờ vòng sau để đổi vai
  await p.waitForFunction((w) => __game.playing && __game.self && __game.room?.players.find((q) => q.id === __game.me)?.team === w, want, { timeout: (+hunt + 45) * 1000 }); t = await team(); console.log('đổi vai', t);
}
await p.waitForTimeout(900); await shot('2start');
const perf = () => G(() => new Promise((r) => { const l = []; let a = performance.now(); const f = () => { const n = performance.now(); l.push(n - a); a = n; if (l.length < 240) requestAnimationFrame(f); else { l.sort((x, y) => x - y); r({ fps: +(1000 / (l.reduce((x, y) => x + y) / l.length)).toFixed(1), p50: +l[120].toFixed(1), p95: +l[228].toFixed(1), p99: +l[237].toFixed(1), calls: __game.gfx.renderer.info.render.calls, tris: __game.gfx.renderer.info.render.triangles }); } }; requestAnimationFrame(f); }));
if (want === 'prop') {
  await p.keyboard.down('KeyD'); await p.waitForTimeout(500); await p.keyboard.down('KeyW'); await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(250); await shot('3run'); await p.keyboard.up('KeyW'); await p.keyboard.up('KeyD');
  const at = await G(() => { const g = __game, me = g.pred.m, V = g.gfx.camera; let best = null, bd = 1e9; g.stage.map.placed.forEach((o, i) => { if (!o.prop || o.y > 0.5) return; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < bd && d < 7) { bd = d; best = o; } }); if (!best) return null; const v = V.position.clone().set(best.x, best.y + 0.3, best.z).project(V); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, m: best.m }; });
  if (at) { await p.mouse.move(at.x, at.y); await p.waitForTimeout(250); await shot('4hover'); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(700); console.log('biến thành', at.m, '→', await G(() => __game.remotes.latest.get(__game.me)?.d)); }
  await shot('5morphed'); await p.keyboard.press('KeyQ'); await p.waitForTimeout(500); await p.keyboard.down('KeyS'); await p.waitForTimeout(500); await p.keyboard.up('KeyS'); await shot('6decoy');
} else {
  await p.waitForFunction(() => __game.room?.phase === 'hunt', null, { timeout: 20000 }); await p.waitForTimeout(400); await p.mouse.move(1000, 380); await p.keyboard.down('KeyD'); await p.waitForTimeout(700); await p.mouse.down(); await p.waitForTimeout(450); await shot('3shoot'); await p.mouse.up(); await p.keyboard.up('KeyD');
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(300); await shot('4scan'); await p.keyboard.press('Digit4'); await p.waitForTimeout(200); await p.mouse.down(); await p.waitForTimeout(100); await p.mouse.up(); await p.waitForTimeout(250); await p.keyboard.press('KeyG'); await p.waitForTimeout(1250); await shot('5grenade');
}
console.log('hiệu năng', JSON.stringify(await perf()));
await p.waitForFunction(() => __game.room?.phase === 'hunt', null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(5000); await shot('7hunt');
console.log('hoà giải', await G(() => ({ sửa: __game.pred.corrections, lệch: __game.pred.lastError, ping: +__game.net.ping.toFixed(1), người: __game.room.players.map((q) => `${q.name}:${q.team}:${q.alive ? 'sống' : 'chết'}:${q.score}`) })));
await p.waitForFunction(() => __game.room?.phase === 'roundEnd' || __game.room?.phase === 'matchEnd', null, { timeout: (+hunt + 20) * 1000 }).catch(() => console.log('không thấy kết vòng')); await p.waitForTimeout(1200); await shot('8end');
console.log('lỗi', errs.length, [...new Set(errs)].slice(0, 8).join('\n'));
await b.close();
