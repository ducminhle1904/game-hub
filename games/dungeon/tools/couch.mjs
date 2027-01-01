// Chơi thử chế độ chung một màn hình bằng Chrome: một màn hình, bốn điện thoại. Cần server và Vite đang chạy (mặc định cổng 5211).
// Đi bộ giữa các phòng và đánh boss được thay bằng lệnh thẳng vào luật trong trang. Chạy: node games/dungeon/tools/couch.mjs [thư mục ảnh] [địa chỉ]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? '/tmp/couch-shots', BASE = process.argv[3] ?? 'http://localhost:5211';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], failed = [];
const ok = (name, pass, info = '') => { console.log(`${pass ? 'ĐẠT ' : 'HỎNG'} ${name}${info ? ` — ${info}` : ''}`); if (!pass) failed.push(name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 20000) => { for (const end = Date.now() + ms; ;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(100); } };

async function page(url, options) {
  const p = await (await browser.newContext(options)).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await p.goto(BASE + url);
  return p;
}
const s = await page('/dungeon/?chung', { viewport: { width: 1920, height: 1080 } });
const code = await until(() => s.evaluate(() => window.__game?.couch.host?.code));
ok('màn hình có mã phòng', !!code, code);

const phones = [];
for (const name of ['An', 'Bình', 'Chi', 'Dũng']) {
  const p = await page(`/pad?room=${code}`, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.locator('.field input:not(.code)').fill(name);
  await p.getByRole('button', { name: 'Vào chơi' }).tap();
  await p.locator('.pick').first().waitFor();
  p.cdp = await p.context().newCDPSession(p);
  phones.push(p);
}
const shot = async (name) => { await sleep(1200); await Promise.all([s.screenshot({ path: `${out}/${name}-man-hinh.png` }), phones[0].screenshot({ path: `${out}/${name}-dien-thoai.png` })]); };
const touch = async (p, sel, ms = 60) => {
  const b = await p.locator(sel).boundingBox(), at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await sleep(ms);
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
/** luật đang chạy trong trang màn hình */
const game = (f, arg) => s.evaluate(([src, a]) => new Function('g', 'a', 'G', `return (${src})(g, a, G)`)([...window.__game.couch.lane.rooms.values()][0].game, a, window.__game), [f.toString(), arg]);
const phase = () => s.evaluate(() => window.__game.couch.info?.phase);

await shot('1-sanh-chon');
for (const [i, cls] of ['Achilles', 'Medea', 'Asclepius', 'Atalanta'].entries()) await phones[i].locator('.pick', { hasText: cls }).tap();
await shot('2-sanh');
await touch(phones[0], '.slot-main');
ok('từ sảnh xuống tầng 1', await until(() => s.evaluate(() => window.__game.playing)));
ok('đủ 4 người', (await game((g) => g.players().length)) === 4);
await sleep(1500);
await shot('3-tang-1');

// đẩy cần: nhân vật đi ngay
const before = await game((g) => g.players()[0].m.x);
const zone = phones[0].locator('.walk .touch-base'), zb = await zone.boundingBox(), c = { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 };
await phones[0].cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [c] });
await phones[0].cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + 120, y: c.y }] });
await sleep(400);
await phones[0].cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
ok('kéo cần thì nhân vật đi', Math.abs((await game((g) => g.players()[0].m.x)) - before) > 0.5);

// độ trễ: từ lúc trang màn hình nhận gói bấm tới khi khung có kết quả vẽ xong
await s.evaluate(() => {
  const { couch } = window.__game, lat = (window.lat = []);
  let t0 = 0;
  for (const p of couch.host.pads.values()) { const feed = p.view.feed.bind(p.view); let n = -1; p.view.feed = (k) => { if (n >= 0 && k.presses[1] !== n) t0 = performance.now(); n = k.presses[1]; feed(k); }; }
  const on = couch.onMsg;
  couch.onMsg = (m) => { on(m); if (t0 && m.ev?.some((e) => e.k === 'dash')) { const from = t0; t0 = 0; queueMicrotask(() => lat.push(performance.now() - from)); } };
});
for (let i = 0; i < 12; i++) { await touch(phones[i % 4], '.slot-a', 30); await sleep(400); }
const lat = await s.evaluate(() => window.lat.sort((a, b) => a - b));
ok('bấm lướt ra kết quả', lat.length >= 8, `${lat.length} mẫu, giữa ${lat[lat.length >> 1]?.toFixed(1)} ms, lớn nhất ${lat.at(-1)?.toFixed(1)} ms`);

// vào phòng đánh đầu tiên, đủ 24 quái, giữ nút đánh
await game((g) => {
  const r = g.floor.rooms.find((x) => x.kind === 'fight'), x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
  g.players().forEach((p, i) => { p.m.x = x - 2 + i * 1.3; p.m.z = z + 2; p.invulnUntil = 1e9; });
});
ok('phòng đánh khoá lại và có quái', await until(() => game((g) => g.foes.size > 0)));
await game((g) => { const r = g.active; while (g.foes.size < 24) g.parts.spawn('minion', (r.x0 + r.x1) / 2 + (Math.random() - 0.5) * 8, (r.z0 + r.z1) / 2 + (Math.random() - 0.5) * 8, r.id); });
const hold = async (on) => {
  for (const p of phones) {
    const b = await p.locator('.slot-main').boundingBox();
    await p.cdp.send('Input.dispatchTouchEvent', on ? { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] } : { type: 'touchEnd', touchPoints: [] });
  }
};
await s.evaluate(() => {
  const { couch } = window.__game, tick = couch.tick.bind(couch), ms = (window.ms = []);
  couch.tick = (dt) => { const t = performance.now(); tick(dt); ms.push(performance.now() - t); };
});
await hold(true);
await sleep(3000);
const cost = await s.evaluate(() => { const a = window.ms.splice(0).sort((x, y) => x - y); return { n: a.length, avg: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)], fps: window.__game.fps }; });
ok('CouchNet dưới 2 ms mỗi khung (4 người, 24 quái)', cost.avg < 2, `trung bình ${cost.avg.toFixed(2)} ms, p95 ${cost.p95.toFixed(2)} ms, ${cost.n} khung, ${cost.fps.toFixed(0)} fps`);
await shot('4-danh');
ok('đánh trúng quái', (await game((g) => g.players().reduce((n, p) => n + p.stats.dmg, 0))) > 0);
// đánh cho sạch: quái còn 1 máu
ok('qua phòng', await until(async () => { await game((g) => { for (const f of g.foes.values()) f.hp = Math.min(f.hp, 1); const r = g.active; if (r) g.players().forEach((p, i) => { const f = [...g.foes.values()][0]; if (f && i === 0) { p.m.x = f.x - 1; p.m.z = f.z; } p.invulnUntil = 1e9; }); }); return game((g) => g.done.size > 0 && !g.active); }, 60000));
await hold(false);
await shot('5-qua-phong');

await phones[0].locator('.pause, .menu, .slot-menu').first().tap();
ok('tạm dừng từ điện thoại', await until(() => s.evaluate(() => window.__game.couch.paused)));
await shot('6-tam-dung');
await touch(phones[0], '.slot-main');
ok('chơi tiếp', await until(() => s.evaluate(() => !window.__game.couch.paused)));

// kéo nút Xe rồng Helios của Medea rồi về giữa: không ra chiêu; kéo rồi nhả: ra chiêu
const drag = async (back) => {
  const b = await phones[1].locator('.slot-d').boundingBox(), at = { x: b.x + b.width / 2, y: b.y + b.height / 2 }, to = { x: at.x - 60, y: at.y - 30 };
  const send = (type, ...touchPoints) => phones[1].cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', at); await send('touchMove', to); await sleep(250);
  if (back) { await send('touchMove', at); await sleep(150); }
  await send('touchEnd'); await sleep(250);
  return game((g) => g.players()[1].cd.r > g.now);
};
ok('kéo về giữa thì huỷ chiêu', !(await drag(true)));
ok('kéo rồi nhả thì ra chiêu', await drag(false));

// chơi một mình vẫn như cũ
const solo = await page('/dungeon/', { viewport: { width: 1280, height: 720 } });
await solo.getByRole('button', { name: 'Chơi một mình' }).click();
await solo.getByRole('button', { name: /Bắt đầu|Xuống hầm|Vào hầm/ }).click();
ok('chơi một mình vào được tầng 1, HUD hiện', await until(() => solo.evaluate(() => window.__game.playing)) && await until(() => solo.locator('.hud .skills').isVisible()));
await sleep(1500);
await solo.screenshot({ path: `${out}/11-choi-mot-minh.png` });
await solo.context().close();

await game((g) => g.nextFloor());
await phones[0].locator('.pick').first().waitFor();
await sleep(2500);
await shot('7-chon-phep');
for (const p of phones) await p.locator('.pick').first().tap();
ok('chọn phép xong thì sang tầng 2', await until(() => game((g) => g.phase === 'floor' && g.n === 2)) && await until(() => s.evaluate(() => window.__game.playing)));
await sleep(1500);
await shot('8-tang-2');
await game((g) => g.finish(true));
await sleep(3000);
await shot('9-ket-thuc');
await touch(phones[0], '.slot-main');
ok('chơi lại về sảnh', await until(async () => (await phase()) === 'lobby'));
await shot('10-ve-sanh');

// ── các tình huống riêng, mỗi cái một màn hình mới ──
for (const p of [s, ...phones]) await p.context().close();
const SHOTS = `${out}/so-sanh`;
mkdirSync(SHOTS, { recursive: true });
/** một màn hình và n tay cầm, đã xuống tầng 1 */
async function party(n, query = '', video) {
  const scr = await page(`/dungeon/?chung${query}`, video ? { viewport: { width: 1280, height: 720 }, recordVideo: { dir: `${out}/phim`, size: { width: 1280, height: 720 } } } : { viewport: { width: 1920, height: 1080 } });
  const code = await until(() => scr.evaluate(() => window.__game?.couch.host?.code));
  await scr.evaluate(() => window.__game.gfx.setQuality('high'));
  const pads = [];
  for (const name of ['An', 'Bình', 'Chi', 'Dũng'].slice(0, n)) {
    const p = await page(`/pad?room=${code}`, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await p.locator('.field input:not(.code)').fill(name);
    await p.getByRole('button', { name: 'Vào chơi' }).tap();
    await p.locator('.pick').first().waitFor();
    p.cdp = await p.context().newCDPSession(p);
    pads.push(p);
  }
  for (const [i, cls] of ['Achilles', 'Medea', 'Asclepius', 'Atalanta'].slice(0, n).entries()) await pads[i].locator('.pick', { hasText: cls }).tap();
  const run = (f, arg) => scr.evaluate(([src, a]) => new Function('g', 'a', 'G', `return (${src})(g, a, G)`)([...window.__game.couch.lane.rooms.values()][0].game, a, window.__game), [f.toString(), arg]);
  await sleep(500);
  await touch(pads[0], '.slot-main');
  await until(() => scr.evaluate(() => window.__game.playing));
  await sleep(1500);
  const snap = async (name, phone = 0, wait = 900) => { await sleep(wait); await Promise.all([scr.screenshot({ path: `${out}/${name}-man-hinh.png` }), pads[phone].screenshot({ path: `${out}/${name}-dien-thoai.png` })]); };
  const close = async () => { for (const p of [scr, ...pads]) await p.context().close(); };
  return { scr, pads, run, snap, close };
}
/** vào phòng đánh đầu tiên với `n` quái, người bất tử */
const fight = (g, n) => {
  const r = g.floor.rooms.find((x) => x.kind === 'fight'), x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
  g.players().forEach((p, i) => { p.m.x = x - 2 + i * 1.4; p.m.z = z + 1; p.invulnUntil = 1e9; });
  setTimeout(() => { for (let i = g.foes.size; i < n; i++) g.parts.spawn('minion', x + Math.sin(i * 2.4) * (1.5 + (i % 4)), z + Math.cos(i * 2.4) * (1.5 + (i % 4)), r.id); }, 200);
};
/** đóng băng luật rồi đo draw call và chụp, bật và tắt lớp nhận diện */
async function compare(t, name) {
  await t.scr.evaluate(() => { window.__game.couch.paused = true; document.querySelector('.cpause').style.visibility = 'hidden'; });
  const calls = () => t.scr.evaluate(async () => { const r = window.__game.gfx.renderer; r.info.autoReset = false; await new Promise(requestAnimationFrame); r.info.reset(); await new Promise(requestAnimationFrame); const n = r.info.render.calls; r.info.autoReset = true; return n; });
  await sleep(900);
  const after = await calls();
  await t.scr.screenshot({ path: `${SHOTS}/${name}-sau.png` });
  await t.scr.evaluate(() => { const g = window.__game; window.keep = g.actors.seats; g.actors.seats = null; });
  await sleep(500);
  const before = await calls();
  await t.scr.screenshot({ path: `${SHOTS}/${name}-truoc.png` });
  await t.scr.evaluate(() => { const g = window.__game; g.actors.seats = window.keep; g.couch.paused = false; document.querySelector('.cpause').style.visibility = ''; });
  console.log(`SỐ   ${name}: draw call khi tắt lớp nhận diện ${before}, khi bật ${after}`);
  return after - before;
}

{
  const t = await party(4);
  await t.run(fight, 18);
  await sleep(2500);
  const more = await compare(t, '4-nguoi-18-quai');
  ok('lớp nhận diện thêm không quá 8 draw call', more <= 8, `${more}`);
  const fps = await t.scr.evaluate(async () => { let n = 0; const t0 = performance.now(); await new Promise((done) => { const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); return (n * 1000) / (performance.now() - t0); });
  console.log(`SỐ   FPS 1920x1080 mức high, 4 người 18 quái: ${fps.toFixed(0)}`);
  await t.run((g) => { const p = g.players()[0]; p.mind.hold = 'coffin'; });
  await t.snap('12-quan-tai', 0);
  await t.run((g) => { const p = g.players()[0]; p.mind.hold = ''; });
  await t.run((g) => { for (const f of g.foes.values()) f.hp = 0.1; const [a, b] = g.players(); a.invulnUntil = 0; g.hurtPlayer(a, 9999, { pure: true }); b.m.x = a.m.x + 1; b.m.z = a.m.z; });
  await sleep(600);
  const act = t.pads[1].locator('.slot-act');
  if (await until(() => act.count(), 5000)) {
    const b = await act.boundingBox();
    await t.pads[1].cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  }
  await t.snap('13-guc-dang-cuu', 0, 500);
  await t.pads[1].cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.run((g) => { const a = g.players()[0]; if (a.life === 'up') { a.invulnUntil = 0; g.hurtPlayer(a, 9999, { pure: true }); } const b = g.players()[1]; b.m.x = a.m.x + 6; a.downUntil = g.now; });
  await t.snap('14-hon-ma', 0, 1500);
  await t.run((g) => { const r = g.active ?? g.floor.rooms.find((x) => x.kind === 'fight'); g.players().forEach((p, i) => { p.m.x = i < 2 ? r.x0 + 1.5 : r.x1 - 1.5; p.m.z = (r.z0 + r.z1) / 2 + (i % 2) * 4; }); });
  await t.snap('15-dan-het-co', 1, 2500);
  await compare(t, '4-nguoi-dan-xa');
  // hành lang chông: đi tới tầng có nó rồi đứng vào bàn thờ
  for (let k = 0; k < 2 && !(await t.run((g) => g.floor.rooms.some((r) => r.puzzle?.kind === 'seer'))); k++) {
    await t.run((g) => g.nextFloor());
    await t.pads[0].locator('.pick').first().waitFor();
    for (const p of t.pads) await p.locator('.pick').first().tap();
    await until(() => t.run((g) => g.phase === 'floor'));
    await sleep(2500);
  }
  // người đầu bước vào thì phòng khoá và gom cả nhóm, nên phải đặt chỗ lần thứ hai
  // ba người kia đứng về phía còn chỗ: xếp vào tường thì bị đẩy lại sát bàn thờ và cũng thấy bản đồ
  const atAltar = () => t.run((g) => { const r = g.floor.rooms.find((x) => x.puzzle?.kind === 'seer'), z = r.puzzle, altar = g.obj(z.altar), side = altar.x < (r.x0 + r.x1) / 2 ? 1 : -1; g.players().forEach((p, i) => { p.invulnUntil = 1e9; p.life = 'up'; p.hp = p.mhp; p.m.x = altar.x; p.m.z = altar.z; if (i) p.m.x = altar.x + side * (4 + i); }); });
  await atAltar(); await until(() => t.run((g) => g.active?.puzzle?.kind === 'seer')); await sleep(500); await atAltar(); await sleep(500);
  ok('đứng ở bàn thờ: điện thoại có bản đồ, TV không tô ô', await until(async () => { await atAltar(); await sleep(400); return (await t.pads[0].locator('.board i.on').count()) > 0 && (await t.pads[1].locator('.board').count()) === 0; }, 15000));
  ok('TV ghi ai đang thấy đường', await until(() => t.scr.getByText('An đang thấy đường, nghe An chỉ').isVisible(), 5000));
  await t.snap('16-ban-tho', 0, 1500);
  await compare(t, 'hanh-lang');
  await t.close();
}
for (const n of [1, 3]) {
  const t = await party(n);
  await t.run(fight, 6 * n);
  await t.snap(`17-${n}-nguoi`, 0, 2500);
  if (n === 3) await compare(t, '3-nguoi');
  await t.close();
}
{
  const t = await party(2);
  await t.run(fight, 8);
  await sleep(2000);
  await compare(t, '2-nguoi');
  await t.close();
}
{
  const t = await party(4, '&thu=whisper');
  await t.run((g) => g.nextFloor());
  await t.pads[0].locator('.pick').first().waitFor();
  await sleep(2000);
  const at = await until(async () => { const n = await Promise.all(t.pads.map((p) => p.locator('.pick').count())); return n.indexOf(4) + 1; }, 5000);
  ok('lời thì thầm: đúng một điện thoại có thẻ thứ tư', !!at);
  await t.snap('18-thi-tham', Math.max(0, at - 1));
  await t.close();
}
{
  // trùm ra mắt: hình phải phản ứng ngay. Trang xem trước không bắt được lỗi này vì ở đó trùm đã đứng sẵn trong cảnh
  const t = await party(1);
  await t.run((g) => g.enterFloor(3));
  await until(() => t.scr.evaluate(() => window.__game.playing && window.__game.floor?.n === 3));
  await t.scr.evaluate(() => { const { flare } = [...document.querySelectorAll('canvas')].find((c) => c.pipe).pipe, was = flare.burst.bind(flare); window.lit = 0; flare.burst = (b) => { window.lit = Math.max(window.lit, b.power); was(b); }; });
  await t.run((g) => { const r = g.floor.rooms.find((x) => x.kind === 'boss'), p = g.players()[0]; p.invulnUntil = 1e9; p.m.x = (r.x0 + r.x1) / 2; p.m.z = r.z1 - 4; });
  ok('trùm ra mắt thì có ánh chớp', await until(() => t.scr.evaluate(() => window.lit > 0), 6000));
  await t.close();
}
// hai đoạn phim ngắn để soi camera: chạy qua cửa và đánh
for (const [name, what] of [['chay-qua-cua', 'run'], ['danh', 'fight']]) {
  const t = await party(4, '', true);
  if (what === 'run') {
    await t.run((g) => {
      const r = g.floor.rooms.find((x) => x.kind === 'fight'), from = g.players().map((p) => ({ x: p.m.x, z: p.m.z }));
      let k = 0;
      const id = setInterval(() => { k += 1 / 60; g.players().forEach((p, i) => { p.invulnUntil = 1e9; const to = { x: (r.x0 + r.x1) / 2 - 2 + i * 1.4, z: (r.z0 + r.z1) / 2 }, u = Math.min(1, Math.max(0, k / 6 - i * 0.04)); p.m.x = from[i].x + (to.x - from[i].x) * u; p.m.z = from[i].z + (to.z - from[i].z) * u; }); if (k > 7) clearInterval(id); }, 1000 / 60);
    });
  } else {
    await t.run(fight, 18);
    for (const p of t.pads) { const b = await p.locator('.slot-main').boundingBox(); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); }
  }
  await sleep(10_000);
  const video = t.scr.video();
  await t.close();
  await video.saveAs(`${out}/phim/${name}.webm`);
  await video.delete();
}

ok('không có lỗi trang', !errors.length, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(failed.length ? `HỎNG ${failed.length} mục` : 'ĐẠT hết');
process.exit(failed.length ? 1 : 0);
