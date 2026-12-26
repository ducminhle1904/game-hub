// Người chơi máy trên điện thoại cầm ngang: chỉ chạm (CDP, nhiều ngón), giả lập iPhone nên không có khoá chuột và toàn màn hình.
// node tools/touch.mjs <tutor|boat|menus|duo|jobs|crate|fit|fitfight|fitmenu|fitduo|fitsea|fitsquid> [cổng]   Ảnh ra shots/touch/. Thoát mã 1 nếu có mục ✗.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const [scene = 'tutor', port = '5201'] = process.argv.slice(2), dir = 'shots/touch', KEY = 'vinh-hoang-hon';
fs.mkdirSync(dir, { recursive: true });
/** cỡ màn, và phần tai thỏ hai bên, thanh gạt dưới */
const SIZES = [[568, 320, 0, 0], [667, 375, 0, 0], [750, 340, 47, 21], [863, 360, 59, 21]];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = []; let fail = 0;
const check = (name, ok, v = '') => { console.log(ok ? '✓' : '✗', name, v); if (!ok) fail++; return ok; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stock = (o = {}) => ({ v: 3, tutored: true, coins: 0, ...o });
const fish = (species, value = 12) => ({ species, cm: 15, kg: 0.1, value });

async function open({ save = null, name = 'An', query = '', start = SIZES[2], title = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: start[0], height: start[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  await ctx.addInitScript(([save, name, KEY]) => {
    delete Element.prototype.requestPointerLock; delete Element.prototype.requestFullscreen;
    if (!localStorage.getItem('hub.profile')) localStorage.setItem('hub.profile', JSON.stringify({ name, skin: name.length % 5 }));
    if (save && !localStorage.getItem(KEY)) localStorage.setItem(KEY, save);
  }, [save && JSON.stringify(save), name, KEY]);
  p.on('pageerror', (e) => errs.push(`${name}: ${e.stack?.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|Failed to load/.test(m.text())) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  p.setDefaultTimeout(8000);

  // ─── ngón tay ───
  const pts = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [...pts].map(([id, q]) => ({ id, ...q })) });
  const T = {
    async down(id, x, y) { pts.set(id, { x, y }); await send('touchStart'); },
    async move(id, x, y) { pts.set(id, { x, y }); await send('touchMove'); },
    async up(id) { if (!pts.delete(id)) return; await send(pts.size ? 'touchMove' : 'touchEnd'); },
    async tap(x, y) { await T.down(9, x, y); await sleep(50); await T.up(9); await sleep(120); },
    async swipe(dx, dy = 0) { const [w, h] = view(), x0 = w * 0.62 - Math.sign(dx) * 60, y0 = h * 0.42, n = 8; await T.down(1, x0, y0); await T.move(1, x0 + Math.sign(dx) * 11, y0 + (dx ? 0 : Math.sign(dy) * 11)); for (let i = 1; i <= n; i++) { await T.move(1, x0 + Math.sign(dx) * 11 + (dx * i) / n, y0 + (dx ? 0 : Math.sign(dy) * 11) + (dy * i) / n); await sleep(16); } await T.up(1); },
  };
  const view = () => { const v = p.viewportSize(); return [v.width, v.height]; };
  const G = (f, a) => p.evaluate(f, a);
  const until = async (f, a, ms = 8000) => { try { await p.waitForFunction(f, a, { timeout: ms, polling: 40 }); return true; } catch { return false; } };
  const phase = () => G(() => window.game.phase);
  /** Chạm giữa phần tử đang thấy, và chắc chắn nó nhận được ngón chứ không bị thứ khác đè. */
  const at = (sel, text) => G(([sel, text]) => {
    for (const e of document.querySelectorAll(sel)) {
      if (text && !new RegExp(text, 'i').test(e.innerText || e.getAttribute('aria-label') || '')) continue;
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
      return { x, y, ok: !!hit && (e.contains(hit) || hit.contains(e)), by: hit?.className };
    }
    return null;
  }, [sel, text]);
  const tap = async (sel, text) => { const q = await at(sel, text); if (!q || !q.ok) { check(`chạm được ${sel} ${text ?? ''}`, false, JSON.stringify(q)); return false; } await T.tap(q.x, q.y); return true; };
  const hold = async (id, sel, text) => { const q = await at(sel, text); if (!q?.ok) { check(`giữ được ${sel} ${text ?? ''}`, false, JSON.stringify(q)); return false; } await T.down(id, q.x, q.y); return true; };
  /** Cần ảo: đặt ngón rồi đẩy, đơn vị -1..1, y dương = lên. */
  let on = false;
  const stick = async (x, y) => {
    const q = await G(() => { const r = document.querySelector('.g-stick').getBoundingClientRect(); return { x: r.left + r.width * 0.45, y: r.top + r.height * 0.55 }; });
    if (x === null) { on = false; return T.up(2); }
    if (!on) { on = true; await T.down(2, q.x, q.y); }
    await T.move(2, q.x + x * 50, q.y - y * 50);
  };
  const shot = (n) => p.screenshot({ path: `${dir}/${scene}-${n}.png` });
  const size = async ([w, h, side, low]) => { await p.setViewportSize({ width: w, height: h }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: side, right: side, bottom: low, top: 0 } }); await sleep(220); };
  /** Vuốt để nhìn về (x, z). */
  const face = async (x, z, pitch = -0.2) => {
    for (let i = 0; i < 6; i++) {
      const d = await G(([x, z, pitch]) => { const P = window.game.player, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); return { yaw: w(Math.atan2(-(x - P.pos.x), -(z - P.pos.z)) - P.yaw), pitch: pitch - P.pitch, k: 0.0022 * 2.2 * window.game.save.settings.sens * (window.game.phase === 'wait' ? 0.6 : 1) }; }, [x, z, pitch]);
      const dx = Math.max(-220, Math.min(220, -d.yaw / d.k)), dy = Math.max(-110, Math.min(110, -d.pitch / d.k));
      if (Math.abs(dx) > 4) await T.swipe(dx); else if (Math.abs(dy) > 6) await T.swipe(0, dy); else return;
      await sleep(40);
    }
  };
  /** Đi bộ tới gần (x, z) bằng cần ảo, vừa đi vừa chỉnh hướng. */
  const walkTo = async (x, z, r = 1, run = true) => {
    await face(x, z, -0.05); const t = Date.now(); let fast = 0;
    while (Date.now() - t < 20000) {
      const s = await G(([x, z]) => { const P = window.game.player, a = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)) - P.yaw; return { d: Math.hypot(x - P.pos.x, z - P.pos.z), a, v: P.speed }; }, [x, z]);
      fast = Math.max(fast, s.v); if (s.d < r) break;
      await stick(-Math.sin(s.a) * (run ? 1 : 0.6), Math.cos(s.a) * (run ? 1 : 0.6)); await sleep(50);
    }
    await stick(null); await sleep(150); return fast;
  };
  const cast = async (ms = 560) => { if (!(await hold(3, '.g-main'))) return false; await sleep(ms); await T.up(3); return until(() => window.game.phase === 'wait', null, 3000); };
  const biting = () => { const g = window.game, c = g.coop; return g.school.agents.some((a) => a.state === 'bite' && (!c.on || a.by === c.id)); };
  /** Ngắm con cá gần nhất bằng vuốt, quăng, chờ cắn, giật. */
  const hook = async (tries = 5) => {
    for (let i = 0; i < tries; i++) {
      const f = await G(() => { const g = window.game, P = g.player.pos; const f = g.school.agents.filter((a) => a.state === 'wander' && a.species !== 'swordfish' && a.z < P.z - 2).map((a) => ({ x: a.x, z: a.z, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 4 && o.d < 14).sort((a, b) => a.d - b.d)[0]; return f ?? { x: P.x, z: P.z - 9, d: 9 }; });
      await face(f.x, f.z); if (!(await cast(Math.round(1150 * Math.max(0.05, Math.min(1, (f.d - 3) / 12)))))) continue;
      if (!(await until(biting, null, 22000))) { await tap('.g-reel'); await sleep(400); continue; }
      if (await G(() => window.game.school.agents.some((a) => a.state === 'bite' && a.species === 'swordfish'))) { await tap('.g-reel'); await sleep(500); continue; }
      await sleep(100); await tap('.g-main');
      if (await until(() => window.game.phase === 'fight', null, 1500)) return true;
    }
    return false;
  };
  /** Kéo cá bằng hai ngón: ngón 3 giữ nút Cuốn, ngón 2 đẩy cần ảo để ghìm và hạ cần. */
  const fight = async (each = async () => {}, max = 70000) => {
    const t = Date.now(), seen = { both: 0, steer: 0, lower: 0 }; let held = false, dir2 = '';
    while (Date.now() - t < max) {
      const s = await G(() => { const f = window.game.fight; return f && { t: f.tension, a: f.action, w: f.warn?.action, p: f.pull }; }); if (!s) break;
      const want = s.a === 'anchor' ? Date.now() % 750 < 400 && s.t < 0.7 : s.a === 'thrash' ? s.t < (held ? 0.52 : 0.36) : !(s.t > 0.72 || ['puff', 'jump', 'dive'].includes(s.a)) && (held || s.t < 0.5);
      if (want !== held) { if (want) { if (!(await hold(3, '.g-main'))) break; } else await T.up(3); held = want; }
      const down = s.a === 'jump' || s.w === 'jump', d = `${s.p > 0.15 ? -1 : s.p < -0.15 ? 1 : 0},${down ? -1 : 0}`;
      if (d !== dir2) { dir2 = d; const [x, y] = d.split(',').map(Number); if (x || y) await stick(x, y); else await stick(null); }
      if (held && pts.has(2)) seen.both++; if (down) seen.lower++; if (s.p) seen.steer++;
      await each(s); await sleep(30);
    }
    await stick(null); await T.up(3); await sleep(100);
    return { end: await phase(), seen };
  };
  await size(start);
  await p.goto(`http://localhost:${port}/fishing/?test${query}`); await p.waitForFunction(() => document.title === 'ready' && !document.querySelector('#load'), null, { timeout: 40000 });
  const me = { p, G, T, tap, hold, stick, shot, size, face, walkTo, cast, hook, fight, until, phase, at, view };
  if (!title && !query) { await tap('.t-btns .btn', 'Ra khơi|Tiếp tục'); await until(() => window.game.phase === 'walk' && window.game.iso === 0); await sleep(150); }
  return me;
}

// ─── đo bố cục ───
/** Mỗi khối không được đè khối khác, không ra ngoài vùng an toàn; nút từ 44px; không còn chữ nhắc phím, chuột. */
const BLOCKS = ['.purse', '.clock', '.quests', '.rodtag', '.key', '.prompt', '.speed', '.tutor', '.toast', '.hint', '.boss', '.fight .cue', '.fight .slack', '.fight .gauge', '.g-main', '.g-jump', '.g-reel', '.g-pill', '.g-top', '.g-emotes', '.g-stick .touch-base',
  '.co-left > *', '.co-job > *', '.co-giant > *', '.co-action > *', '.co-vote', '.co-chat li', '.co-chat input', '.co-card', '.catch .stamp', '.catch .btn', '.modal:not(.off) button', '.modal .home', '.shop .ledger', '.shop button', '.modal input', '.map-cap', '.isle-bar .isle', '.isle-bar p', '.logo', '.tagline', '.title .btn', '.title .legend', '.ending .scroll', '.sheet', '.album', '.sea', '.st.big', '.co-invite .btn'];
const measure = (BLOCKS) => {
  const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;inset:var(--safe)'; document.body.append(probe); const safe = probe.getBoundingClientRect(); probe.remove();
  // sảnh chơi chung mở đè lên màn tiêu đề: chỉ xét trong sảnh
  const over = document.querySelector('.co-lobby:not(.off)'), list = [], bad = [];
  for (const sel of BLOCKS) for (const e of document.querySelectorAll(sel)) {
    if (list.some((o) => o.e === e) || (over && !over.contains(e)) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const b = e.getBoundingClientRect(); let r = { l: b.left, t: b.top, r: b.right, b: b.bottom }; if (r.r - r.l < 2 || r.b - r.t < 2) continue;
    let scroll = false;
    for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) { const o = getComputedStyle(q); if (/auto|scroll/.test(o.overflowY + o.overflowX)) { const c = q.getBoundingClientRect(); scroll = true; r = { l: Math.max(r.l, c.left), t: Math.max(r.t, c.top), r: Math.min(r.r, c.right), b: Math.min(r.b, c.bottom) }; } }
    if (r.r - r.l < 2 || r.b - r.t < 2) continue;
    const name = `${sel}${e.innerText ? `“${e.innerText.replace(/\s+/g, ' ').slice(0, 22)}”` : ''}`;
    const tilt = 3; // giấy nghiêng một chút
    if (b.left < safe.left - tilt || b.right > safe.right + tilt || (!scroll && (b.top < safe.top - tilt || b.bottom > safe.bottom + tilt))) bad.push(`tràn: ${name} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`);
    const press = e.matches('button, .key, .touch-btn, .home, input:not([type=range])');
    if (press && (b.width < 43.5 || b.height < 43.5)) bad.push(`nhỏ: ${name} ${b.width.toFixed(0)}x${b.height.toFixed(0)}`);
    if (e.scrollWidth > e.clientWidth + 2 && /button|touch-btn/.test(`${e.tagName.toLowerCase()} ${e.className}`)) bad.push(`chữ tràn nút: ${name}`);
    if (e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY === 'hidden' && !e.matches('.quests')) bad.push(`cắt chữ: ${name}`);
    list.push({ e, r, name, press, sticky: !!e.closest('header, nav, .help .btn, .scroll .btn') });
  }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l), h = Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t);
    // nút tròn: khung vuông chạm góc nhau chưa phải đè
    if (a.e.matches('.g-round') && b.e.matches('.g-round') && Math.hypot(a.r.l + a.r.r - b.r.l - b.r.r, a.r.t + a.r.b - b.r.t - b.r.b) >= a.r.r - a.r.l + b.r.r - b.r.l) continue;
    if (w > 3 && h > 3 && a.sticky === b.sticky) bad.push(`đè: ${a.name} × ${b.name} (${Math.round(w)}x${Math.round(h)})`);
  }
  const words = document.body.innerText.split('\n').filter((l) => /chuột|phím|\bEsc\b|\bEnter\b|\bSpace\b|\bCtrl\b|W A S D|A \/ D|[Bb]ấm [A-Z]\b|Giữ [A-Z]\b|^[A-Z] ·|\([A-Z]\)/.test(l));
  for (const l of words) bad.push(`còn nhắc phím: ${l}`);
  return bad;
};
const problems = [];
async function fit(me, name, sizes = SIZES, redo = null) {
  const want = { charge: 'charge', wait: 'wait', fight: 'fight', legend: 'fight', walk: 'walk', aboard: 'walk', 'squid-line': 'giant', help: null }[name.replace(/^\d+-/, '')];
  for (const s of sizes) {
    await me.size(s); if (redo) { await redo(s); await sleep(180); }
    const bad = await me.G(measure, BLOCKS); await me.shot(`${name}-${s[0]}`); if (want) { const ph = await me.phase(); if (ph !== want) bad.push(`đang ở '${ph}', không phải '${want}'`); }
    check(`${name} ${s[0]}x${s[1]}`, !bad.length, bad.length ? `\n    ${bad.join('\n    ')}` : ''); if (bad.length) problems.push(name);
  }
}

const RICH = stock({ coins: 9000, isle: 'bay', boat: true, charts: ['bay', 'frost'], rods: ['bamboo', 'carbon'], rod: 'bamboo', baits: { worm: 0, shrimp: 9, lure: 3, spinner: 0, glow: 2 }, bucket: ['tang', 'clownfish', 'snapper', 'crab'].map((s) => fish(s)), log: { tang: { n: 3, bestCm: 28 }, snapper: { n: 1, bestCm: 40 }, kingSword: { n: 1, bestCm: 300 } } });

const scenes = {
  /** người mới hoàn toàn, đi hết hướng dẫn chỉ bằng chạm */
  async tutor() {
    const me = await open(), { G } = me, ids = [], end = Date.now() + 150000; let n = 0;
    while (Date.now() < end) {
      const st = await G(() => { const t = window.game.tutor.step; return t && { id: t.id, text: document.querySelector('.tutor p').innerText }; }); if (!st) break;
      const ph = await me.phase();
      if (ids.at(-1) !== st.id) { ids.push(st.id); await sleep(250); console.log(`  ${st.id} | ${await G(() => document.querySelector('.tutor p').innerText)}`); const bad = (await G(measure, BLOCKS)); check(`bước ${st.id}: không đè, không nhắc phím`, !bad.length, bad.join(' ; ')); await me.shot(`${++n}-${st.id}`); }
      if (st.id === 'look') { await me.stick(0, 0.6); await sleep(700); const slow = await G(() => window.game.player.speed); await me.stick(0, -1); await sleep(900); const fast = await G(() => window.game.player.speed); await me.stick(null); await me.T.swipe(-150); if (!ids.includes('đi')) { ids.push('đi'); check('đẩy vừa thì đi, hết cỡ thì chạy', slow > 1.5 && slow < 3.4 && fast > 4, `${slow.toFixed(1)} / ${fast.toFixed(1)} m/s`); } await me.tap('.g-jump', 'Nhảy'); check('nhảy', await G(() => window.game.player.air)); await sleep(700); continue; }
      if (ph === 'fight') { const r = await me.fight(); console.log('  trận →', r.end, JSON.stringify(r.seen)); await sleep(1100); continue; }
      if (ph === 'caught') { await me.until(() => document.querySelector('.catch .btn')); await sleep(300); await me.tap('.catch .btn', 'Bỏ vào xô'); await sleep(900); continue; }
      if (ph === 'shop') { await me.tap('.shop .btn', 'Bán hết'); await sleep(400); await me.shot('ban'); await me.tap('.shop .btn', 'Đóng'); await sleep(300); continue; }
      if (st.id === 'shop' && ph === 'walk') { if (await G(() => window.game.player.pos.z < -9)) await me.walkTo(0, -7.6, 0.8); await me.walkTo(4.6, -6.6, 0.8); await me.shot('gan-sap'); await me.tap('.g-pill', 'Mở sạp'); await sleep(500); continue; }
      if (ph === 'walk') { if (await G(() => window.game.player.pos.z > -24)) await me.walkTo(0, -26.6, 0.8); await me.hook(1); continue; }
      await sleep(100);
    }
    check('đi hết hướng dẫn', await G(() => window.game.save.tutored && !window.game.tutor.step), ids.join(' → '));
    check('bán được cá', await G(() => window.game.save.coins) > 0, `${await G(() => window.game.save.coins)} xu`);
  },
  /** nhử, thu dây, lên thuyền, ga, lái, quăng từ thuyền, hải đồ, sang đảo, rời thuyền */
  async boat() {
    const me = await open({ save: stock({ ...RICH, charts: ['bay', 'frost'] }) }), { G } = me, b = () => G(() => { const b = window.game.boat; return { x: b.x, z: b.z, h: b.heading, v: b.speed }; });
    await me.tap('.key', 'Tôm|shrimp').catch(() => {}); check('chạm ô mồi để đổi', await G(() => window.game.save.bait) === 'shrimp', await G(() => window.game.save.bait));
    // vừa giữ nút Quăng vừa kéo ngón để ngắm
    const y0 = await G(() => window.game.player.yaw), q = await me.at('.g-main'); await me.T.down(3, q.x, q.y); await sleep(250); for (let i = 1; i <= 8; i++) { await me.T.move(3, q.x - i * 8, q.y); await sleep(16); } await sleep(150); await me.shot('charge');
    check('giữ nút Quăng và kéo để chỉnh hướng', Math.abs((await G(() => window.game.player.yaw)) - y0) > 0.15); await me.T.up(3);
    check('thả ra là quăng', await me.until(() => window.game.phase === 'wait', null, 3000));
    await me.tap('.g-jump', 'Nhử'); check('nhử không làm mất phao', await me.phase() === 'wait'); await me.shot('wait');
    await me.tap('.g-reel', 'Thu dây'); check('thu dây', await me.phase() === 'walk');
    await me.walkTo(0, -20.5, 0.7); await me.walkTo(1, -20, 0.5, false); await me.tap('.g-pill', 'Lên thuyền'); check('lên thuyền', await G(() => window.game.aboard)); await sleep(300); await me.shot('aboard');
    await me.stick(0, 1); await sleep(2500); const v = (await b()).v; await me.shot('driving'); const h0 = (await b()).h; await me.stick(1, 0.7); await sleep(900); const h1 = (await b()).h; await me.stick(0, -1); await sleep(1500); await me.stick(null);
    check('ga và lái', v > 4 && h1 - h0 > 0.3, `${v.toFixed(1)} m/s, rẽ ${(h1 - h0).toFixed(2)} rad`);
    check('dừng được', await me.until(() => Math.abs(window.game.boat.speed) < 0.6, null, 8000));
    check('quăng từ thuyền', await me.cast(400)); await me.tap('.g-reel'); await sleep(300);
    // lái ra mép vịnh
    const t = Date.now(); while (Date.now() - t < 25000 && !(await G(() => !!document.querySelector('.g-pill:not(.g-no)') && /hải đồ/.test(document.querySelector('.g-tray').innerText)))) { const s = await b(), want = Math.atan2(s.x, -s.z), d = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h)); await me.stick(Math.max(-1, Math.min(1, d * 2)), 1); await sleep(80); }
    await me.stick(null); await me.tap('.g-pill', 'Mở hải đồ'); await sleep(400); check('hải đồ mở', await me.phase() === 'chart'); await me.shot('chart');
    await me.tap('.sea .isle', 'Băng'); check('dong buồm tới đảo khác', await me.until(() => window.game.phase === 'walk' && window.game.iso === 0 && window.game.save.isle === 'frost', null, 12000)); await me.shot('frost');
    // về lại bằng bản đồ, rồi lên và rời thuyền ngay ở cầu
    await me.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await me.shot('map'); await me.tap('.isle-bar .isle', 'Vịnh'); check('đi đảo từ bản đồ', await me.until(() => window.game.phase === 'walk' && window.game.iso === 0 && window.game.save.isle === 'bay', null, 12000));
    await me.walkTo(0, -20.5, 0.7); await me.walkTo(1, -20, 0.5, false); await me.tap('.g-pill', 'Lên thuyền'); await sleep(300); await me.tap('.g-pill', 'Lên cầu'); check('rời thuyền', !(await G(() => window.game.aboard)));
  },
  /** mọi màn, mở và đóng bằng chạm */
  async menus() {
    const me = await open({ save: RICH }), { G } = me, shut = async (what) => check(`${what}: đóng được`, await me.until(() => window.game.phase === 'walk', null, 3000));
    await me.tap('.g-top[aria-label="Sổ cá"]'); check('sổ cá mở', await me.phase() === 'book'); await me.tap('.album nav button', 'Huyền thoại'); await sleep(150); await me.tap('.album nav button', 'Tất cả'); await me.tap('.st:nth-child(7)'); check('chạm tem thì hiện chi tiết', await G(() => document.querySelector('.st:nth-child(7)').tabIndex === 0)); await me.tap('.album .btn', 'Đóng'); await shut('sổ cá');
    await me.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); check('bản đồ mở', await me.phase() === 'map'); await me.tap('.map-cap button'); await shut('bản đồ'); await me.until(() => window.game.iso === 0);
    await me.tap('.g-top[aria-label="Tạm dừng"]'); check('tạm dừng mở', await me.phase() === 'pause');
    const s0 = await G(() => window.game.save.settings.sens), r = await G(() => { const b = document.querySelector('[data-k=sens]').getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, w: b.width }; });
    await me.T.down(4, r.x + r.w * 0.42, r.y); for (let i = 1; i <= 6; i++) await me.T.move(4, r.x + r.w * (0.42 + i * 0.07), r.y); await me.T.up(4); await sleep(100); check('kéo thanh độ nhạy', (await G(() => window.game.save.settings.sens)) !== s0, `${s0} → ${await G(() => window.game.save.settings.sens)}`);
    await me.tap('.seg button', 'Thấp'); check('đổi đồ hoạ', await G(() => window.game.save.settings.quality) === 'low'); await me.tap('.main .btn', 'Cách chơi'); await sleep(150); await me.tap('.help .btn', 'Quay lại'); await me.tap('.main .btn', 'Câu tiếp'); await shut('tạm dừng');
    await me.walkTo(0, -7.6, 0.8); await me.walkTo(4.6, -6.6, 0.8); await me.tap('.g-pill', 'Mở sạp'); await sleep(300); check('sạp mở', await me.phase() === 'shop');
    for (const t of ['Cần câu', 'Mồi', 'Việc', 'Thuyền', 'Bán cá']) await me.tap('.shop nav button', t);
    await me.tap('.shop nav button', 'Mồi'); const b0 = await G(() => window.game.save.baits.shrimp); await me.tap('.baits .btn', 'Mua'); check('mua mồi', (await G(() => window.game.save.baits.shrimp)) === b0 + 5); await me.tap('.shop .btn', 'Đóng'); await shut('sạp');
    await me.walkTo(0, -4, 0.6); await me.walkTo(-1.8, -5.8, 0.5, false); await me.shot('meo'); await me.tap('.g-pill', 'mèo'); check('cho mèo ăn', (await G(() => window.game.save.bucket.length)) === RICH.bucket.length - 1);
    // đổi sang chuột rồi về chạm: chữ đổi theo
    await me.p.keyboard.press('ShiftLeft'); check('gõ phím thì gợi ý phím hiện lại', await G(() => /bản đồ/.test(document.querySelector('.hotkeys').innerText))); check('gõ phím thì nút chạm ẩn', await G(() => document.querySelector('.touch-layer').hidden && document.documentElement.dataset.input === 'mouse'));
    await me.T.tap(300, 150); await sleep(100); check('chạm lại thì nút hiện', await G(() => !document.querySelector('.touch-layer').hidden)); check('không lỡ quăng', await me.phase() === 'walk', await me.phase());
    await G(() => window.game.demo('tang', 24)); await me.until(() => document.querySelector('.catch .btn'), null, 6000); await sleep(400); await me.tap('.catch .btn', 'Thả về'); await shut('thẻ cá');
    // hai ngón trong trận: đọc đúng lệnh mà mô phỏng nhận được
    await G(() => { window.game.demo('tang', 24, 'escaped', 0, -36, 1800); const f = window.game.fight, step = f.step; window.got = []; f.step = (dt, i, c) => { window.got.push({ ...i }); return step(dt, i, c); }; });
    await me.hold(3, '.g-main'); await me.stick(0.75, -0.75); await sleep(500); await me.shot('hai-ngon'); await me.stick(-1, 0); await sleep(300); await me.stick(null); await me.T.up(3);
    const got = await G(() => window.got); check('hai ngón: cuốn, ghìm phải và hạ cần cùng lúc, hết cỡ', got.some((i) => i.reel && i.steer === 1 && i.lower)); check('ghìm trái hết cỡ, không hạ cần', got.some((i) => i.reel && i.steer === -1 && !i.lower)); await shut('trận');
    // về sảnh: save được ghi trước khi rời, và link nằm ở cả hai màn
    await me.tap('.g-top[aria-label="Tạm dừng"]'); await sleep(200); await G(() => { window.game.save.coins = 777; }); await me.tap('.main .home', 'Về sảnh'); await me.p.waitForURL((u) => u.pathname === '/'); check('tạm dừng → về sảnh, đã lưu', (await G((k) => JSON.parse(localStorage.getItem(k)).coins, KEY)) === 777);
    await me.p.goto(`http://localhost:${port}/fishing/?test`); await me.p.waitForFunction(() => document.title === 'ready' && !document.querySelector('#load')); await me.tap('.title .home', 'Về sảnh'); await me.p.waitForURL((u) => u.pathname === '/'); check('tiêu đề → về sảnh', true);
  },
  /** hai máy chơi chung chỉ bằng chạm: tạo phòng, chat, biểu cảm, đánh dấu, kéo cùng, vợt, tặng, thả mồi, phiếu, rời phòng */
  async duo() {
    const [A, B] = await pair(), [ga, gb] = [A.G, B.G];
    await say(A, 'Chào An nhé'); check('B thấy chat', await B.until(() => document.querySelector('.co-chat').innerText.includes('Chào An nhé'))); await B.shot('chat');
    await B.tap('.g-top[aria-label="Biểu cảm"]'); await B.shot('emotes'); await B.tap('.g-emotes .btn', 'Hoan hô'); check('A thấy biểu cảm', await A.until(() => document.querySelector('.co-chat').innerText.includes('Hoan hô')));
    await B.face(3, -40, -0.2); await B.tap('.g-pill', 'Đánh dấu'); check('đánh dấu xong vẫn chơi tiếp', await B.phase() === 'walk');
    // tặng
    const na = await ga(() => window.game.save.bucket.length), nb = await gb(() => window.game.save.bucket.length); await A.tap('.g-pill', 'Tặng'); check('tặng cá', await B.until((n) => window.game.save.bucket.length === n + 1, nb) && (await ga(() => window.game.save.bucket.length)) === na - 1);
    await A.face(0.5, -40, -0.3); await A.tap('.g-pill', 'Thả mồi chung'); check('thả mồi chung', await B.until(() => !!window.game.coop.shared.chum)); await A.shot('chum');
    // kéo cùng rồi vợt
    let landed = false;
    for (let i = 0; i < 3 && !landed; i++) {
      if (!(await A.hook())) break;
      check('B thấy nút Kéo cùng', await B.until(() => /Kéo cùng/.test(document.querySelector('.g-tray').innerText), null, 4000)); await B.shot('help-nut'); await B.tap('.g-pill', 'Kéo cùng'); check('B kéo cùng', await A.until(() => window.game.coop.mates[0].k === 'help', null, 3000));
      let held = false, scooped = false, n = 0;
      const r = await A.fight(async (s) => {
        const want = !['pull', 'dive', 'puff', 'jump', 'thrash'].includes(s.a) && s.t < 0.7; if (want !== held && !scooped) { held = want; if (want) await B.hold(3, '.g-main'); else await B.T.up(3); }
        if (++n === 12) { await A.shot('fight'); await B.shot('help'); }
        if (!scooped && await gb(() => /Vợt cá cho/.test(document.querySelector('.g-tray').innerText) || (window.game.coop.mates[0].f?.stamina < 0.35 && window.game.coop.mates[0].f?.dist < 5.5))) { scooped = true; await B.T.up(3); await B.tap('.g-pill', 'Thôi kéo'); if (await B.until(() => /Vợt cá/.test(document.querySelector('.g-tray').innerText), null, 1200)) { await B.shot('scoop'); await B.tap('.g-pill', 'Vợt'); } }
      });
      await B.T.up(3); check('hai ngón cùng lúc: cuốn và ghìm', r.seen.both > 0, JSON.stringify(r.seen)); console.log('  trận →', r.end, 'vợt', scooped);
      if (r.end === 'caught') { landed = true; await sleep(1200); check('B được chia cá', await B.until(() => document.body.innerText.includes('Bạn được chia'), null, 3000)); await B.shot('share'); await A.tap('.catch .btn', 'Bỏ vào xô'); } await sleep(600);
      if (await gb(() => /Thôi kéo/.test(document.querySelector('.g-tray').innerText))) await B.tap('.g-pill', 'Thôi kéo');
    }
    check('bắt được cá', landed);
    // phiếu đi đảo
    for (const yes of [false, true]) {
      await A.until(() => window.game.phase === 'walk' && window.game.iso === 0); await A.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await A.tap('.isle-bar .isle', 'Băng'); check('B thấy phiếu', await B.until(() => document.querySelector('.co-vote .btn')?.checkVisibility(), null, 3000)); await B.shot('vote');
      await B.tap('.co-vote .btn', yes ? 'Đồng ý' : 'Từ chối'); if (yes) check('đồng ý: cả hai sang đảo', (await Promise.all([A, B].map((m) => m.until(() => window.game.coop.shared.isle === 'frost' && window.game.phase === 'walk', null, 15000)))).every(Boolean)); else check('từ chối: phiếu huỷ', await A.until(() => !window.game.coop.shared.voyage, null, 5000));
    }
    await B.until(() => window.game.iso === 0); await B.tap('.g-top[aria-label="Tạm dừng"]'); await sleep(200); await B.shot('invite'); await B.tap('.co-invite .btn', 'Rời phòng'); check('rời phòng', await B.until(() => !window.game.coop.on));
  },
  /** việc chung cần giữ và cần dây: đào kho báu, nồi canh, thùng trôi */
  async jobs() {
    const [A, B] = await pair(), put = (m, x, z) => m.G(([x, z]) => { window.game.player.pos.set(x, 1, z); }, [x, z]);
    await put(A, 1.6, -4.4); await sleep(200); await A.face(2.4, -3.2); const n = await A.G(() => window.game.save.bucket.length); await A.tap('.g-pill', 'nồi canh'); check('góp nồi canh', await A.until((n) => window.game.save.bucket.length === n - 1, n)); await A.shot('pot');
    await say(A, '/viec chest'); await A.until(() => window.game.coop.shared.job?.k === 'chest'); const j = await A.G(() => window.game.coop.shared.job);
    await put(A, j.x + 0.5, j.z); await put(B, j.x - 0.5, j.z); await sleep(400); const c = await A.G(() => window.game.save.coins);
    await A.hold(3, '.g-pill', 'Giữ để đào'); await B.hold(3, '.g-pill', 'Giữ để đào'); await sleep(900); await A.shot('dig'); check('cả hai đang đào', await A.G(() => window.game.coop.shared.job?.on) === 2); check('đào xong kho báu', await A.until((c) => window.game.save.coins > c, c, 8000)); await A.T.up(3); await B.T.up(3);
  },
  /** thùng hàng trôi: hai người mắc dây, giữ nút Cuốn, thả lúc sóng giật */
  async crate() {
    const [A, B] = await pair(), put = (m, x, z) => m.G(([x, z]) => { window.game.player.pos.set(x, 1, z); }, [x, z]);
    await say(A, '/viec crate'); await A.until(() => window.game.coop.shared.job?.k === 'crate');
    for (const [m, x] of [[A, -0.6], [B, 0.6]]) { await put(m, x, -26.4); await sleep(200); for (let i = 0; i < 5 && await m.phase() !== 'giant'; i++) { const q = await m.G(() => { const j = window.game.coop.shared.job, P = window.game.player.pos; return j && { x: j.x, z: j.z, d: Math.hypot(j.x - P.x, j.z - P.z) }; }); if (!q) break; await m.face(q.x, q.z); await m.cast(Math.round(1150 * Math.max(0.05, Math.min(1, (q.d - 3) / 12)) ** (1 / 1.1))); if (!(await m.until(() => window.game.phase === 'giant', null, 2500)) && await m.phase() === 'wait') await m.tap('.g-reel'); } check('mắc dây vào thùng', await m.phase() === 'giant'); }
    const c2 = await A.G(() => window.game.save.coins), t = Date.now(), held = [false, false]; let snapped = false;
    while (Date.now() - t < 60000 && (await A.G(() => window.game.coop.shared.job?.k)) === 'crate') { const j = await A.G(() => window.game.coop.shared.job), want = j && !j.surge && !(j.warn > 0.6) && j.lines.every((l) => l.tension < 0.75); for (const [i, m] of [A, B].entries()) if (want !== held[i]) { held[i] = want; if (want) { if (await m.phase() === 'giant') await m.hold(3, '.g-main'); } else await m.T.up(3); } if (!snapped && Date.now() - t > 1500) { snapped = true; await A.shot('crate'); } await sleep(40); }
    await A.T.up(3); await B.T.up(3); check('kéo được thùng', await A.until((c) => window.game.save.coins > c, c2, 3000));
  },
  /** quét chồng lấn mọi màn một người */
  async fit() {
    const T = await open({ title: true, save: RICH }); await fit(T, '01-title'); await T.p.close();
    const N = await open(); await fit(N, '02-tutor'); await N.p.close();
    const me = await open({ save: RICH }), { G } = me, at = (x, z, yaw = 0, pitch = -0.15) => G(([x, z, yaw, pitch]) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = yaw; P.pitch = pitch; }, [x, z, yaw, pitch]);
    await fit(me, '03-walk'); await at(0.9, -20, -1.2, -0.3); await fit(me, '04-near-boat');
    await at(0, -26.4); await fit(me, '05-charge', SIZES, async () => { await me.T.up(3); await me.until(() => ['wait', 'walk'].includes(window.game.phase)); if (await me.phase() === 'wait') await me.tap('.g-reel'); await sleep(150); await me.hold(3, '.g-main'); await sleep(350); }); await me.T.up(3); await me.until(() => window.game.phase === 'wait'); await fit(me, '06-wait'); if (await me.phase() === 'wait') await me.tap('.g-reel'); await me.until(() => window.game.phase === 'walk');
  },
  /** trận kéo cá và thẻ cá */
  async fitfight() {
    const me = await open({ save: RICH }), { G } = me;
    // trận dựng sẵn; mỗi cỡ một trận mới, có cả lời mách lần đầu
    const battle = (sp, cm) => async () => { await G(([sp, cm]) => { window.game.save.taught = []; window.game.demo(sp, cm, 'escaped', 0, -36, 2500); }, [sp, cm]); await me.hold(3, '.g-main'); await sleep(1100); };
    const calm = async () => { await me.T.up(3); await me.until(() => window.game.phase === 'walk', null, 5000); };
    await fit(me, '07-fight', SIZES, async (s) => { await calm(); await battle('snapper', 40)(s); }); await fit(me, '08-legend', SIZES, async (s) => { await calm(); await battle('kingSword', 300)(s); }); await calm();
    await G(() => window.game.demo('snapper', 40)); await me.until(() => document.querySelector('.catch .btn'), null, 6000); await sleep(1300); await fit(me, '09-catch'); await me.tap('.catch .btn', 'Bỏ vào xô'); await sleep(900);
    await G(() => window.game.demo('kingSword', 300)); await me.until(() => document.querySelector('.catch .btn'), null, 8000); await sleep(1500); await fit(me, '10-catch-legend'); await me.tap('.catch .btn', 'Bỏ vào xô'); await sleep(900);
  },
  async fitmenu() {
    const me = await open({ save: RICH }), { G } = me, at = (x, z, yaw = 0, pitch = -0.15) => G(([x, z, yaw, pitch]) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = yaw; P.pitch = pitch; }, [x, z, yaw, pitch]);
    await at(4.4, -7.6, -0.5); await sleep(200); await fit(me, '11-near-shop'); await me.tap('.g-pill', 'Mở sạp'); await sleep(300);
    for (const [i, t] of ['Bán cá', 'Cần câu', 'Mồi', 'Việc', 'Thuyền'].entries()) { await me.tap('.shop nav button', t); await fit(me, `12-shop-${i + 1}`); } await me.tap('.shop .btn', 'Đóng'); await sleep(200);
    await me.tap('.g-top[aria-label="Sổ cá"]'); await sleep(200); await fit(me, '13-book'); await me.tap('.album nav button', 'Huyền thoại'); await fit(me, '14-book-legend'); await me.tap('.album .btn', 'Đóng');
    await me.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await fit(me, '15-map'); await me.tap('.map-cap button'); await me.until(() => window.game.iso === 0);
    await me.tap('.g-top[aria-label="Tạm dừng"]'); await sleep(200); await fit(me, '16-pause'); await me.tap('.main .link'); await fit(me, '17-reset'); await me.tap('.confirm .btn', 'Thôi'); await me.tap('.main .btn', 'Cách chơi'); await sleep(150); await fit(me, '18-help'); await me.tap('.help .btn', 'Quay lại'); await me.tap('.main .btn', 'Câu tiếp');
    await at(0.9, -20); await sleep(200); await me.tap('.g-pill', 'Lên thuyền'); await sleep(400); await fit(me, '19-aboard');
    await G(() => Object.assign(window.game.boat, { x: 0, z: -60, speed: 0, heading: 0 })); await sleep(300); await fit(me, '20-edge'); await me.tap('.g-pill', 'Mở hải đồ'); await sleep(300); await fit(me, '21-chart'); await me.p.close();
    const E = await open({ save: stock({ ...RICH, log: Object.fromEntries(['kingSword', 'ghostShark', 'fireAngler', 'starManta', 'tang'].map((k) => [k, { n: 1, bestCm: 200 }])) }) }); await E.G(() => window.game.demo('tang', 24)); await E.until(() => document.querySelector('.catch .btn'), null, 6000); await sleep(300); await E.tap('.catch .btn', 'Bỏ vào xô'); await sleep(3200); check('đoạn kết', await E.phase() === 'ending'); await fit(E, '22-ending'); await E.tap('.scroll .btn', 'Câu tiếp'); check('đóng đoạn kết', await E.phase() === 'walk'); await E.p.close();
  },
  /** quét chồng lấn lúc chơi chung: sảnh, HUD, từng việc chung, mực, phiếu, chat */
  async fitduo() {
    const L = await open({ title: true }); await L.tap('.t-btns .btn', 'Chơi cùng'); await sleep(900); await fit(L, '30-lobby'); await L.tap('.co-lobby .btn', 'Đóng'); check('đóng sảnh', await L.G(() => !document.querySelector('.co-lobby:not(.off)'))); await L.p.close();
    const [A, B] = await pair(), put = (m, x, z, yaw = 0, pitch = -0.3) => m.G(([x, z, yaw, pitch]) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = yaw; P.pitch = pitch; }, [x, z, yaw, pitch]);
    await put(A, -0.6, -26.4); await put(B, 0.6, -26.4); await sleep(400); await fit(A, '31-hud'); await A.tap('.g-top[aria-label="Biểu cảm"]'); await fit(A, '32-emotes'); await A.tap('.g-top[aria-label="Biểu cảm"]');
    await say(B, 'Qua đây câu với tớ, chỗ này nhiều cá lắm nè'); await say(B, 'Nhanh lên'); await sleep(300); await fit(A, '33-chat'); await A.tap('.g-top[aria-label="Chat"]'); await fit(A, '34-typing'); await A.tap('.co-chat .btn', 'Đóng'); check('đóng ô chat', await A.G(() => !document.querySelector('.co-chat.typing')));
    for (const k of ['rush', 'relay', 'crate', 'ring', 'chest']) { await say(B, `/viec ${k}`); check(`việc ${k}`, await A.until((k) => window.game.coop.shared.job?.k === k, k, 4000)); await sleep(500); if (k === 'chest') { const j = await A.G(() => window.game.coop.shared.job); await put(A, j.x + 0.5, j.z); await sleep(300); } await fit(A, `35-${k}`); }
  },
  async fitsea() {
    const [A, B] = await pair(), put = (m, x, z, yaw = 0, pitch = -0.3) => m.G(([x, z, yaw, pitch]) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = yaw; P.pitch = pitch; }, [x, z, yaw, pitch]);
    await put(A, -0.6, -26.4); await put(B, 0.6, -26.4);
    // đang kéo cá trong lúc có việc chung, rồi bạn đứng xem và kéo cùng
    await say(B, '/viec rush'); await sleep(300);
    if (check('A mắc cá', await A.hook())) { const sz = SIZES[0]; await A.hold(3, '.g-main'); await fit(A, '36-fight-job', [sz]); await fit(B, '37-near-fight', [sz]); if (await B.tap('.g-pill', 'Kéo cùng')) { await sleep(300); await fit(B, '38-help', [sz, SIZES[3]]); await B.tap('.g-pill', 'Thôi kéo'); } await A.T.up(3); await A.fight(); if (await A.phase() === 'caught') { await A.until(() => document.querySelector('.catch .btn')); await sleep(400); await A.tap('.catch .btn', 'Bỏ vào xô'); await sleep(800); } }
    await B.until(() => window.game.phase === 'walk'); await B.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await B.tap('.isle-bar .isle', 'Băng'); await sleep(300); await fit(A, '39-vote'); await A.tap('.co-vote .btn', 'Từ chối'); await sleep(300);
  },
  /** quét chồng lấn lúc có mực, và lời mời trong bảng tạm dừng */
  async fitsquid() {
    const [A, B] = await pair();
    await say(B, '/muc'); check('mực lên', await A.until(() => !!window.game.coop.shared.giant, null, 8000)); await sleep(2500); await fit(A, '40-squid');
    for (let i = 0; i < 6 && await A.phase() !== 'giant'; i++) { await A.face(0, -38); await A.cast(650 + i * 60); if (!(await A.until(() => window.game.phase === 'giant', null, 2500)) && await A.phase() === 'wait') await A.tap('.g-reel'); }
    if (check('mắc dây vào mực', await A.phase() === 'giant')) { await fit(A, '41-squid-line'); await A.tap('.g-reel', 'Thu dây'); check('bỏ dây mực', await A.phase() === 'walk'); }
    await A.until(() => window.game.phase === 'walk'); await A.tap('.g-top[aria-label="Tạm dừng"]'); await sleep(200); await fit(A, '42-invite');
  },
};
/** Hai máy vào chung một phòng, chỉ bằng chạm và link mời. */
async function pair() {
  const save = stock({ ...RICH, coins: 100 }), A = await open({ save, name: 'Bảo Ngọc', title: true });
  await A.tap('.t-btns .btn', 'Chơi cùng'); await A.until(() => !document.querySelector('[data-a=create]').disabled); await A.tap('.co-lobby .btn', 'Tạo phòng'); await A.until(() => window.game.coop.on);
  const B = await open({ save, name: 'An', query: `&room=${await A.G(() => window.game.coop.room.code)}` });
  await Promise.all([A, B].map((m) => m.until(() => window.game.coop.on && window.game.phase === 'walk' && window.game.iso === 0, null, 15000))); await A.until(() => window.game.coop.mates.length === 1);
  await sleep(300); return [A, B];
}
/** Chat bằng nút: gõ chữ là việc duy nhất phải qua bàn phím ảo. */
async function say(m, text) { await m.tap('.g-top[aria-label="Chat"]'); await m.p.keyboard.insertText(text); await m.tap('.co-chat .btn', 'Gửi'); await sleep(150); }

try { await scenes[scene](); } catch (e) { check('kịch bản chạy hết', false, e.stack?.slice(0, 500)); }
check('không lỗi trong trang', !errs.length, [...new Set(errs)].join('\n'));
console.log(fail ? `${fail} mục hỏng` : 'đạt hết', `${(performance.now() / 1000).toFixed(0)} giây`); await browser.close(); process.exit(fail ? 1 : 0);
