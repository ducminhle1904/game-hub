// Hai Chrome thật cùng phòng, người thứ hai qua proxy trễ. node tools/duo.mjs <thư mục ảnh> <cổng dev> [trễ mỗi chiều ms]
import net from 'node:net';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [dir = '/tmp/homebound-duo', port = 5180, lag = 60] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
// trễ đều một chiều, giữ đúng thứ tự gói
const pipe = (a, b) => {
  const l = []; let on = false;
  const run = () => { const h = l[0]; if (!h) return void (on = false); on = true; setTimeout(() => { l.shift(); h.f(); run(); }, Math.max(0, h.at - Date.now())); };
  const put = (f) => { l.push({ f, at: Date.now() + +lag + Math.random() * 10 }); if (!on) run(); };
  a.on('data', (d) => put(() => b.writable && b.write(d))); a.on('end', () => put(() => b.end())); a.on('close', () => put(() => b.destroy())); a.on('error', () => {});
};
const proxy = net.createServer({ allowHalfOpen: true }, (c) => { const s = net.connect({ host: 'localhost', port: +port, allowHalfOpen: true }); c.setNoDelay(); s.setNoDelay(); pipe(c, s); pipe(s, c); }).listen(0);
await new Promise((r) => proxy.once('listening', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = [];
let fail = 0;
const check = (name, ok, v = '') => { console.log(ok ? '✓' : '✗', name, v); if (!ok) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** lái trong trang theo window.__do: đi theo lối, bắn, cầm, đi lệch */
function autopilot() {
  const P = __game.path, len = P.slice(1).map((b, i) => Math.hypot(b.x - P[i].x, b.z - P[i].z));
  const along = (p) => { let best = 1e9, s = 0, at = 0; len.forEach((L, i) => { const a = P[i], b = P[i + 1], t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L / L)), d = Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t); if (d < best) { best = d; at = s + L * t; } s += L; }); return at; };
  const point = (s) => { for (let i = 0; i < len.length; i++) { if (s <= len[i] || i === len.length - 1) { const a = P[i], b = P[i + 1], t = Math.max(0, Math.min(1, s / len[i])); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; } s -= len[i]; } };
  window.__do = { kind: 'idle' };
  let tap = 0, stuck = 0, lx = 0, lz = 0, side = 1;
  setInterval(() => {
    const G = __game, D = window.__do;
    if (!G.playing) return;
    const m = G.pred.m, c = G.core;
    let mx = 0, mz = 0, b = 0, at = null, yaw = G.rig.yaw;
    const go = (p, stop = 0.3) => { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d > stop) { mx = (p.x - m.x) / d; mz = (p.z - m.z) / d; yaw = Math.atan2(mx, mz); } };
    if (D.kind === 'out') {
      const f = G.foes.filter((f) => f.st !== 5 && Math.hypot(f.x - m.x, f.z - m.z) < 12).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
      if (f) { at = { x: f.x, y: f.y + 0.55, z: f.z }; yaw = Math.atan2(f.x - m.x, f.z - m.z); b = 8; }
      else if (Math.hypot(c.x - m.x, c.z - m.z) > 3) { go(point(along(m) + 3)); if (D.run) b = 1; }
    } else if (D.kind === 'grab') {
      const holding = c.a === G.me || c.b === G.me;
      if (!holding) { if (Math.hypot(c.x - m.x, c.z - m.z) > 1.3) go(c); else b = tap++ % 8 < 2 ? 16 : 0; }
    } else if (D.kind === 'carry' || D.kind === 'apart') {
      if (along(c) < 2.5) go({ x: 0, z: 0 }); else go(point(along(c) - 3));
      const mate = G.snap.p.find((p) => p.id !== G.me && (p.id === c.a || p.id === c.b));
      if (mate) { const d = Math.hypot(mate.x - m.x, mate.z - m.z) || 1, k = (d - 2) * 0.7; mx += ((mate.x - m.x) / d) * k; mz += ((mate.z - m.z) / d) * k; }
      if (D.kind === 'apart') { mx = -mx; mz = -mz; }
    }
    if ((mx || mz) && Math.hypot(m.x - lx, m.z - lz) < 0.02) { if (++stuck > 20) { const a = Math.atan2(mx, mz) + 1.6 * side; mx = Math.sin(a); mz = Math.cos(a); if (stuck > 45) { stuck = 0; side = -side; } } } else if (stuck <= 20) stuck = 0;
    lx = m.x; lz = m.z;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    G.bot = { b, mx, mz, at, yaw, pitch: -0.12 };
  }, 33);
}

async function open(url) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } }), g = await ctx.newPage();
  g.net = { out: 0, in: 0 };
  g.on('pageerror', (e) => errs.push(e.message)); g.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && errs.push(m.text()));
  g.on('websocket', (w) => { if (!w.url().includes('/ws/')) return; w.on('framesent', () => g.net.out++); w.on('framereceived', (f) => { g.net.in += Buffer.byteLength(f.payload); }); });
  await g.goto(`${url}/homebound/`);
  await g.waitForFunction(() => window.__game?.map, null, { timeout: 60000 });
  return g;
}
const playing = async (g) => { await g.waitForFunction(() => window.__game?.playing, null, { timeout: 60000 }); await g.evaluate(autopilot); };
const set = (g, d) => g.evaluate((d) => { window.__do = d; }, d);
const core = (g) => g.evaluate(() => ({ a: __game.snap.c.a, b: __game.snap.c.b, x: __game.snap.c.x, z: __game.snap.c.z, docked: __game.snap.c.docked, strain: __game.snap.c.strain }));
const until = (g, fn, ms = 90000) => g.waitForFunction(fn, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
const errors = (g) => g.evaluate(() => Object.fromEntries(Object.entries(__game.errors).map(([k, e]) => [k, { n: e.n, meanCm: +((e.sum / e.n) * 100).toFixed(2), maxCm: +(e.max * 100).toFixed(1) }])));
const report = async (label, g) => console.log(' ', label, 'sai số dự đoán', JSON.stringify(await errors(g)), 'số lần sửa', await g.evaluate(() => __game.pred.corrections));
const rates = async (label, sec, g) => { const o = g.net.out, i = g.net.in; await sleep(sec * 1000); const out = (g.net.out - o) / sec, inn = (g.net.in - i) / sec; console.log(' ', label, `gửi ${out.toFixed(1)} tin/s, nhận ${(inn / 1024).toFixed(1)} KiB/s`); return out; };

const A = await open(`http://localhost:${port}`), B = await open(`http://localhost:${proxy.address().port}`);
await A.evaluate(() => __game.create()); await playing(A);
const code = await A.evaluate(() => __game.room.code);
await B.evaluate((c) => __game.join(c), code); await playing(B);
check('hai máy chung phòng', await until(A, () => __game.room.players.length === 2), code);

// đi ra: đi bộ (đo tin gửi), rồi chạy, bắn quái dọc đường
await set(A, { kind: 'out' }); await set(B, { kind: 'out' });
const [ra, rb] = await Promise.all([rates('A đi bộ', 3, A), rates('B đi bộ', 3, B)]);
check('tin gửi khi đi thường dưới 14 mỗi giây', ra < 14 && rb < 14, `${ra.toFixed(1)} / ${rb.toFixed(1)}`);
await set(A, { kind: 'out', run: true }); await set(B, { kind: 'out', run: true });
const hp0 = await A.evaluate(() => __game.foes.length);
await sleep(4000); await A.screenshot({ path: `${dir}/duo-ban.png` });
const near = () => { const c = __game.core, m = __game.pred.m; return Math.hypot(c.x - m.x, c.z - m.z) < 4; };
check('cả hai tới khoang rơi', (await until(A, near)) && (await until(B, near)));
check('bắn hạ quái', (await A.evaluate(() => __game.foes.filter((f) => f.st !== 5).length)) < hp0, `còn ${await A.evaluate(() => __game.foes.length)}/${hp0}`);

const both = async () => { await set(A, { kind: 'grab' }); if (!(await until(A, () => __game.snap.c.a === __game.me || __game.snap.c.b === __game.me, 30000))) return false; await set(B, { kind: 'grab' }); return until(B, () => !!(__game.snap.c.a && __game.snap.c.b), 30000); };
check('cả hai cùng khiêng', await both(), JSON.stringify(await core(A)));
await set(A, { kind: 'carry' }); await set(B, { kind: 'carry' });
await rates('A khiêng', 5, A);
await A.screenshot({ path: `${dir}/duo-khieng-A.png` }); await B.screenshot({ path: `${dir}/duo-khieng-B.png` });
check('vẫn đang khiêng đôi sau 5 giây', !!(await core(A)).b, JSON.stringify(await core(A)));

await set(B, { kind: 'apart' });
check('đi lệch thì tuột tay ở cả hai máy', (await until(A, () => !__game.snap.c.a && !__game.snap.c.b, 15000)) && (await until(B, () => !__game.snap.c.a, 5000)));
await set(A, { kind: 'idle' }); await set(B, { kind: 'idle' }); await sleep(2500);
check('khiêng tiếp', await both());
await set(A, { kind: 'carry' }); await set(B, { kind: 'carry' });
await sleep(4000);

await report('A', A); await report('B (trễ)', B);
const before = await B.evaluate(() => ({ me: __game.me, code: __game.room.code }));
await B.reload(); await playing(B);
const after = await B.evaluate(() => ({ me: __game.me, code: __game.room.code }));
check('F5 giữa chừng nối lại đúng người, đúng phòng', before.me === after.me && before.code === after.code, JSON.stringify(after));
check('B khiêng lại được sau F5', await both());
await set(A, { kind: 'carry' }); await set(B, { kind: 'carry' });
check('cắm lõi', await until(A, () => !!__game.snap.c.docked, 150000), JSON.stringify(await core(A)));
check('máy kia cũng thấy đã cắm', await until(B, () => !!__game.snap.c.docked, 5000));
await set(A, { kind: 'idle' }); await set(B, { kind: 'idle' }); await sleep(3500);
await A.screenshot({ path: `${dir}/duo-den-A.png` }); await B.screenshot({ path: `${dir}/duo-den-B.png` });
await report('A cuối', A); await report('B cuối (sau F5)', B);
check('không lỗi trình duyệt', !errs.length, errs.slice(0, 4).join(' | '));
await browser.close(); proxy.close(); process.exit(fail ? 1 : 0);
