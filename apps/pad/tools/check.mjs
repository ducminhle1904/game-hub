// Tự kiểm tay cầm bằng Chrome. Cần server và Vite đang chạy (mặc định cổng 5211). Chạy: node apps/pad/tools/check.mjs <thư mục ảnh> [địa chỉ]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const out = process.argv[2], BASE = process.argv[3] ?? 'http://localhost:5211';
if (!out) { console.error('Thiếu thư mục ảnh: node apps/pad/tools/check.mjs <thư mục> [địa chỉ]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [], failed = [];
const ok = (name, pass, info = '') => { console.log(`${pass ? 'ĐẠT ' : 'HỎNG'} ${name}${info ? ` — ${info}` : ''}`); if (!pass) failed.push(name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 8000) => { for (const end = Date.now() + ms; ;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(50); } };

async function page(url, options, init) {
  const context = await browser.newContext(options);
  if (init) await context.addInitScript(init);
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE + url);
  return p;
}
async function screen(size = { width: 1280, height: 720 }) {
  const s = await page('/pad/dev-screen.html', { viewport: size });
  await until(() => s.evaluate(() => window.host?.code));
  return { s, code: await s.evaluate(() => window.host.code) };
}
const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
async function enter(p, name) {
  await p.locator('.field input:not(.code)').fill(name);
  await p.getByRole('button', { name: 'Vào chơi' }).tap();
  await p.locator('.deck').waitFor();
  p.cdp ??= await p.context().newCDPSession(p);
}
async function phone(code, name, size, init) {
  const p = await page(`/pad?room=${code}`, { ...PHONE, ...(size && { viewport: size }) }, init);
  await enter(p, name);
  return p;
}
const route = (p, want) => until(async () => (await p.locator('.route').textContent()) === want);
const center = async (p, sel) => { const b = await p.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const touch = (p, type, ...points) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
async function mash(p, n, sel = '.slot-main') {
  const at = await center(p, sel);
  for (let i = 0; i < n; i++) { await touch(p, 'touchStart', at); await touch(p, 'touchEnd'); }
}
async function hold(p) {
  const at = await center(p, '.walk .touch-base');
  await touch(p, 'touchStart', at);
  await touch(p, 'touchMove', { x: at.x + 200, y: at.y });
}
/** Chrome giả lập mất mạng không chặn WebRTC: chặn thêm kênh dữ liệu cho giống mất sóng */
const CUTTABLE = () => { const send = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { if (!window.cut) send.call(this, d); }; };
const mode = (s, label) => s.getByRole('button', { name: label, exact: true }).click();
/** nút và thẻ đang hiện: đủ to, trong màn hình, không chồng nhau */
const layout = (p) => p.evaluate(() => {
  const list = [...document.querySelectorAll('.key, .pick')].filter((e) => e.offsetParent !== null || e.getClientRects().length).map((e) => ({ r: e.getBoundingClientRect(), round: getComputedStyle(e).borderRadius === '50%' }));
  const zone = document.querySelector('.zone'), edge = zone && !zone.hidden ? zone.getBoundingClientRect().right : 0;
  const small = list.filter(({ r }) => Math.min(r.width, r.height) < 55.5).length;
  const outside = list.filter(({ r }) => r.left < edge || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).length;
  const hit = (a, b) => (a.round && b.round
    ? Math.hypot(a.r.x + a.r.width / 2 - b.r.x - b.r.width / 2, a.r.y + a.r.height / 2 - b.r.y - b.r.height / 2) < (a.r.width + b.r.width) / 2
    : a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom);
  const overlap = list.filter((a, i) => list.slice(i + 1).some((b) => hit(a, b))).length;
  return { n: list.length, small, outside, overlap };
});
/** trạng thái một tay cầm trên trang đo, tìm theo tên */
const read = (s, name) => s.evaluate((name) => {
  const p = [...window.host.pads.values()].find((q) => q.name === name);
  if (!p) return null;
  const t = window.tally.get(p.id);
  return { ...p.stats(), got: t.got, want: t.told === null ? null : t.told - t.base, x: p.view.x, y: p.view.y, held: [...Array(12).keys()].some((i) => p.view.held(i)), main: p.view.held(0), pick: t.pick, route: p.route };
}, name);
const dotX = (s, name) => s.locator('section').filter({ hasText: name }).locator('.dot').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41);
// số "đã bấm" do điện thoại báo mỗi 250 ms nên chờ cả hai khớp
const counted = (s, name, n) => until(async () => { const r = await read(s, name); return r?.got === n && r.want === n; });

async function direct() {
  const { s, code } = await screen();
  const [a, b] = await Promise.all([phone(code, 'An'), phone(code, 'Bình')]);
  ok('nối thẳng được', (await route(a, 'Nối thẳng')) && (await route(b, 'Nối thẳng')));
  const rooms = await (await fetch(`${BASE}/api/rooms`)).json();
  ok('phòng pad không có ở /api/rooms', Array.isArray(rooms.rooms) && !rooms.rooms.some((r) => r.game === 'pad' || r.code === code));
  await Promise.all([mash(a, 200), mash(b, 200, '.slot-a')]);
  for (const name of ['An', 'Bình']) {
    await counted(s, name, 200);
    const r = await read(s, name);
    ok(`200 cú bấm của ${name}`, r.got === 200 && r.want === 200, `nhận ${r.got}/${r.want}, gói mất ${r.lost}, khứ hồi/2 p50 ${r.rtt?.p50 / 2} p95 ${r.rtt?.p95 / 2} max ${r.rtt?.max / 2} ms (${r.rtt?.n} mẫu)`);
  }
  await hold(a);
  ok('kéo cần thì chấm chạy', await until(async () => (await read(s, 'An')).x > 0.9 && (await dotX(s, 'An')) > 30));
  await s.screenshot({ path: `${out}/dev-screen.png` });
  await touch(a, 'touchEnd');
  ok('nhả cần thì về 0', await until(async () => (await read(s, 'An')).x === 0 && (await dotX(s, 'An')) === 0));

  await a.reload(); await enter(a, 'An');
  await route(a, 'Nối thẳng'); await sleep(600);
  let r = await read(s, 'An');
  ok('F5 điện thoại: nối lại, không cú bấm ma', r.route === 'direct' && r.got === 0 && r.want === 0, `${r.route}, ${r.got}/${r.want}`);
  await mash(a, 5);
  ok('F5 điện thoại: bấm lại nhận đủ', await counted(s, 'An', 5));

  await s.reload();
  await until(() => s.evaluate(() => window.host?.pads.size === 2));
  const back = await until(async () => (await read(s, 'An'))?.route === 'direct' && (await read(s, 'Bình'))?.route === 'direct' && (await read(s, 'An')).want === 0, 15000);
  await sleep(600);
  r = await read(s, 'Bình');
  ok('F5 màn hình: nối lại, không cú bấm ma', back && (await s.evaluate(() => window.host.code)) === code && r.got === 0 && (await read(s, 'An')).got === 0, `${r.route}, ${r.got}/${r.want}`);
  await Promise.all([mash(a, 20), mash(b, 20, '.slot-a')]);
  ok('F5 màn hình: bấm lại nhận đủ', (await counted(s, 'An', 20)) && (await counted(s, 'Bình', 20)));
  // đo lúc đứng yên, khi các phần khác đã xong và mẫu lúc bấm dồn đã ra khỏi cửa sổ 10 giây
  await sleep(11_000);
  r = await read(s, 'An');
  console.log(`SỐ   đứng yên, nối thẳng: khứ hồi/2 p50 ${r.rtt?.p50 / 2} p95 ${r.rtt?.p95 / 2} max ${r.rtt?.max / 2} ms (${r.rtt?.n} mẫu), gói mất ${r.lost}`);
}

async function relay() {
  const { s, code } = await screen();
  const a = await phone(code, 'Chi', undefined, () => { window.RTCPeerConnection = undefined; Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined }); });
  ok('không có RTCPeerConnection: qua server', await route(a, 'Qua server'));
  // máy không rung được (như iPhone): Chiêu 3 có công tắc phủ lên, rung từ màn hình thì chớp viền
  await mash(a, 5, '.slot-d');
  ok('nút có công tắc thử rung vẫn bấm được', (await a.locator('.haptic').count()) === 1 && (await counted(s, 'Chi', 5)));
  await s.getByRole('button', { name: 'Trúng' }).click();
  ok('không rung được thì chớp viền', await until(async () => (await a.locator('.flash.on').count()) === 1));
  await mash(a, 35); await hold(a);
  await counted(s, 'Chi', 40);
  await sleep(2500);
  const r = await read(s, 'Chi');
  ok('qua server: đủ cú bấm, cần vẫn giữ', r.got === 40 && r.x > 0.9 && r.route === 'relay', `${r.got}/${r.want}, x=${r.x.toFixed(2)}, khứ hồi/2 p95 ${r.rtt?.p95 / 2} ms`);
}

async function offline(name, init, extra) {
  const { s, code } = await screen();
  const a = await phone(code, name, undefined, init ?? extra);
  await route(a, init ? 'Qua server' : 'Nối thẳng');
  await hold(a);
  await until(async () => (await read(s, name)).x > 0.9);
  await a.context().setOffline(true);
  if (!init) await a.evaluate(() => { window.cut = true; });
  const released = await until(async () => { const r = await read(s, name); return r.x === 0 && !r.held; }, 12000);
  ok(`mất mạng (${init ? 'qua server' : 'nối thẳng'}): màn hình nhả hết`, released, released ? '' : `x=${(await read(s, name)).x}, đường ${(await read(s, name)).route}`);
}

async function shots() {
  const sizes = [[568, 320], [667, 375], [844, 390], [932, 430]];
  const { s, code } = await screen();
  const phones = await Promise.all(sizes.map(async ([width, height]) => {
    const p = await page(`/pad/?room=${code}`, { ...PHONE, viewport: { width, height } });
    await p.locator('.big').waitFor(); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${out}/entry-${width}x${height}.png` });
    await enter(p, 'Linh'); await route(p, 'Nối thẳng');
    return { p, size: `${width}x${height}` };
  }));
  const card = (i) => ({ id: `t${i}`, label: `Phép số ${i}`, desc: 'Mô tả dài vừa đủ hai dòng để thử chỗ chật nhất', pic: { src: '/apps/pad/dev-atlas.webp', cols: 10, rows: 10, i } });
  const theme = { bg: '#1b1230', zone: '#2a1d47', well: '#3b2a61', me: '#9a6cf0' };
  const act = { i: 6, slot: 'act', label: 'Giữ để cứu An' };
  const samples = [
    ['do', 'Đo', '.slot-d', 5], ['mage', 'Pháp sư', '.slot-act', 7], ['fish', 'Kéo cá', '.gauge', 2], ['choose', 'Chọn phép', '.pick', 3], ['wait', 'Chờ', 'h1', 0],
    ['six', { v: 'choose', theme, title: 'Chọn phép', list: [1, 2, 3, 4, 5, 6].map(card), picked: 't2' }, '.pick >> nth=5', 6],
    ['nostick', { v: 'play', theme, menu: 5, buttons: [...['main', 'a', 'b', 'c', 'd'].map((slot, i) => ({ i, slot, label: `Nút ${i + 1}` })), act] }, '.nostick .slot-act', 7],
    ['nostick-solo', { v: 'play', theme, buttons: [{ i: 0, slot: 'main', label: 'Bấm', gauge: { v: 0.9, warn: 0.8 } }] }, '.nostick.solo .gauge', 1],
  ];
  for (const [name, what, sel, count] of samples) {
    if (typeof what === 'string') await mode(s, what);
    else await s.evaluate((ui) => { window.custom = ui; window.setMode('custom'); }, what);
    const bad = await Promise.all(phones.map(async ({ p, size }) => {
      await p.locator(sel).first().waitFor(); await sleep(250);
      await p.screenshot({ path: `${out}/${name}-${size}.png` });
      const l = await layout(p);
      return l.n !== count || l.small || l.outside || l.overlap ? `${size}: ${JSON.stringify(l)}` : '';
    }));
    ok(`bố cục mẫu ${name} ở bốn cỡ`, !bad.some(Boolean), bad.filter(Boolean).join(' '));
  }
}

async function samples() {
  const { s, code } = await screen();
  const p = await phone(code, 'Hà');
  await route(p, 'Nối thẳng');
  await mode(s, 'Pháp sư'); await s.locator('#act').click(); // tắt nút cứu
  await p.locator('.slot-menu').waitFor();
  const base = await center(p, '.walk .touch-base'), main = await center(p, '.slot-main');
  const left = { ...base, id: 1 }, right = { ...main, id: 2 };
  await touch(p, 'touchStart', left);
  await touch(p, 'touchMove', { ...left, x: base.x + 200 });
  await touch(p, 'touchStart', { ...left, x: base.x + 200 }, right);
  await until(async () => { const r = await read(s, 'Hà'); return r.x > 0.9 && r.main && r.got === 1 && r.want === 1; });
  const before = (await read(s, 'Hà')).got;
  await s.locator('#act').click();
  await p.locator('.slot-act').waitFor(); await sleep(400);
  let r = await read(s, 'Hà');
  ok('nút cứu hiện ra: cần và nút lớn vẫn giữ, không mất cú bấm', r.x > 0.9 && r.main && r.got === before && r.want === before && (await p.locator('.slot-main.on').count()) === 1, `x=${r.x.toFixed(2)}, ${r.got}/${r.want}, main ${r.main}, on ${await p.locator('.slot-main.on').count()}`);
  await mode(s, 'Chờ');
  ok('đổi mẫu lúc đang giữ: nút không còn thì nhả', await until(async () => { r = await read(s, 'Hà'); return r.x === 0 && !r.held; }) && (await p.locator('.key').count()) === 0);
  await touch(p, 'touchEnd');
  await mode(s, 'Kéo cá');
  await p.locator('.gauge').waitFor();
  await p.reload(); await enter(p, 'Hà');
  ok('F5 điện thoại nhận lại đúng mẫu', await until(async () => (await p.locator('.slot-main').textContent().catch(() => '')) === 'Giữ\nđể cuốn' && (await p.locator('.walk.side').count()) === 1));
  const at = await center(p, '.walk .touch-base');
  await touch(p, 'touchStart', at); await touch(p, 'touchMove', { x: at.x + 30, y: at.y - 200 });
  await sleep(300);
  r = await read(s, 'Hà');
  ok('cần ngang không đẩy lên được', r.y === 0 && r.x > 0, `x=${r.x.toFixed(2)} y=${r.y}`);
  await touch(p, 'touchEnd');
  await mode(s, 'Chọn phép');
  await p.locator('.pick[data-id=bang]').tap();
  ok('chọn thẻ: màn hình nhận đúng id', await until(async () => (await read(s, 'Hà')).pick === 'bang') && (await p.locator('.pick.picked').getAttribute('data-id')) === 'bang');
}

async function wrong() {
  const p = await page('/pad/?room=ZZZZ', PHONE);
  await p.locator('.field input:not(.code)').fill('Dũng');
  await p.getByRole('button', { name: 'Vào chơi' }).tap();
  ok('sai mã thì báo', await until(() => p.getByText('Không có phòng này').isVisible()));
  await p.screenshot({ path: `${out}/wrong-code.png` });
}

const started = Date.now();
const parts = [direct(), relay(), offline('Đô', undefined, CUTTABLE), offline('Em', () => { window.RTCPeerConnection = undefined; }), shots(), samples(), wrong()];
for (const r of await Promise.allSettled(parts)) if (r.status === 'rejected') ok('phần kiểm ném lỗi', false, r.reason.message.split('\n')[0]);
ok('không có lỗi trang', !errors.length, errors.join(' | '));
await browser.close();
console.log(`${failed.length ? `${failed.length} mục hỏng` : 'Tất cả đạt'} trong ${((Date.now() - started) / 1000).toFixed(0)} s. Ảnh ở ${out}`);
process.exit(failed.length ? 1 : 0);
