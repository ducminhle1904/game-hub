// Hai người thật (2 trình duyệt) cùng phòng, người thứ hai qua proxy trễ. node tools/duo.mjs <thư mục ảnh> [map] [trễ mỗi chiều ms] [cổng]
import net from 'node:net';
import tls from 'node:tls';
import { chromium } from 'playwright-core';
const [dir, map = 'village', lag = 60, port = 5192] = process.argv.slice(2);
// Địa chỉ gốc: mặc định máy này, đặt BASE=https://... để thử bản trên mạng (proxy vẫn làm trễ được, chỉ đổi Host)
const base = new URL(process.env.BASE ?? `http://localhost:${port}`), secure = base.protocol === 'https:';
const upstream = () => { const o = { host: base.hostname, port: +(base.port || (secure ? 443 : 80)) }; return secure ? tls.connect({ ...o, servername: o.host, allowHalfOpen: true }) : net.connect({ ...o, allowHalfOpen: true }); };
const rehost = (d) => (/^(GET|POST|PUT|DELETE|HEAD) /.test(d.subarray(0, 7).toString('latin1')) ? Buffer.from(d.toString('latin1').replace(/^Host: .*$/m, `Host: ${base.host}\r`).replace(/^Origin: .*$/m, `Origin: ${base.origin}\r`).replace(/\r\r/g, '\r'), 'latin1') : d);
// Trễ đều một chiều, giữ đúng thứ tự gói
const pipe = (a, b) => {
  const l = []; let on = false; const run = () => { const h = l[0]; if (!h) { on = false; return; } on = true; setTimeout(() => { l.shift(); h.f(); run(); }, Math.max(0, h.at - Date.now())); };
  const put = (f) => { l.push({ f, at: Date.now() + +lag + Math.random() * 15 }); if (!on) run(); };
  a.on('data', (d) => put(() => b.writable && b.write(rehost(d)))); a.on('end', () => put(() => b.end())); a.on('close', () => put(() => b.destroy())); a.on('error', () => {});
};
let frozen = false; // mất mạng ngầm của máy trễ
const proxy = net.createServer({ allowHalfOpen: true }, (c) => { const s = upstream(); c.setNoDelay(); s.setNoDelay(); c.once('data', (d) => { if (frozen && String(d).startsWith('GET /ws/')) { c.destroy(); s.destroy(); } else if (String(d).startsWith('GET /ws/')) socks.add(c); }); pipe(c, s); pipe(s, c); }).listen(0), socks = new Set();
await new Promise((r) => proxy.once('listening', r));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = [], open = async (p) => { const c = await b.newContext({ viewport: { width: 960, height: 600 } }), g = await c.newPage(); g.on('pageerror', (e) => errs.push(e.message)); g.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && errs.push(m.text())); g.sockets = 0; g.on('websocket', (w) => w.url().includes('/ws/') && g.sockets++); await g.goto(`${p}/prop-hunt/`); await g.waitForFunction(() => window.__game?.stage, null, { timeout: 40000 }); return g; };
const [A, B] = await Promise.all([open(base.origin), open(`http://localhost:${proxy.address().port}`)]);
let fail = 0; const check = (n, ok, v) => { console.log(ok ? '✓' : '✗', n, v); if (!ok) fail++; };
check('menu không mở socket', !A.sockets && !B.sockets, `${A.sockets} ${B.sockets}`);
await A.evaluate(() => __game.create()); await A.waitForFunction(() => __game.room); const code = await A.evaluate(() => __game.room.code);
await B.evaluate((c) => __game.join(c), code); await B.waitForFunction(() => __game.room?.players.length === 2);
await A.evaluate((m) => __game.net.send({ t: 'settings', settings: { map: m, hideTime: 10, huntTime: 60, rounds: 2, fill: 0, hunters: 1 } }), map);
await B.evaluate(() => __game.net.send({ t: 'ready', on: true })); await A.evaluate(() => __game.net.send({ t: 'ready', on: true })); await A.waitForFunction(() => __game.room.players.every((p) => p.ready)); await A.evaluate(() => __game.net.send({ t: 'start' }));
await Promise.all([A, B].map((g) => g.waitForFunction(() => __game.playing && __game.self, null, { timeout: 12000 }))).catch(async () => { console.log('không vào trận', JSON.stringify(await Promise.all([A, B].map((g) => g.evaluate(() => ({ phase: __game.room?.phase, playing: __game.playing, self: !!__game.self, vis: document.visibilityState, toast: document.getElementById('ui').innerText.slice(0, 160) }))))), errs); process.exit(1); });
const role = (g) => g.evaluate(() => __game.room.players.find((p) => p.id === __game.me).team);
const [ra] = [await role(A)], hunter = ra === 'hunter' ? A : B, prop = hunter === A ? B : A, pid = await prop.evaluate(() => __game.me); console.log('phòng', code, '| thợ săn là', hunter === A ? 'máy không trễ' : 'máy trễ');
// Đồ vật chạy vòng, máy kia đo độ mượt
const smooth = hunter.evaluate((id) => new Promise((r) => { const l = []; let p = null, t0 = performance.now(), last = t0; const f = () => { const t = performance.now(), s = __game.remotes.at(id, __game.net.view); if (p && s) l.push({ v: Math.hypot(s.x - p.x, s.z - p.z) / ((t - last) / 1000) }); p = s && { x: s.x, z: s.z }; last = t; t - t0 < 4000 ? requestAnimationFrame(f) : r({ n: l.length, max: Math.max(...l.map((q) => q.v)), stall: l.filter((q) => q.v < 0.05).length }); }; f(); }), pid);
for (const k of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) { await prop.keyboard.down(k); await prop.waitForTimeout(850); await prop.keyboard.up(k); }
const sm = await smooth; check('nhìn người kia chạy không giật (vận tốc khung lớn nhất < 16 m/s)', sm.max < 16, JSON.stringify(sm));
await prop.waitForTimeout(700);
const pos = (g) => g.evaluate((id) => { const s = id === __game.me ? __game.pred.m : __game.remotes.at(id, __game.net.view); return { x: s.x, z: s.z }; }, pid);
const [p1, p2] = await Promise.all([pos(A), pos(B)]); check('hai máy thấy cùng vị trí (< 5cm)', Math.hypot(p1.x - p2.x, p1.z - p2.z) < 0.05, Math.hypot(p1.x - p2.x, p1.z - p2.z).toFixed(3));
for (const [n, g] of [['A', A], ['B', B]]) { const q = await g.evaluate(() => ({ corr: __game.pred.corrections, err: __game.pred.lastError, ping: Math.round(__game.net.ping) })); check(`dự đoán máy ${n}: gần như không phải sửa`, q.corr < 15, JSON.stringify(q)); }
// Biến hình → máy kia thấy
await prop.evaluate(() => { const g = __game, m = g.pred.m; let b = -1, bd = 1e9; g.stage.map.placed.forEach((o, i) => { const d = Math.hypot(o.x - m.x, o.z - m.z); if (o.prop && Math.abs(o.y - m.y) < 1 && d < bd) { bd = d; b = i; } }); g.act({ k: 'morph', i: b }); });
await prop.waitForTimeout(500); const ds = await Promise.all([A, B].map((g) => g.evaluate((id) => __game.remotes.latest.get(id)?.d, pid))); check('giả dạng giống nhau trên hai máy', !!ds[0] && ds[0] === ds[1], ds.join(' / '));
await hunter.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 15000 });
// F5 giữa trận: vào lại đúng phòng, đúng người
const before = await B.evaluate(() => __game.me); await B.reload(); await B.waitForFunction(() => window.__game?.playing && __game.self, null, { timeout: 40000 }).catch(() => {}); check('F5 giữa trận vào lại đúng chỗ', await B.evaluate(([c, id]) => __game.room?.code === c && __game.me === id && __game.playing, [code, before]), '');
// Mất mạng ngầm hơn thời hạn: gói tin kẹt, không có sự kiện close
frozen = true; for (const c of socks) c.destroy(); socks.clear(); await B.waitForTimeout(3000); check('đang rớt thì báo đang nối lại', await B.evaluate(() => !document.querySelector('.offline').hidden), ''); frozen = false;
await B.waitForFunction(() => document.querySelector('.offline').hidden && __game.playing, null, { timeout: 20000 }).catch(() => {}); await B.waitForTimeout(1500); await B.waitForFunction(() => __game.playing && __game.remotes.latest.size >= 2, null, { timeout: 20000 }).catch(() => {});
check('cắt mạng giữa trận tự vào lại', await B.evaluate((c) => __game.room?.code === c && __game.playing, code), '');
// Hai người tiến lại gần rồi bắn khi đồ vật ĐANG chạy
const steer = (g, id) => g.evaluate((id) => { const G = __game, me = G.pred.m, o = [...G.remotes.latest.values()].find((s) => s.id === id), dx = o.x - me.x, dz = o.z - me.z, y = G.rig.yaw, r = dx * Math.cos(y) - dz * Math.sin(y), f = -dx * Math.sin(y) - dz * Math.cos(y), d = G.ctl.down; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) d.delete(k); if (Math.abs(r) > 0.6) d.add(r > 0 ? 'KeyD' : 'KeyA'); if (Math.abs(f) > 0.6) d.add(f > 0 ? 'KeyW' : 'KeyS'); if (Math.random() < 0.25) d.add('Space'); return Math.hypot(dx, dz); }, id);
const hid = await hunter.evaluate(() => __game.me); await hunter.evaluate(() => { __game.log = []; const o = __game.net.onMsg; __game.net.onMsg = (m) => { if (m.t === 'ev') for (const e of m.l) if (e.e === 'shot' && e.id === __game.me) __game.log.push(e.hits.map((h) => h.k).join() + ' tới (' + [h0(e.hits[0].x), h0(e.hits[0].y), h0(e.hits[0].z)] + ')'); o(m); }; const h0 = (v) => v.toFixed(1); __game.aimed = []; }); let lastShot = 0, shots = 0, hits = 0, hp0 = await prop.evaluate(() => __game.remotes.latest.get(__game.me).hp), t0 = Date.now(), dead = false;
while (Date.now() - t0 < 32000 && !dead) {
  const [d] = await Promise.all([steer(hunter, pid), steer(prop, hid)]);
  if (d < 9 && Date.now() - lastShot > 1250) { lastShot = Date.now(); shots++; await hunter.evaluate((id) => { const G = __game, s = G.remotes.at(id, G.net.view); G.aimed.push([s.x, s.y + 0.3, s.z].map((v) => v.toFixed(1)).join()); G.act({ k: 'weapon', w: 2 }); G.act({ k: 'fire', w: 2, aim: { x: s.x, y: s.y + 0.3, z: s.z }, at: G.net.view - G.remotes.delay }); }, pid); if (shots === 1) await hunter.screenshot({ path: `${dir}/duo-hunter.png` }); }
  await new Promise((r) => setTimeout(r, 90)); const s = await prop.evaluate(() => { const q = __game.remotes.latest.get(__game.me); return { hp: q?.hp ?? 0, ph: __game.room.phase }; }); if (s.hp < hp0) { hits++; hp0 = s.hp; } dead = s.ph !== 'hunt';
}
check('bắn trúng mục tiêu đang chạy và hạ được', dead && hits > 0, `${shots} phát, ${hits} lần trúng, hết vòng: ${dead}`);
console.log('  phát bắn', JSON.stringify(await hunter.evaluate(() => __game.log.map((l, i) => `ngắm (${__game.aimed[i]}) → ${l}`)), null, 1));
await A.waitForTimeout(500); const w = await Promise.all([A, B].map((g) => g.evaluate(() => __game.room.last?.winner))); check('hai máy cùng kết quả', w[0] && w[0] === w[1], w.join(' / '));
// Rớt mạng rồi vào lại
await B.evaluate(() => __game.net.ws.close()); await B.waitForTimeout(2600); check('rớt mạng tự vào lại phòng', await B.evaluate((c) => __game.room?.code === c, code), '');
check('không lỗi trình duyệt', !errs.length, errs.slice(0, 4).join(' | '));
await b.close(); proxy.close(); process.exit(fail ? 1 : 0);
