// Hai máy Chrome thật cùng phòng (máy B qua proxy trễ), người thứ ba vào ngang: cả hành trình rút gọn, lưu, mở lại, F5, Esc.
// Server game chạy ngay trong script nên máy thử dịch được người và kho tới từng chặng; việc làm thì làm bằng phím và input thật.
//   PORT=5578 SERVER_PORT=5678 NO_HMR=1 pnpm exec vite --bypass-lock      (ở gốc repo, chỉ vite)
//   pnpm exec tsx tools/duo.mjs <thư mục ảnh> 5578 5678 [trễ mỗi chiều ms]
import net from 'node:net';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startHost } from '@hub/core/server/host.ts';
import { homebound } from '../server/def.ts';
import { DT } from '../shared/config.ts';
import { itemIndex, siteIndex } from '../shared/data.ts';
import { buildShip, POD } from '../shared/ship.ts';

const [dir = '/tmp/homebound-duo', port = '5578', serverPort = '5678', lag = '60'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const rooms = [];
await startHost({ port: +serverPort, root: fileURLToPath(new URL('../../../dist', import.meta.url)), games: [{ ...homebound, room: (...a) => { const r = homebound.room(...a); rooms.push(r); return r; } }] });

// trễ đều một chiều, giữ đúng thứ tự gói
const pipe = (a, b) => {
  const l = []; let on = false;
  const run = () => { const h = l[0]; if (!h) return void (on = false); on = true; setTimeout(() => { l.shift(); h.f(); run(); }, Math.max(0, h.at - Date.now())); };
  const put = (f) => { l.push({ f, at: Date.now() + +lag }); if (!on) run(); };
  a.on('data', (d) => put(() => b.writable && b.write(d))); a.on('end', () => put(() => b.end())); a.on('close', () => put(() => b.destroy())); a.on('error', () => {});
};
const proxy = net.createServer({ allowHalfOpen: true }, (c) => { const s = net.connect({ host: 'localhost', port: +port, allowHalfOpen: true }); c.setNoDelay(); s.setNoDelay(); pipe(c, s); pipe(s, c); }).listen(0);
await new Promise((r) => proxy.once('listening', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = [];
let fail = 0;
const check = (name, ok, v = '') => { console.log(ok ? '✓' : '✗', name, v); if (!ok) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const urlA = `http://localhost:${port}/homebound/`, urlB = `http://localhost:${proxy.address().port}/homebound/`;

async function open(name, url) {
  const g = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  g.name = name; g.net = { sent: 0, size: { w: [0, 0], s: [0, 0] } };
  g.on('pageerror', (e) => errs.push(`${name}: ${e.stack}`)); g.on('console', (m) => m.type() === 'error' && errs.push(`${name}: ${m.text()}`));
  g.on('websocket', (ws) => {
    if (!ws.url().includes('/ws/')) return;
    ws.on('framesent', () => g.net.sent++);
    ws.on('framereceived', ({ payload }) => { const k = g.net.size[String(payload).slice(6, 7)]; if (k && /^\{"t":"[ws]"/.test(payload)) { k[0]++; k[1] += Buffer.byteLength(payload); } });
  });
  await g.goto(url);
  await g.waitForFunction(() => window.__game, null, { timeout: 60000 });
  return g;
}
const until = (g, fn, arg, ms = 30000) => g.waitForFunction(fn, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
const playing = (g, place) => until(g, (p) => window.__game?.playing && (!p || __game.map?.place === p), place, 60000);
const shot = (g, n) => g.screenshot({ path: `${dir}/duo-${n}.png` });
const hold = async (g, ms, key = 'e') => { await g.keyboard.down(key); await sleep(ms); await g.keyboard.up(key); };
const tap = (g, key = 'e') => hold(g, 120, key);
const bot = (g, v) => g.evaluate((v) => { __game.bot = v; }, v);
/** đi thẳng về điểm (x, z) tới khi cách `stop` mét */
async function walk(pages, x, z, stop = 1.5, ms = 60000) {
  const t0 = Date.now();
  for (;;) {
    const left = await Promise.all(pages.map((g) => g.evaluate(([x, z, stop]) => {
      const m = __game.pos, d = Math.hypot(x - m.x, z - m.z), on = d > stop;
      __game.bot = { b: 0, mx: on ? (x - m.x) / d : 0, mz: on ? (z - m.z) / d : 0, yaw: Math.atan2(x - m.x, z - m.z), pitch: -0.15 };
      return on;
    }, [x, z, stop])));
    if (!left.some(Boolean) || Date.now() - t0 > ms) break;
    await sleep(50);
  }
  for (const g of pages) await bot(g, null);
}
const clearErrors = (g) => g.evaluate(() => { for (const k in __game.errors) delete __game.errors[k]; });
const totals = {};
/** gộp sai số dự đoán của máy trễ vào bảng chung */
async function collect(g, phase = '') {
  console.log(`  [${phase}]`, await g.evaluate(() => Object.entries(__game.errors).map(([k, e]) => `${k} ${((e.sum / e.n) * 100).toFixed(2)}/${(e.max * 100).toFixed(1)}`).join(' ')));
  for (const [k, e] of Object.entries(await g.evaluate(() => __game.errors))) { const t = (totals[k] ??= { n: 0, sum: 0, max: 0 }); t.n += e.n; t.sum += e.sum; t.max = Math.max(t.max, e.max); }
  await clearErrors(g);
}

// ── phòng và màn mở đầu ──
const A = await open('A', urlA);
await A.evaluate(() => __game.create()); await playing(A, 'ship');
const code = await A.evaluate(() => __game.room.code);
const B = await open('B', `${urlB}?room=${code}`);
await playing(B, 'ship');
const room = rooms[0], game = room.game, clock = room.clock;
const pl = (g) => g.evaluate(() => __game.me).then((id) => room.players.get(id));
const [pa, pb] = [await pl(A), await pl(B)];
check('hai máy chung phòng', room.players.size === 2, code);
const put = async (p, x, z, yaw = 0) => { game.teleport(p, x, z); p.m.yaw = yaw; await sleep(500); };
const face = (g, x, z) => g.evaluate(([x, z]) => { const m = __game.pos; __game.rig.yaw = Math.atan2(x - m.x, z - m.z); __game.pos.yaw = __game.rig.yaw; }, [x, z]);
/** đứng cách vật `d` mét, quay mặt vào */
const beside = async (g, p, at, d = 1.2) => { await put(p, at.x, at.z - d, 0); await face(g, at.x, at.z); };

const ship = () => game.prologue.state, sm = buildShip(game.seed);
ship().until = clock.now + 600;
const crates = () => ship().crates.filter((c) => !c.by);
const [ca, cb] = crates();
await beside(A, pa, ca, 0.9); await beside(B, pb, cb, 0.9);
await Promise.all([tap(A), tap(B)]); await sleep(600);
check('cả hai cùng ôm thùng', ca.by === pa.id && cb.by === pb.id);
await shot(B, 'om-thung');
await clearErrors(B);
await walk([A, B], 0, (await B.evaluate(() => __game.pos.z)) + 2, 0.5, 2000);
await collect(B, 'ôm thùng trong tàu');
for (const [p, x] of [[pa, -1], [pb, 1]]) await put(p, x, POD.z - 4);
await walk([A, B], 0, POD.z - 1, 1.2, 8000);
check('quăng được thùng vào khoang', ca.by === -1 && cb.by === -1, `${ca.by} ${cb.by}`);
ship().fires.length = 0; ship().fires.push({ i: 0, hp: 1 });
await beside(A, pa, sm.fires[0], 1.6); await hold(A, 2200);
check('dập được lửa', !ship().fires.some((f) => f.i === 0));
ship().leaks.length = 0; ship().leaks.push(1);
await beside(B, pb, sm.leaks[1], 1.1); await hold(B, 3200);
check('vá được lỗ thủng', !ship().leaks.includes(1));

await B.reload(); await playing(B, 'ship');
check('F5 trong tàu nối lại đúng người', (await B.evaluate(() => __game.me)) === pb.id && room.players.size === 2);

// ── phim, người thứ ba vào giữa phim ──
await A.keyboard.press('Enter'); await sleep(1500);
check('chủ phòng bỏ qua màn mở đầu thì có phim', !!game.cine && (await A.evaluate(() => __game.views.cine.active)) === 'crash');
const C = await open('C', `${urlA}?room=${code}`);
await sleep(1500); await shot(C, 'vao-giua-phim');
check('người vào giữa phim tới được Rêu', (await playing(C, 'reu')) && (await playing(A, 'reu')) && (await playing(B, 'reu')), `${room.players.size} người`);
await C.evaluate(() => __game.leave()); await sleep(500);

// ── dựng bàn ──
const s = () => game.camp.s;
for (const [id, n] of [['scrap', 20], ['berry', 2]]) s().stock[itemIndex(id)] = n;
game.camp.dirty = true;
const bench = game.world.map.sites.bench;
await beside(A, pa, bench, bench.rad + 0.8); await beside(B, pb, { x: bench.x + 0.6, z: bench.z }, bench.rad + 0.8);
await hold(A, 2500);
check('dựng được bàn chế tạo, cả hai máy thấy', !!s().sites[siteIndex('bench')].done && (await until(B, () => __game.camp.sites[0].done === 1)));

// Esc: bảng chế tạo và ba lô đóng bằng Esc mà không thành tạm dừng, Esc trong trận là tạm dừng
const paused = (g) => g.evaluate(() => !document.querySelector('.hb-modal').hidden);
const busy = (g) => g.evaluate(() => __game.ui.busy);
await beside(A, pa, bench, bench.rad + 0.8);
await tap(A); await sleep(400);
check('E ở bàn mở bảng chế tạo', (await busy(A)) && !(await paused(A)));
await shot(A, 'ban'); await A.keyboard.press('Escape'); await sleep(300);
check('Esc đóng bàn, không tạm dừng', !(await busy(A)) && !(await paused(A)));
await A.keyboard.press('b'); await sleep(600); await shot(A, 'balo');
check('B mở ba lô', await busy(A));
await A.keyboard.press('Escape'); await sleep(300);
check('Esc đóng ba lô, không tạm dừng', !(await busy(A)) && !(await paused(A)));
await A.keyboard.press('Escape'); await sleep(300);
check('Esc trong trận là tạm dừng', await paused(A));
await A.keyboard.press('Escape'); await sleep(300);
check('Esc lần nữa chơi tiếp', !(await paused(A)));

// ── khiêng lõi ──
const load = game.loads[0];
load.place(3, 26);
await beside(A, pa, load, 1.2); await put(pb, load.x, load.z + 1.2, Math.PI);
await face(B, load.x, load.z);
await tap(A); await sleep(400); await tap(B); await sleep(500);
check('cả hai cùng khiêng lõi', !!(load.a && load.b));
await sleep(500); await clearErrors(B);
// hai người giữ nguyên khoảng cách khi đi: mỗi người một đích lệch như lúc đứng
const carry = async (ms) => {
  const off = await Promise.all([A, B].map((g) => g.evaluate(() => [__game.pos.x - __game.snap.c[0].x, __game.pos.z - __game.snap.c[0].z])));
  await Promise.all([A, B].map((g, i) => walk([g], off[i][0], off[i][1], 0.2, ms)));
};
await carry(5000); await shot(B, 'khieng');
await collect(B, 'khiêng đôi');
await carry(14000);
await clearErrors(B);
check('cắm lõi, đèn sáng ở cả hai máy', !!load.docked && (await until(B, () => !!__game.snap.c[0].docked)), `strain ${load.strain.toFixed(2)}`);
await sleep(1200); await shot(A, 'co-dien');

// đi thường: đo tin gửi và sai số
await put(pa, -3, 8); await put(pb, 3, 8);
await clearErrors(B);
const o = [A.net.sent, B.net.sent];
await walk([A, B], 0, 34, 0.5, 6000);
const rate = [A.net.sent - o[0], B.net.sent - o[1]].map((n) => n / 6);
await collect(B, 'đi bộ');
check('đi thường gửi dưới 14 tin mỗi giây', rate.every((r) => r < 14), rate.map((r) => r.toFixed(1)).join(' / '));
for (const g of [A, B]) await g.evaluate(() => { __game.bot = { b: 1, mx: 0.6, mz: -0.8 }; });
await sleep(3000); await collect(B, 'chạy');
for (const g of [A, B]) await bot(g, null);

await B.reload(); await playing(B, 'reu');
check('F5 ở Rêu nối lại đúng người, còn điện', (await B.evaluate(() => __game.me)) === pb.id && (await B.evaluate(() => !!__game.snap.c[0].docked)));

// ── đêm: quái tới trại, người thứ ba vào giữa đợt ──
await put(pa, -2, 6); await put(pb, 2, 6);
s().day = 2; s().clock = 0.575; game.camp.plan.raided = false; game.camp.plan.storm = false; game.camp.dirty = true;
check('quái tới trại lúc chập tối', await until(A, () => __game.camp.raid > 0, null, 60000), `${s().raid} con`);
const C2 = await open('C', `${urlB}?room=${code}`);
check('người vào giữa đợt tấn công thấy đúng đợt', (await playing(C2, 'reu')) && (await until(C2, () => window.__game?.camp?.raid > 0 && __game.foes.length > 0)));
for (let k = 0; k < 120 && s().raid; k++) {
  await Promise.all([A, B].map((g) => g.evaluate(() => {
    const m = __game.pos, f = __game.foes.filter((f) => f.st !== 5).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    if (!f) return void (__game.bot = null);
    const d = Math.hypot(f.x - m.x, f.z - m.z), aim = { yaw: Math.atan2(f.x - m.x, f.z - m.z), pit: Math.atan2(f.y + 0.55 - m.y - 1.15, d) };
    __game.bot = { b: d < 25 ? 8 : 0, mx: d > 9 ? (f.x - m.x) / d : 0, mz: d > 9 ? (f.z - m.z) / d : 0, yaw: aim.yaw, pitch: -0.12, aim };
  })));
  for (const p of [pa, pb]) p.hp = 100;
  if (k === 25) await shot(A, 'dem-ban');
  await sleep(250);
}
for (const g of [A, B]) await bot(g, null);
check('đẩy lui được đợt tấn công', s().raid === 0, `còn ${s().raid}`);
await C2.evaluate(() => __game.leave()); await sleep(500);

// ── ngủ, lưu, đóng phòng, máy B mở lại từ bản lưu của nó ──
s().clock = 0.68; game.camp.dirty = true;
const bed = game.world.map.bed;
await beside(A, pa, bed, 1.2); await beside(B, pb, { x: bed.x + 0.5, z: bed.z }, 1.2);
await sleep(500); await tap(A); await sleep(500); await tap(B);
check('ngủ sang ngày 3, cả hai nhận bản lưu', await until(A, () => __game.saves[0]?.day === 3) && await until(B, () => __game.saves[0]?.day === 3));
await shot(B, 'ngay-moi');
const journey = await B.evaluate(() => __game.saves[0].id);
await A.evaluate(() => __game.leave()); await B.evaluate(() => __game.leave()); await sleep(800);
await B.reload(); await B.waitForFunction(() => window.__game?.saves.length, null, { timeout: 60000 }); await sleep(500);
await shot(B, 'menu-co-luu');
await B.evaluate(() => __game.create(__game.saves[0]));
await playing(B, 'reu');
const code2 = await B.evaluate(() => __game.room.code);
await A.evaluate((c) => __game.join(c), code2); await playing(A, 'reu');
const back = await A.evaluate(() => ({ day: __game.camp.day, bench: __game.camp.sites[0].done, core: __game.snap.c[0].docked }));
check('phòng mở lại từ bản lưu của máy kia giữ đúng trại', code2 !== code && back.day === 3 && back.bench === 1 && back.core === 1, JSON.stringify(back));
check('cùng mã hành trình', (await B.evaluate(() => __game.saves[0].id)) === journey);
await shot(A, 'choi-tiep');

console.log('sai số dự đoán ở máy trễ (cm, trung bình / tối đa):', Object.entries(totals).map(([k, e]) => `${k} ${((e.sum / e.n) * 100).toFixed(2)} / ${(e.max * 100).toFixed(1)} (${e.n})`).join('; '));
const size = (k) => { const [n, bytes] = [A, B].reduce((t, g) => [t[0] + g.net.size[k][0], t[1] + g.net.size[k][1]], [0, 0]); return `${k}: ${(bytes / n / 1024).toFixed(2)} KiB (${n} tin)`; };
console.log('cỡ tin trung bình:', size('w'), size('s'));
check('không lỗi trình duyệt', !errs.length, [...new Set(errs)].slice(0, 6).join(' | '));
await browser.close(); proxy.close(); process.exit(fail ? 1 : 0);
