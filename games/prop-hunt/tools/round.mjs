// Câu đầu trận, các việc lỡ lúc nạp cảnh, đầu phòng chờ có địa chỉ LAN và màn bịt mắt, trên trình duyệt thật.
// node tools/round.mjs <thư mục ảnh> [cổng] [opening,rounds,missed,rejoin,stages,lobby,blind] [số lượt mỗi cách]
// ENGINE=webkit: nhân của Safari. Tin từ server đi qua routeWebSocket để dựng lại đúng thứ tự gây lỗi: phòng tới muộn, có địa chỉ LAN, có việc xảy ra giữa lúc nạp.
import { chromium, webkit } from 'playwright-core';
import fs from 'node:fs';
const [dir, port = 5180, only = 'opening,rounds,missed,rejoin,stages,lobby,blind', turns = 15] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const URL = `http://localhost:${port}/prop-hunt/`, WK = process.env.ENGINE === 'webkit';
const SIZES = [[568, 320, 0, 0], [667, 375, 0, 0], [750, 340, 47, 21], [863, 360, 59, 21]], DESK = [[1920, 1080, 0, 0], [1280, 720, 0, 0]];
const LONG = 'Trương Mỹ Phượng', LAN = 'http://192.168.100.100:5181';
const OPEN = { prop: 'TRỐN THÔI!', hunter: 'CHỜ CHÚT...' };
const b = WK ? await webkit.launch() : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fail = 0;
const check = (n, ok, v = '') => { console.log(ok ? '✓' : '✗', n, typeof v === 'string' ? v : JSON.stringify(v)); if (!ok) fail++; };

/** Một người chơi. net.lateRoom: giữ tin phòng gửi sau tin vòng bấy nhiêu ms; net.inject: việc chèn ngay sau tin 'round'. */
async function open(size = SIZES[1], query = '', touch = true) {
  const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, ...(touch && { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) });
  await c.addInitScript(() => {
    delete Element.prototype.requestPointerLock; delete Element.prototype.requestFullscreen; window.__said = [];
    // một lần hiện = gỡ rồi gắn lại class "go" trong cùng một nhịp, nên mỗi nhịp chỉ ghi một câu
    new MutationObserver((l) => { const e = l.find((m) => m.target.classList?.contains('announce') && !m.oldValue?.includes('go'))?.target; if (e?.classList.contains('go')) __said.push(e.querySelector('strong').textContent); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });
  const p = await c.newPage(), net = { lateRoom: 0, inject: null, round: null, rounds: 0, cut: null }, errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.routeWebSocket(/\/ws\/prop-hunt/, (ws) => {
    const up = ws.connectToServer(); net.cut = () => { ws.close(); up.close(); }; let line = Promise.resolve(), begun = false;
    up.onMessage((s) => {
      const m = JSON.parse(String(s));
      if (m.t === 'welcome') return ws.send(JSON.stringify({ ...m, lan: [LAN] }));
      if (m.t === 'round') { begun = true; net.round = m; net.rounds++; } else if (m.t === 'room') { // chỉ giữ tin phòng gửi sau tin vòng, và giữ đúng thứ tự giữa chúng, như mạng thật
        if (!net.lateRoom) begun = false;
        const at = Date.now() + (begun ? net.lateRoom : 0); line = line.then(() => new Promise((r) => setTimeout(r, Math.max(0, at - Date.now())))).then(() => ws.send(s)); return;
      }
      ws.send(s); if (m.t === 'round' && net.inject) ws.send(JSON.stringify({ t: 'ev', l: net.inject(m) }));
    });
  });
  await p.goto(URL + query); await p.waitForFunction(() => window.__game?.stage && document.fonts.status === 'loaded', null, { timeout: 60000 });
  const g = {
    p, net, errs, get: (f, a) => p.evaluate(f, a), until: (f, a, ms = 30000) => p.waitForFunction(f, a, { timeout: ms }), wait: (ms) => p.waitForTimeout(ms), send: (m) => p.evaluate((m) => __game.net.send(m), m),
    /** nạp cảnh chậm thêm ms, ở vòng nào cũng vậy */
    slow: (ms) => p.evaluate((ms) => { const r = __game.gfx.renderer, o = (r.__real ??= r.compileAsync.bind(r)); r.compileAsync = async (...a) => { await o(...a); await new Promise((k) => setTimeout(k, ms)); }; }, ms),
    /** dựng cảnh chậm thêm ms, trước lúc cảnh mới thay cảnh cũ */
    slowBuild: (ms) => p.evaluate((ms) => { const P = Object.getPrototypeOf(__game.stage), o = (P.__real ??= P.build); P.build = async function (...a) { await o.apply(this, a); await new Promise((k) => setTimeout(k, ms)); }; }, ms),
    stage: () => p.evaluate(() => `${__game.stage.map.id}:${__game.stage.map.seed}`),
    async size(s) { await p.setViewportSize({ width: s[0], height: s[1] }); await p.evaluate(([l, d]) => { for (const [k, v] of [['l', l], ['r', l], ['b', d]]) document.documentElement.style.setProperty(`--safe-${k}`, `${v}px`); }, [s[2], s[3]]); await p.waitForTimeout(250); },
    shot: (n) => p.screenshot({ path: `${dir}/${n}.png` }),
    team: () => p.evaluate(() => __game.room.players.find((q) => q.id === __game.me).team),
  };
  return g;
}
async function room(settings, sizes = [SIZES[1], SIZES[1]], touch = true) {
  const a = await open(sizes[0], '', touch); await a.get(() => __game.create()); await a.until(() => __game.room);
  await a.send({ t: 'settings', settings: { map: 'apartment', hunters: 1, fill: 2, hideTime: 10, ...settings } });
  const c = await open(sizes[1], `?room=${await a.get(() => __game.room.code)}`, touch); await c.until(() => __game.room); return [a, c];
}
const stop = async (l) => { await l[0].send({ t: 'stop' }); for (const g of l) await g.until(() => __game.room.phase === 'lobby' && !__game.playing); };
const done = async (l) => { for (const g of l) { check('không lỗi trình duyệt', !g.errs.length, [...new Set(g.errs)].slice(0, 5).join(' | ')); await g.p.context().close(); } };

/** Mỗi lượt hai máy vào trận, một máy mỗi phe. Ghi mọi câu hiện ra trong 1,2 giây đầu sau khi cảnh dựng xong. */
async function opening() {
  // mỗi cách một phòng riêng, chạy cùng lúc
  await Promise.all([['mạng nhanh, cảnh nạp thường', 0, 0], ['cảnh nạp chậm thêm 2,5 giây', 2500, 0], ['tin phòng tới sau khi cảnh đã dựng xong', 0, 2500]].map(async ([name, slow, late]) => {
    const l = await room({}), n = { prop: 0, hunter: 0 }, ok = { prop: 0, hunter: 0 }, why = {};
    for (const g of l) await g.slow(slow);
    for (let k = 0; k < +turns; k++) {
      for (const g of l) { g.net.lateRoom = late; await g.get(() => { __said.length = 0; }); }
      await l[0].send({ t: 'start' });
      for (const g of l) await g.until(() => __game.playing && __game.room.phase === 'hide');
      await l[0].wait(1200);
      for (const g of l) { const t = await g.team(), s = await g.get(() => [...__said]); n[t]++; if (s.length === 1 && s[0] === OPEN[t]) ok[t]++; else { const x = `${t}: ${s.join(' + ') || 'không có câu nào'}`; why[x] = (why[x] ?? 0) + 1; } }
      for (const g of l) g.net.lateRoom = 0;
      await stop(l);
    }
    check(`${name}: đúng câu của phe mình, đúng một lần`, ok.prop === n.prop && ok.hunter === n.hunter, `đồ vật ${ok.prop}/${n.prop}, thợ săn ${ok.hunter}/${n.hunter} ${Object.keys(why).length ? JSON.stringify(why) : ''}`);
    await done(l);
  }));
}

/** Vòng nối vòng: thợ săn rời phòng thì vòng kết thúc, vào lại rồi chờ vòng sau. Phe trong danh sách phòng lúc đó còn là phe của vòng cũ. */
async function rounds() {
  let l = await room({ rounds: 12 }); const code = await l[0].get(() => __game.room.code), bad = [], late = [], n = Math.min(8, +turns);
  await l[0].send({ t: 'start' });
  for (let k = 0; k <= n; k++) {
    for (const g of l) await g.until((k) => __game.playing && __game.room.phase === 'hide' && __game.room.round === k + 1, k, 40000);
    await l[0].wait(1500); let hunter = null;
    for (const g of l) { const t = await g.team(), s = await g.get(() => __said.filter((x) => /TRỐN|CHỜ/.test(x))); if (s.length !== 1 || s[0] !== OPEN[t]) bad.push(`vòng ${k + 1} ${t}: ${s.join(' + ') || 'không có câu nào'}`); if (t === 'hunter') hunter = g; }
    if (k === n) break;
    await hunter.send({ t: 'leave' }); await hunter.until(() => !__game.room); for (const g of l) { g.net.lateRoom = 0; await g.get(() => { __said.length = 0; }); }
    await hunter.get((c) => __game.join(c), code); await hunter.until(() => __game.playing && __game.room?.phase === 'roundEnd');
    late.push(...await hunter.get(() => __said.filter((x) => /TRỐN|CHỜ/.test(x))));
    if (k % 2) for (const g of l) g.net.lateRoom = 1500; // vòng lẻ: tin phòng còn tới sau tin vòng
  }
  check(`${n + 1} vòng liền nhau: đúng câu của phe trong vòng đó`, !bad.length, bad.join(' | ')); check('vào lại lúc tổng kết vòng: không thấy câu đầu trận', !late.length, late);
  await done(l);
}

/** Việc xảy ra trong lúc nạp cảnh, và người vào giữa trận. */
async function missed() {
  const l = await room({}), [a] = l, V = { x: 0, y: 0, z: 0 };
  for (const g of l) await g.slow(2000);
  a.net.inject = () => [{ e: 'decoy', decoy: { id: 900001, m: 'furn/chair_A', x: 3.25, y: 0, z: 1.25, yaw: 0 } }, { e: 'pickup', pickup: { id: 900002, kind: 'xray', x: 2.75, y: 0, z: -1.75 } }, { e: 'trap', trap: { id: 900003, x: -2.25, y: 0, z: 1.75 } },
    ...Array.from({ length: 12 }, (_, i) => ({ e: 'break', i, by: 0 })), { e: 'boom', pid: 1, kind: 'grenade', ...V, r: 3 }, { e: 'kill', by: 0, id: 987654, how: 'zone' }, { e: 'announce', k: 'last30' }];
  await a.send({ t: 'start' }); await a.until(() => __game.playing && __game.room.phase === 'hide'); await a.wait(500);
  const r = await a.get(() => { const nodes = []; __game.gfx.scene.traverse((o) => nodes.push(o)); const has = (x, z) => nodes.some((o) => Math.abs(o.position.x - x) < 0.01 && Math.abs(o.position.z - z) < 0.01); let left = 0, all = 0; for (let i = 0; i < 12; i++) for (const s of __game.stage.slots[i] ?? []) { all++; if (s.mesh.getVisibleAt(s.id)) left++; } return { decoy: has(3.25, 1.25), pickup: has(2.75, -1.75), trap: has(-2.25, 1.75), left, all, said: [...__said] }; });
  check('mồi nhử, vật phẩm, bẫy đặt lúc đang nạp đều có mặt', r.decoy && r.pickup && r.trap, r); check('món vỡ lúc đang nạp thì đã biến mất', r.all > 0 && !r.left, `${r.all - r.left}/${r.all}`);
  check('câu đã qua lúc không hiện muộn, câu đầu trận vẫn hiện', r.said.length === 1 && Object.values(OPEN).includes(r.said[0]), r.said);
  a.net.inject = null;
  // Vào giữa lúc trốn, giữa lúc săn; tải lại trang giữa trận
  const code = await a.get(() => __game.room.code), odd = async (n, g) => { await g.until(() => __game.playing && __game.room); await g.wait(1500); const s = await g.get(() => __said.filter((x) => /TRỐN|CHỜ/.test(x))); check(`${n}: không thấy câu đầu trận`, !s.length, s); };
  const c = await open(SIZES[1], `?room=${code}`); check('người thứ ba vào lúc đang trốn', await c.get(() => __game.room?.phase ?? '') !== 'lobby'); await odd('vào giữa trận', c);
  await l[1].p.reload(); await odd('tải lại trang giữa trận', l[1]); l.push(c); await stop(l);
  // Nạp lâu hơn cả thời gian trốn
  for (const g of l) { await g.slow(12500); await g.get(() => { __said.length = 0; }); }
  await a.send({ t: 'start' }); for (const g of l) await g.until(() => __game.playing, null, 40000); await a.wait(800);
  const s = []; for (const g of l) s.push(...await g.get(() => __said)); check('nạp xong khi đã tới giờ săn: không hiện câu đầu trận', !s.some((x) => /TRỐN|CHỜ/.test(x)), s);
  await stop(l); await done(l);
}

/** Rớt mạng rồi nối lại lúc đang nạp: phải chờ đúng cảnh của vòng rồi mới chơi, việc vừa áp không bị xoá. Hai máy cùng rớt, một nửa số lượt rớt lúc dựng cảnh, một nửa lúc biên dịch. */
async function rejoin() {
  const lost = [{ e: 'decoy', decoy: { id: 900001, m: 'furn/chair_A', x: 3.25, y: 0, z: 1.25, yaw: 0 } }, { e: 'pickup', pickup: { id: 900002, kind: 'xray', x: 2.75, y: 0, z: -1.75 } }, ...Array.from({ length: 12 }, (_, i) => ({ e: 'break', i, by: 0 }))];
  await Promise.all([['lúc dựng cảnh', true], ['lúc biên dịch', false]].map(async ([name, build]) => {
    const l = await room({ hideTime: 60 }), n = Math.max(10, +turns); let stage = 0, kept = 0, odd = 0; const bad = [];
    for (const g of l) await (build ? g.slowBuild(2500) : g.slow(2500));
    for (let k = 0; k < n; k++) {
      const r0 = l.map((g) => g.net.rounds); for (const g of l) { g.net.inject = null; await g.get(() => { __said.length = 0; }); }
      await l[0].send({ t: 'start' });
      for (const [i, g] of l.entries()) while (g.net.rounds === r0[i]) await g.wait(20);
      if (build) await l[0].wait(200 + Math.random() * 600); else for (const g of l) { const want = `${g.net.round.map}:${g.net.round.seed}`; while (await g.stage() !== want) await g.wait(20); }
      for (const g of l) { g.net.inject = () => lost; g.net.cut(); }
      for (const [i, g] of l.entries()) while (g.net.rounds < r0[i] + 2) await g.wait(20);
      for (const g of l) await g.until(() => __game.playing);
      const now = await Promise.all(l.map((g) => g.stage())); await l[0].wait(3000); // chờ thêm để lượt nạp nào còn sót cũng đã xong
      for (const [i, g] of l.entries()) {
        const want = `${g.net.round.map}:${g.net.round.seed}`, end = await g.stage(), r = await g.get(() => { const V = []; __game.gfx.scene.traverse((o) => V.push(o.position)); const has = (x, z) => V.some((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01); let left = 0; for (let i = 0; i < 12; i++) for (const s of __game.stage.slots[i] ?? []) if (s.mesh.getVisibleAt(s.id)) left++; return { ok: has(3.25, 1.25) && has(2.75, -1.75) && !left, said: __said.filter((x) => /TRỐN|CHỜ/.test(x)).length }; });
        if (now[i] === want && end === want) stage++; else bad.push(`vào chơi ở ${now[i]}, đúng ra ${want}`); if (r.ok) kept++; if (r.said) odd++;
      }
      await stop(l);
    }
    check(`rớt ${name}: vào chơi trên đúng cảnh của vòng`, stage === 2 * n, `${stage}/${2 * n} ${bad.slice(0, 2).join(' | ')}`); check(`rớt ${name}: việc xảy ra lúc đang nạp vẫn còn`, kept === 2 * n, `${kept}/${2 * n}`); check(`rớt ${name}: không thấy câu đầu trận sai lúc`, !odd, `${odd} lần`);
    await done(l);
  }));
}

/** Các lượt nạp chồng nhau: đổi map liên tục ở sảnh, dừng rồi bắt đầu map khác, rời phòng lúc đang nạp. Lượt cuối cùng phải thắng. */
async function stages() {
  const n = Math.max(10, Math.ceil(+turns / 2)), l = await room({}), [a, c] = l, code = await a.get(() => __game.room.code), ok = { sảnh: 0, map: 0, rời: 0 }, bad = [], rest = () => a.wait(1900);
  for (const g of l) await g.slowBuild(800);
  const map = (m) => a.send({ t: 'settings', settings: { map: m } }), see = async (g, want, k) => { const s = await g.stage(); if (s === want) ok[k]++; else bad.push(`${k}: đang là ${s}, đúng ra ${want}`); };
  for (let k = 0; k < n; k++) {
    await map('apartment'); await rest(); await map('warehouse'); await a.wait(120); await map('restaurant'); await a.wait(120); await map('apartment'); await rest(); for (const g of l) await see(g, 'apartment:1', 'sảnh');
  }
  check('sảnh đổi map liên tục rồi quay về: đúng map đang chọn', ok.sảnh === 2 * n, `${ok.sảnh}/${2 * n} ${bad[0] ?? ''}`); bad.length = 0;
  for (let k = 0; k < n; k++) {
    await map('apartment'); await a.send({ t: 'start' }); await a.wait(300); await stop(l); await map('warehouse'); await a.send({ t: 'start' });
    for (const g of l) await g.until(() => __game.playing); for (const g of l) await see(g, `warehouse:${g.net.round.seed}`, 'map'); await rest(); for (const g of l) await see(g, `warehouse:${g.net.round.seed}`, 'map'); await stop(l);
  }
  check('dừng lúc đang nạp rồi vào trận map khác: đúng cảnh, không bị cảnh cũ đè', ok.map === 4 * n, `${ok.map}/${4 * n} ${bad[0] ?? ''}`); bad.length = 0;
  // người thứ hai vào trận đang chạy từ menu rồi rời ngay lúc đang nạp
  await c.send({ t: 'leave' }); await c.until(() => !__game.room); await a.send({ t: 'settings', settings: { fill: 4, hideTime: 60, huntTime: 420 } }); await a.send({ t: 'start' }); await a.until(() => __game.playing); await rest();
  for (let k = 0; k < n; k++) { const r0 = c.net.rounds; await c.get((q) => __game.join(q), code); while (c.net.rounds === r0) await c.wait(20); await c.wait(150); await c.send({ t: 'leave' }); await c.until(() => !__game.room); await rest(); const m = await c.get(() => !document.querySelector('.menu').hidden && !__game.playing); if (m) await see(c, 'apartment:7', 'rời'); else bad.push('không về menu'); }
  check('rời phòng lúc đang nạp: về menu với cảnh của menu', ok.rời === n, `${ok.rời}/${n} ${bad[0] ?? ''}`);
  await done(l);
}

/** Đầu phòng chờ có địa chỉ LAN, hai người tên dài 16 ký tự. */
async function lobby() {
  const l = await room({ fill: 0 }), [a, c] = l;
  for (const g of l) await g.send({ t: 'profile', name: LONG, skin: 1 });
  for (const g of l) await g.until((n) => __game.room.players.every((p) => p.name === n), LONG);
  for (const [who, g] of [['chủ phòng', a], ['khách', c]]) for (const s of SIZES) {
    await g.size(s);
    const r = await g.get(([sx, sb]) => {
      const out = [], q = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()), R = document.createRange(), H = q('.lobby-top')[0].getBoundingClientRect();
      for (const e of q('.lobby-top > *')) { const r = e.getBoundingClientRect(); if (r.top < 0 || r.left < sx || r.right > innerWidth - sx + 0.5) out.push(`tràn: ${e.className} ${[r.top, r.left, r.right].map(Math.round)}`); if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push(`ruột tràn: ${e.className}`); }
      for (const e of q('.lobby-top small, .lobby-top .code, .lobby-top .lan-url, .lobby-top > .btn')) { R.selectNodeContents(e); const n = new Set([...R.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 8))).size; if (n > 2) out.push(`${e.textContent.slice(0, 20)}: ${n} dòng`); if (e.matches('.lan-url') && e.scrollWidth > e.clientWidth + 1) out.push(`địa chỉ cụt ${e.clientWidth}/${e.scrollWidth}`); }
      if (H.height > 104) out.push(`đầu phòng cao ${Math.round(H.height)}`);
      for (const e of q('.players strong')) if (e.scrollWidth > e.clientWidth || parseFloat(getComputedStyle(e).fontSize) < 12) out.push(`tên cụt ${e.clientWidth}/${e.scrollWidth}`);
      for (const e of q('.players li')) if (e.scrollWidth > e.clientWidth + 1) out.push('hàng người chơi tràn');
      return [...new Set(out)];
    }, [s[2], s[3]]);
    check(`${who} ${s[0]}x${s[1]}: đầu phòng chờ và tên 16 ký tự vừa khung`, !r.length, r.join('; ')); await g.shot(`sanh-${who === 'khách' ? 'khach' : 'chu'}-${s[0]}${WK ? '-wk' : ''}`);
  }
  await done(l);
}

/** Màn bịt mắt: câu đầu trận với mọi chữ khác đang hiện. */
async function blind() {
  for (const touch of [true, false]) {
    const l = await room({ hideTime: 60 }, [touch ? SIZES[0] : DESK[0], SIZES[1]], touch);
    for (const g of l) await g.get(() => { const s = document.createElement('style'); s.textContent = '.announce.go { animation: none !important; opacity: 1 !important; }'; document.head.append(s); });
    await l[0].send({ t: 'start' }); for (const g of l) await g.until(() => __game.playing && __game.room.phase === 'hide'); await l[0].wait(700);
    const g = (await l[0].team()) === 'hunter' ? l[0] : l[1];
    check('màn bịt mắt đang có câu đầu trận', await g.get(() => !!document.querySelector('.announce.go strong').textContent && !document.querySelector('.blind').hidden));
    for (const s of touch ? SIZES : DESK) {
      await g.size(s);
      const r = await g.get(() => {
        const ink = (e) => { const R = document.createRange(); R.selectNodeContents(e); const r = R.getBoundingClientRect(); return { e, r }; }, vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const A = [...document.querySelectorAll('.announce strong, .announce span')].filter((e) => vis(e) && e.textContent).map((e) => ({ e, r: e.matches('span') ? e.getBoundingClientRect() : ink(e).r })), out = [];
        const T = [...document.querySelectorAll('.game *')].filter((e) => !e.closest('.announce') && vis(e) && ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.matches('.blind .card, .t-btn, svg'))).map((e) => (e.matches('.card, .t-btn, svg') ? { e, r: e.getBoundingClientRect() } : ink(e)));
        for (const a of A) { if (a.r.top < 0 || a.r.bottom > innerHeight || a.r.left < 0 || a.r.right > innerWidth) out.push('câu tràn màn'); for (const t of T) { const w = Math.min(a.r.right, t.r.right) - Math.max(a.r.left, t.r.left), h = Math.min(a.r.bottom, t.r.bottom) - Math.max(a.r.top, t.r.top); if (w > 1 && h > 1) out.push(`«${a.e.textContent}» đè ${t.e.className?.baseVal ?? t.e.className ?? ''}«${t.e.textContent.slice(0, 18)}» ${Math.round(w)}x${Math.round(h)}`); } }
        return A.length ? out : ['không thấy câu'];
      });
      check(`bịt mắt ${s[0]}x${s[1]}: câu đầu trận không đè gì`, !r.length, r.slice(0, 5).join('; ')); await g.shot(`bit-mat-${s[0]}${WK ? '-wk' : ''}`);
    }
    await done(l);
  }
}

const parts = { opening, rounds, missed, rejoin, stages, lobby, blind };
for (const k of only.split(',')) try { console.log(`── ${k}`); await parts[k](); } catch (e) { fail++; console.log('✗', k, 'dừng giữa chừng:', e.message.split('\n')[0]); }
await b.close(); console.log(fail ? `HỎNG ${fail} mục` : 'ĐẠT HẾT'); process.exit(fail ? 1 : 0);
