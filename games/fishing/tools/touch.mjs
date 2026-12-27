// Người chơi máy trên điện thoại cầm ngang: chỉ chạm (nhiều ngón), giả lập iPhone nên không có khoá chuột và toàn màn hình.
// ENGINE=webkit: chạy bằng WebKit. WebKit không có CDP: chạm nhanh vẫn là chạm thật, giữ và kéo thì phát PointerEvent trong trang.
// node tools/touch.mjs <tutor|boat|menus|duo|jobs|crate|fit|fitfight|fitmenu|fitduo|fitsea|fitsquid|ride|crowd|votefight> [cổng]   Ảnh ra shots/touch/ (webkit: shots/touch-webkit/). Thoát mã 1 nếu có mục ✗.
import fs from 'node:fs';
import { chromium, devices, webkit } from 'playwright-core';

const [scene = 'tutor', port = '5201'] = process.argv.slice(2), WK = process.env.ENGINE === 'webkit', dir = WK ? 'shots/touch-webkit' : 'shots/touch', KEY = 'vinh-hoang-hon';
fs.mkdirSync(dir, { recursive: true });
/** cỡ màn, và phần tai thỏ hai bên, thanh gạt dưới */
const SIZES = [[568, 320, 0, 0], [667, 375, 0, 0], [750, 340, 47, 21], [863, 360, 59, 21]];
const browser = WK ? await webkit.launch() : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = []; let fail = 0;
const check = (name, ok, v = '') => { console.log(ok ? '✓' : '✗', name, v); if (!ok) fail++; return ok; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stock = (o = {}) => ({ v: 3, tutored: true, coins: 0, ...o });
const fish = (species, value = 12) => ({ species, cm: 15, kg: 0.1, value });

/** cá đang cắn mồi của mình; chạy trong trang */
const biting = () => { const g = window.game, c = g.coop; return g.school.agents.some((a) => a.state === 'bite' && (!c.on || a.by === c.id)); };
async function open({ save = null, name = 'An', query = '', start = SIZES[2], title = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: start[0], height: start[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...(WK && { userAgent: devices['iPhone 14 landscape'].userAgent }) }), p = await ctx.newPage(), cdp = WK ? null : await ctx.newCDPSession(p), link = { edit: null, send: null };
  await ctx.addInitScript(([save, name, KEY]) => {
    delete Element.prototype.requestPointerLock; delete Element.prototype.requestFullscreen;
    if (!localStorage.getItem('hub.profile')) localStorage.setItem('hub.profile', JSON.stringify({ name, skin: name.length % 5 }));
    if (save && !localStorage.getItem(KEY)) localStorage.setItem(KEY, save);
  }, [save && JSON.stringify(save), name, KEY]);
  p.on('pageerror', (e) => errs.push(`${name}: ${e.stack?.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|Failed to load/.test(m.text())) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  p.setDefaultTimeout(8000);

  // Chen vào giữa trang và server: dựng được tình huống hiếm một cách tất định
  await p.routeWebSocket(/\/ws\//, (ws) => { const srv = ws.connectToServer(); link.send = (m) => ws.send(JSON.stringify(m)); srv.onMessage((d) => { if (!link.edit) return ws.send(d); const m = JSON.parse(d); link.edit(m); ws.send(JSON.stringify(m)); }); });

  // ─── ngón tay ───
  const pts = new Map();
  /** WebKit: phát sự kiện con trỏ cho đúng phần tử đã nhận ngón lúc đặt xuống, như trình duyệt làm */
  const fake = (type, id, x, y) => p.evaluate(([type, id, x, y]) => {
    const map = (window.fingers ??= new Map()); if (type === 'pointerdown') map.set(id, document.elementFromPoint(x, y));
    map.get(id)?.dispatchEvent(new PointerEvent(type, { pointerId: 100 + id, pointerType: 'touch', isPrimary: map.size === 1, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true })); if (type === 'pointerup') map.delete(id);
  }, [type, id, x, y]);
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts].map(([id, q]) => ({ id, ...q })) });
  const T = {
    async down(id, x, y) { pts.set(id, { x, y }); await (WK ? fake('pointerdown', id, x, y) : send('touchStart')); },
    async move(id, x, y) { pts.set(id, { x, y }); await (WK ? fake('pointermove', id, x, y) : send('touchMove')); },
    async up(id) { const q = pts.get(id); if (!pts.delete(id)) return; if (WK) return fake('pointerup', id, q.x, q.y); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, ...q }] }); } /* CDP: touchEnd nêu ngón vừa nhấc, các ngón khác vẫn giữ */,
    async tap(x, y) { if (WK) { await p.touchscreen.tap(x, y); return sleep(120); } await T.down(9, x, y); await sleep(50); await T.up(9); await sleep(120); },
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
  /** Trạng thái vừa đổi thì nút hiện ở khung kế tiếp: đợi tối đa một giây. */
  const find = async (sel, text) => { const t = Date.now(); let q; while (!(q = await at(sel, text))?.ok && Date.now() - t < 1000) await sleep(40); return q; };
  const tap = async (sel, text) => { const q = await find(sel, text); if (!q || !q.ok) { check(`chạm được ${sel} ${text ?? ''}`, false, JSON.stringify(q)); return false; } await T.tap(q.x, q.y); return true; };
  const hold = async (id, sel, text) => { const q = await find(sel, text); if (!q?.ok) { check(`giữ được ${sel} ${text ?? ''}`, false, JSON.stringify(q)); return false; } await T.down(id, q.x, q.y); return true; };
  /** Cần ảo: đặt ngón rồi đẩy, đơn vị -1..1, y dương = lên. */
  let on = false;
  const stick = async (x, y) => {
    const q = await G(() => { const r = document.querySelector('.g-stick').getBoundingClientRect(); return { x: r.left + r.width * 0.45, y: r.top + r.height * 0.55 }; });
    if (x === null) { on = false; return T.up(2); }
    if (!on) { on = true; await T.down(2, q.x, q.y); }
    await T.move(2, q.x + x * 50, q.y - y * 50);
  };
  const shot = (n) => p.screenshot({ path: `${dir}/${scene}-${n}.png` });
  const size = async ([w, h, side, low]) => { await p.setViewportSize({ width: w, height: h }); if (WK) await p.evaluate(([side, low]) => { const s = document.documentElement.style; s.setProperty('--safe-l', `${side}px`); s.setProperty('--safe-r', `${side}px`); s.setProperty('--safe-b', `${low}px`); }, [side, low]); else await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: side, right: side, bottom: low, top: 0 } }); await sleep(220); };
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
  /** Ngắm con cá gần nhất bằng vuốt, quăng, chờ cắn, giật. Cá kiếm quá sức người chơi máy nên bỏ, nhưng không tính là một lần hụt: một con hay quanh quẩn đớp lại 5, 6 lần liền. */
  const hook = async (tries = 5) => {
    for (let i = 0, end = Date.now() + 90000; i < tries && Date.now() < end; i++) {
      const f = await G(() => { const g = window.game, P = g.player.pos; const f = g.school.agents.filter((a) => a.state === 'wander' && a.species !== 'swordfish' && a.z < P.z - 2).map((a) => ({ x: a.x, z: a.z, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 4 && o.d < 14).sort((a, b) => a.d - b.d)[0]; return f ?? { x: P.x, z: P.z - 9, d: 9 }; });
      await face(f.x, f.z); if (!(await cast(Math.round(1150 * Math.max(0.05, Math.min(1, (f.d - 3) / 12)))))) continue;
      if (!(await until(biting, null, 22000))) { await tap('.g-reel'); await sleep(400); continue; }
      if (await G(() => { const g = window.game, c = g.coop; return g.school.agents.some((a) => a.state === 'bite' && a.species === 'swordfish' && (!c.on || a.by === c.id)); })) { i--; await tap('.g-reel'); await sleep(500); continue; }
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
      await each(s, held); await sleep(30);
    }
    await stick(null); await T.up(3); await sleep(100);
    return { end: await phase(), seen };
  };
  await size(start);
  await p.goto(`http://localhost:${port}/fishing/?test${query}`); await p.waitForFunction(() => document.title === 'ready' && !document.querySelector('#load'), null, { timeout: 40000 }); if (WK) await size(start);
  const me = { p, link, G, T, tap, hold, stick, shot, size, face, walkTo, cast, hook, fight, until, phase, at, view };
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

/** Mọi chữ lớn game có thể hô, lấy thẳng từ dữ liệu nên thêm việc, trùm hay cá huyền thoại mới là tự được xét. */
const shoutList = async () => {
  const c = await import('/games/fishing/shared/coop.ts'), { SPECIES } = await import('/games/fishing/src/sim/data.ts'), up = (s) => s.toLocaleUpperCase('vi');
  return [...Object.values(c.JOBS).map((j) => [up(j.name), 'good']), ...Object.values(c.GIANTS).map((g) => [`${up(g.name)}!`, 'good']), ...c.RANKS.map(([, n]) => [up(n), 'good']), ...Object.values(SPECIES).filter((s) => s.legend).map((s) => [up(s.name), 'good']),
    ['NÓ NỔI GIẬN!', 'good'], ['CHẠM NÚT GIẬT!', 'good'], ['ĐỨT DÂY!', 'bad'], ['SỔNG MẤT!', 'bad'], ['HỤT RỒI!', 'soft']];
};
/** Hô từng chữ rồi dừng hoạt ảnh ở lúc to nhất và lúc đứng yên: chữ phải nằm trọn trong vùng an toàn, không chạm khối nào hay chữ nào khác trên trang, không bị gì vẽ đè. Chỉ được ẩn khi có bảng đang che. */
const measureShouts = async ([BLOCKS, list, sel]) => {
  const e = document.querySelector(sel), bad = [], frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); let small = 99, big = 0, hidden = 0;
  const PANEL = '.sheet, .album, .sea, .scroll, .ledger';
  /** mọi chữ đang thấy trên trang, cắt theo khung cuộn */
  const texts = () => { const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const n = walk.currentNode, q = n.parentElement; if (!n.data.trim() || e.contains(n) || !q.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(), pad = b.height * 0.12 /* hộp dòng của phông cao hơn nét chữ */, c = { l: b.left, t: b.top + pad, r: b.right, b: b.bottom - pad }; for (let o = q; o && o !== document.body; o = o.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(o).overflow)) { const k = o.getBoundingClientRect(); c.l = Math.max(c.l, k.left); c.t = Math.max(c.t, k.top); c.r = Math.min(c.r, k.right); c.b = Math.min(c.b, k.bottom); } if (c.r - c.l > 1 && c.b - c.t > 1) out.push([n.data.trim().slice(0, 20), c]); } return out; };
  const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;inset:var(--safe)'; document.body.append(probe); const safe = probe.getBoundingClientRect(); probe.remove();
  const solid = (q) => { const s = getComputedStyle(q); return s.visibility !== 'hidden' && (!/, 0\)$|transparent/.test(s.backgroundColor) || q.closest('svg')); };
  for (const [text, tone] of list) {
    if (tone) { window.game.ui.shout(text, tone); for (const a of e.getAnimations({ subtree: true })) a.pause(); } await frame(); // dừng ngay, máy có khựng thì chữ cũng chưa tan
    // khối khác vừa đổi cỡ (hiệu lệnh, đồng hồ) thì chữ xếp lại sau chừng 150 ms: chỗ nào còn đè sau đó mới là lỗi
    const old = bad.length; for (let round = 0; round < 2; round++) { if (round) { if (bad.length === old) break; bad.length = old; await new Promise((r) => setTimeout(r, 220)); }
    for (const k of tone ? [0.22, 0.5, 0.75] : [1]) {
      if (tone) for (const a of e.getAnimations({ subtree: true })) { a.pause(); a.currentTime = k * (tone === 'bad' ? 1200 : tone === 'soft' ? 650 : 900); }
      if (getComputedStyle(e).visibility === 'hidden') { hidden++; if (![...document.querySelectorAll(PANEL)].some((q) => q.checkVisibility())) bad.push(`ẩn mất dù không có bảng: “${text}”`); break; }
      const range = document.createRange(); range.selectNodeContents(e); const x = tone ? range.getBoundingClientRect() : e.getBoundingClientRect(), y = e.getBoundingClientRect(), r = { l: x.left, r: x.right, t: y.top, b: y.bottom };
      const px = parseFloat(getComputedStyle(e.querySelector('b') ?? e).fontSize), at = `“${text}” lúc ${k}`; small = Math.min(small, px); big = Math.max(big, px);
      if (r.r - r.l < 20) { bad.push(`không hiện: ${at}`); continue; }
      if (r.l < safe.left - 1 || r.r > safe.right + 1 || r.t < safe.top - 1 || r.b > safe.bottom + 1) bad.push(`tràn: ${at} [${[r.l, r.t, r.r, r.b].map(Math.round)}]`);
      const seen = [...new Set(BLOCKS.flatMap((s) => [...document.querySelectorAll(s)]))].filter((q) => q !== e && !q.contains(e) && !e.contains(q) && q.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      for (const [t, c] of texts()) { const w = Math.min(r.r, c.r) - Math.max(r.l, c.l), h = Math.min(r.b, c.b) - Math.max(r.t, c.t); if (w > 2 && h > 2) bad.push(`đè chữ: ${at} × “${t}” (${Math.round(w)}x${Math.round(h)})`); }
      for (const q of seen) { const b = q.getBoundingClientRect(), w = Math.min(r.r, b.right) - Math.max(r.l, b.left), h = Math.min(r.b, b.bottom) - Math.max(r.t, b.top); if (w > 2 && h > 2) bad.push(`đè: ${at} × ${q.className || q.tagName}“${(q.innerText ?? '').replace(/\s+/g, ' ').slice(0, 20)}” (${Math.round(w)}x${Math.round(h)})`); }
      const all = document.createElement('style'); all.textContent = '* { pointer-events: auto !important; }'; document.head.append(all);
      for (const u of [0.06, 0.28, 0.5, 0.72, 0.94]) { const over = document.elementsFromPoint(r.l + (r.r - r.l) * u, (r.t + r.b) / 2), i = over.findIndex((q) => e.contains(q)), top = over.slice(0, Math.max(0, i)).find(solid); if (top) bad.push(`bị che: ${at} bởi ${top.className?.baseVal ?? top.className}`); }
      all.remove();
    } }
  }
  return { bad: [...new Set(bad)], small, big, hidden };
};
/** Xét mọi chữ lớn ở bốn cỡ màn. full: bảng này có thể phủ kín màn nên được ẩn chữ, còn lại thì chữ nào cũng phải hiện. sel khác .shout thì xét đúng phần tử đang hiện (bảng tên đảo). */
async function shouts(me, name, { sizes = SIZES, redo = null, sel = '.shout', full = false } = {}) {
  const list = sel === '.shout' ? await me.G(shoutList) : [['bảng đảo', '']], long = list.toSorted((a, b) => b[0].length - a[0].length)[0];
  for (const s of sizes) {
    await me.size(s); if (redo) await redo(s); await sleep(250);
    const { bad, small, big, hidden } = await me.G(measureShouts, [[...BLOCKS, '.luck', '.charge', '.isle-banner', '.modal:not(.off) button', '.shout', '.scroll'], list, sel]);
    if (hidden && !full) bad.push(`còn chỗ mà ẩn ${hidden} chữ`);
    if (small < 18) bad.push(`chữ nhỏ quá: ${small.toFixed(1)}px`);
    if (sel === '.shout') await me.G(async ([[text, tone]]) => { window.game.ui.shout(text, tone); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); for (const a of document.querySelector('.shout').getAnimations()) { a.pause(); a.currentTime = 450; } }, [long]);
    await me.shot(`${name}-${s[0]}`); check(`${name} ${s[0]}x${s[1]}: ${list.length} chữ, ${hidden === list.length ? 'ẩn cả vì bảng phủ kín' : `cỡ ${small.toFixed(0)}-${big.toFixed(0)}px${hidden ? `, ẩn ${hidden}` : ''}`}`, !bad.length, bad.length ? `${bad.length} chỗ\n    ${bad.slice(0, 6).join('\n    ')}` : '');
    await me.G(() => { for (const a of document.querySelector('.shout').getAnimations({ subtree: true })) a.finish(); });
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
      if (ph === 'wait') {
        // cố tình giật lúc cá mới rỉa: lời nhắc phải đổi ngay trong cùng bước, không đóng dấu ĐẠT
        if (!ids.includes('sớm') && await me.until(() => window.game.school.agents.some((a) => a.state === 'nibble' || a.state === 'approach'), null, 15000)) {
          const n0 = await G(() => window.game.tutor.step.n); await me.tap('.g-main'); const said = await me.until(() => /Sớm quá/.test(document.querySelector('.tutor p').innerText), null, 1500), s = await G(() => ({ n: window.game.tutor.step.n, stamp: getComputedStyle(document.querySelector('.tutor .stamped')).animationName }));
          if (said) { ids.push('sớm'); check('giật sớm: lời nhắc hiện ở cùng bước, không có dấu ĐẠT', s.n === n0 && s.stamp === 'none', JSON.stringify(s)); await me.shot('giat-som'); }
        } else if (await me.until(biting, null, 20000)) { await sleep(100); await me.tap('.g-main'); await me.until(() => window.game.phase === 'fight', null, 800); }
        continue;
      }
      if (ph === 'fight') { const r = await me.fight(); console.log('  trận →', r.end, JSON.stringify(r.seen)); await sleep(1100); continue; }
      if (ph === 'caught') { await me.until(() => document.querySelector('.catch .btn')); await sleep(300); await me.tap('.catch .btn', 'Bỏ vào xô'); await sleep(900); continue; }
      if (ph === 'shop') { await me.tap('.shop .btn', 'Bán hết'); await sleep(400); await me.shot('ban'); await me.tap('.shop .btn', 'Đóng'); await sleep(300); continue; }
      if (st.id === 'shop' && ph === 'walk') { if (await G(() => window.game.player.pos.z < -9)) await me.walkTo(0, -7.6, 0.8); await me.walkTo(4.6, -6.6, 0.8); await me.shot('gan-sap'); await me.tap('.g-pill', 'Mở sạp'); await sleep(500); continue; }
      if (ph === 'walk') { if (await G(() => window.game.player.pos.z > -24)) await me.walkTo(0, -26.6, 0.8); if (ids.includes('sớm')) await me.hook(1); else { const f = await G(() => { const g = window.game, P = g.player.pos; return g.school.agents.filter((a) => a.state === 'wander' && a.z < P.z - 2).map((a) => ({ x: a.x, z: a.z, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 4 && o.d < 14).sort((a, b) => a.d - b.d)[0]; }); if (f) { await me.face(f.x, f.z); await me.cast(Math.round(1150 * Math.max(0.05, Math.min(1, (f.d - 3) / 12)))); } } continue; }
      await sleep(100);
    }
    check('đã thử giật sớm', ids.includes('sớm')); check('đi hết hướng dẫn', await G(() => window.game.save.tutored && !window.game.tutor.step), ids.join(' → '));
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
    // ngón trái đang giữ cần ảo thì ngón phải vẫn bấm được ô mồi và hàng nút trên
    await me.stick(0, 0.4); await me.tap('.key[data-b=shrimp]'); check('đang đi vẫn đổi được mồi', await G(() => window.game.save.bait) === 'shrimp'); await me.tap('.g-top[aria-label="Tạm dừng"]'); check('đang đi vẫn tạm dừng được', await me.phase() === 'pause'); await me.stick(null); await me.tap('.main .btn', 'Câu tiếp'); await shut('tạm dừng'); await sleep(200);
    await me.tap('.g-top[aria-label="Sổ cá"]'); check('sổ cá mở', await me.phase() === 'book'); await me.tap('.album nav button', 'Huyền thoại'); await sleep(150); await me.tap('.album nav button', 'Tất cả'); await me.tap('.st:nth-child(7)'); check('chạm tem thì hiện chi tiết', await G(() => document.querySelector('.st:nth-child(7)').tabIndex === 0)); await me.tap('.album .btn', 'Đóng'); await shut('sổ cá');
    await me.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); check('bản đồ mở', await me.phase() === 'map'); await me.tap('.map-cap button'); await shut('bản đồ'); await me.until(() => window.game.iso === 0);
    await me.tap('.g-top[aria-label="Tạm dừng"]'); check('tạm dừng mở', await me.phase() === 'pause');
    const s0 = await G(() => window.game.save.settings.sens), r = await G(() => { const b = document.querySelector('[data-k=sens]').getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, w: b.width }; });
    if (WK) await me.T.tap(r.x + r.w * 0.8, r.y); else { await me.T.down(4, r.x + r.w * 0.42, r.y); for (let i = 1; i <= 6; i++) await me.T.move(4, r.x + r.w * (0.42 + i * 0.07), r.y); await me.T.up(4); } await sleep(100); check('kéo thanh độ nhạy', (await G(() => window.game.save.settings.sens)) !== s0, `${s0} → ${await G(() => window.game.save.settings.sens)}`);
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
    // trận hết lúc ngón còn đẩy cần để ghìm: không được trôi khỏi chỗ đứng (từng trôi 2,8 m, bạn hết với tới để kéo cùng); nhả rồi đẩy lại thì đi
    const stand = () => ga(() => window.game.player.pos.toArray()), s0 = await stand(), gone = async () => { const s = await stand(); return Math.hypot(s[0] - s0[0], s[2] - s0[2]); };
    await ga(() => window.game.demo('tang', 20, 'escaped')); await A.stick(1, 0); await A.until(() => window.game.phase === 'walk'); await sleep(600); const slid = await gone(); check('hết trận còn đẩy cần thì đứng yên', slid < 0.1, `${slid.toFixed(2)} m`);
    await A.stick(null); await sleep(100); await A.stick(1, 0); await sleep(400); await A.stick(null); check('nhả cần rồi đẩy lại thì đi', await gone() > 0.3); await ga(([x, y, z]) => { window.game.player.pos.set(x, y, z); }, s0);
    // kéo cùng rồi vợt
    // server chia cá cho ai thì đọc ở gói tin tới máy B: giúp chưa đủ lâu thì không được chia, thử trận khác
    let landed = false, cut = null; const idB = await gb(() => window.game.coop.id); B.link.edit = (m) => { for (const e of m.t === 'ev' ? m.l : []) if (e.e === 'landed') cut = e.share.includes(idB); };
    for (let i = 0; i < 4 && !landed; i++) {
      cut = null; if (await B.phase() === 'wait') await B.tap('.g-reel'); await B.until(() => window.game.phase === 'walk'); // trận hết đúng lúc đang nhấn Cuốn thì nút đó thành Quăng
      if (!i) check('B cũng đang thả câu', await B.cast());
      if (!(await A.hook())) break;
      if (!i) { check('đang thả câu vẫn thấy nút Kéo cùng', await B.phase() === 'wait' && await B.until(() => /Kéo cùng/.test(document.querySelector('.g-tray').innerText), null, 4000)); await B.shot('help-cho'); await B.tap('.g-pill', 'Kéo cùng'); check('thu dây rồi qua kéo cùng', await A.until(() => window.game.coop.mates[0].k === 'help' && !window.game.coop.mates[0].lure, null, 3000)); await B.tap('.g-pill', 'Thôi kéo'); }
      check('B thấy nút Kéo cùng', await B.until(() => /Kéo cùng/.test(document.querySelector('.g-tray').innerText), null, 4000)); await B.shot('help-nut'); await B.tap('.g-pill', 'Kéo cùng'); check('B kéo cùng', await A.until(() => window.game.coop.mates[0].k === 'help', null, 3000));
      let held = false, scooped = false, netted = false, n = 0;
      const r = await A.fight(async (s) => {
        const want = !['pull', 'dive', 'puff', 'jump', 'thrash'].includes(s.a) && s.t < 0.7; if (want !== held && !scooped) { held = want; if (want) await B.hold(3, '.g-main'); else await B.T.up(3); }
        if (++n === 12) { await A.shot('fight'); await B.shot('help'); }
        if (!scooped && await gb(() => /Vợt cá cho/.test(document.querySelector('.g-tray').innerText) || (window.game.coop.mates[0].f?.stamina < 0.35 && window.game.coop.mates[0].f?.dist < 5.5))) { scooped = true; await B.T.up(3); await B.tap('.g-pill', 'Thôi kéo'); }
        // cá bơi ra vào tầm vợt liên tục: chỉ chạm đúng lúc nút sáng, chụp ảnh sau
        else if (scooped && !netted) { const q = await B.at('.g-pill', 'Vợt cá cho'); if (q) { netted = check('chạm được nút Vợt', q.ok, q.by); await B.T.tap(q.x, q.y); await B.shot('scoop'); } }
      });
      await B.T.up(3); check('hai ngón cùng lúc: cuốn và ghìm', r.seen.both > 0, JSON.stringify(r.seen)); console.log('  trận →', r.end, 'vợt', netted);
      if (r.end === 'caught') { if (cut) { landed = true; check('B được chia cá, thẻ hiện ra', await B.until(() => [...document.querySelectorAll('.co-card')].some((e) => e.checkVisibility() && e.innerText.includes('Bạn được chia')), null, 3000)); await B.shot('share'); } else console.log('  B giúp chưa đủ lâu, server không chia'); await A.until(() => document.querySelector('.catch .btn')); await sleep(400); await A.tap('.catch .btn', 'Bỏ vào xô'); } await sleep(600);
      if (await gb(() => /Thôi kéo/.test(document.querySelector('.g-tray').innerText))) await B.tap('.g-pill', 'Thôi kéo');
    }
    B.link.edit = null; check('kéo cùng và được chia cá', landed);
    // phiếu đi đảo
    // đếm shader phải biên dịch giữa lúc vẽ (trừ ghim lúc mở bản đồ lần đầu): máy mở đảo lần đầu thì mỗi cái là luồng chính đứng thêm một lúc
    for (const m of [A, B]) await m.G(() => { const { gfx } = window.game, render = gfx.render, keys = () => new Set(gfx.renderer.info.programs.map((p) => p.cacheKey)); window.late = 0; gfx.render = (dt) => { const was = keys(); render(dt); if (window.game.phase !== 'map') for (const k of keys()) if (!was.has(k)) window.late++; }; });
    for (const yes of [false, true]) {
      await A.until(() => window.game.phase === 'walk' && window.game.iso === 0); await A.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await A.tap('.isle-bar .isle', 'Băng'); check('B thấy phiếu', await B.until(() => document.querySelector('.co-vote .btn')?.checkVisibility(), null, 3000)); await B.shot('vote');
      await B.tap('.co-vote .btn', yes ? 'Đồng ý' : 'Từ chối'); if (yes) check('đồng ý: cả hai sang đảo', (await Promise.all([A, B].map((m) => m.until(() => window.game.coop.shared.isle === 'frost' && window.game.phase === 'walk', null, 15000)))).every(Boolean)); else check('từ chối: phiếu huỷ', await A.until(() => !window.game.coop.shared.voyage, null, 5000));
    }
    const late = await Promise.all([A, B].map((m) => m.G(() => window.late))); check('đổi đảo không biên dịch shader giữa lúc vẽ', late.every((n) => n === 0), late.join(' / '));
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
  /** gõ mã để vào phòng, rồi đi nhờ thuyền bạn: lên, đi, xuống */
  async ride() {
    const [A, B] = await pair({ code: true }); check('vào phòng bằng gõ mã', await A.G(() => window.game.coop.mates.length === 1));
    for (const m of [A, B]) { await m.walkTo(0, -20.5, 0.7); await m.walkTo(1, m === A ? -20 : -20.8, 0.4, false); }
    await A.tap('.g-pill', 'Lên thuyền'); check('A lên thuyền', await A.G(() => window.game.aboard)); check('B thấy nút đi nhờ', await B.until(() => /Đi nhờ/.test(document.querySelector('.g-tray').innerText), null, 4000)); await B.shot('nut');
    const at = () => B.G(() => window.game.player.pos.toArray()), p0 = await at(); await B.tap('.g-pill', 'Đi nhờ'); check('B ngồi lên thuyền A', await A.until(() => window.game.coop.mates[0].aboard === window.game.coop.id, null, 3000));
    await A.stick(0, 1); await sleep(2600); await B.shot('di'); await A.stick(null); const p1 = await at(), far = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]); check('B đi theo thuyền', far > 5, `${far.toFixed(1)} m`);
    check('giữa vịnh thì không có nút xuống', await B.G(() => !/Lên cầu/.test(document.querySelector('.g-tray').innerText)));
    await A.stick(0, -1); check('lùi về cầu thì có nút xuống', await B.until(() => /Lên cầu/.test(document.querySelector('.g-tray').innerText), null, 15000)); await A.stick(null); await B.tap('.g-pill', 'Lên cầu'); check('B xuống thuyền', await A.until(() => window.game.coop.mates[0].aboard === 0, null, 3000)); await A.tap('.g-pill', 'Lên cầu'); check('A xuống thuyền', !(await A.G(() => window.game.aboard)));
  },
  /** nhiều việc nhất có thể cùng lúc, chat dài, thẻ cá, thông báo, phiếu: dựng tất định bằng cách sửa gói tin tới máy A */
  async crowd() {
    const [A, B] = await pair(), ids = await Promise.all([A, B].map((m) => m.G(() => window.game.coop.id))), c = { species: 'snapper', cm: 41, kg: 1.2, value: 30 };
    let here = null, vote = false;
    A.link.edit = (m) => {
      if (m.t !== 's' || !here) return; const b = m.p.find((o) => o.id === ids[1]);
      m.w.giant = null; m.w.chum = null; m.w.pot = { by: [], kinds: [], cool: 0 }; m.w.job = here.chest ? { k: 'chest', n: 99, ends: m.now + 60, x: here.x, z: here.z, dig: 0, on: 0 } : { k: 'relay', n: 98, ends: m.now + 60, ids: [ids[0], ids[1], ids[0], ids[1]], i: 0 };
      m.w.voyage = vote ? { isle: 'frost', by: ids[1], yes: [ids[1]], ends: m.now + 15 } : null;
      if (b) Object.assign(b, { x: here.x + 0.8, y: 1, z: here.z, k: 'fight', aboard: here.boat ? ids[1] : 0, boat: here.boat ? { x: here.x + 1.5, z: here.z - 1.5, h: 0, v: 0 } : null, help: 0, f: { fish: 1, x: here.x, y: -0.5, z: here.z - 4, h: 0, dist: 5, tension: 0.3, stamina: 0.3, action: 'rest', warn: null, pull: 0 } });
    };
    const flood = async () => {
      const land = { e: 'landed', by: ids[1], c, share: [], net: 0, streak: 2, bonus: 3 }, miss = { e: 'scoopMiss', from: ids[0], to: ids[1] };
      A.link.send({ t: 'ev', l: [land, land, miss, miss, miss] }); for (const text of ['Qua đây câu với tớ đi, chỗ này nhiều cá lắm nè, có cả cá hồng to đùng luôn đó, nhanh chân lên kẻo hết', 'Nhớ mang mồi tôm nhé', 'Tớ thấy nhẫn ở phía cọc gỗ bên trái, quăng gần gần chỗ đó thử xem sao', 'Ok']) A.link.send({ t: 'chat', id: ids[1], name: 'An', text }); await sleep(250);
    };
    const count = () => A.G(() => ({ pills: [...document.querySelectorAll('.g-pill:not(.g-no)')].map((e) => e.innerText), cards: [...document.querySelectorAll('.co-card, .toast, .co-chat li')].filter((e) => e.checkVisibility()).length }));
    for (const [name, spot, need] of [['bo', { x: 3, z: -3.7, chest: true }, ['Kéo cùng', 'đào', 'nồi canh', 'Mở sạp', 'Vợt cá', 'Tặng', 'Thả mồi', 'Đánh dấu']], ['cau', { x: 1, z: -20.5, boat: true }, ['Kéo cùng', 'Đi nhờ', 'Lên thuyền', 'Vợt cá', 'Tặng', 'Thả mồi', 'Đánh dấu']]]) {
      here = spot; vote = false; await A.G(({ x, z, boat }) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = boat ? -1.2 : 0; P.pitch = -0.27; }, spot); await sleep(700);
      await fit(A, `50-${name}-gom`, SIZES, flood); const few = await count(); check(`${name}: gom còn 3 nút, vẫn còn thấy tin mới`, few.pills.length === 3 && few.cards > 0, JSON.stringify(few));
      vote = true; await sleep(200); await fit(A, `51-${name}-phieu`, SIZES, flood); vote = false; await sleep(200);
      await A.tap('.g-more'); await fit(A, `52-${name}-mo`, SIZES, async () => { await flood(); if (!(await A.G(() => document.querySelector('#ui').classList.contains('g-all')))) await A.tap('.g-more'); });
      const { pills } = await count(), all = need.every((n) => pills.some((t) => new RegExp(n, 'i').test(t))); check(`${name}: mở ra đủ ${need.length} việc`, all && pills.length === need.length + 1, pills.join(' | '));
      const blind = []; for (const n of need) { const q = await A.at('.g-pill', n); if (!q?.ok) blind.push(n); } check(`${name}: mọi nút đều nhận được ngón`, !blind.length, blind.join());
      if (spot.chest) { await A.hold(3, '.g-pill', 'đào'); await sleep(300); check('giữ để đào ngay trong danh sách mở', await B.until(() => window.game.coop.mates[0].k === 'dig', null, 2000)); await A.T.up(3); }
      await A.tap('.g-pill', 'Đánh dấu'); check(`${name}: chọn xong thì tự gom lại`, await A.G(() => !document.querySelector('#ui').classList.contains('g-all')));
    }
  },
  /** chữ lớn giữa màn lúc đi lại: đủ việc chung, nhiều nút, phiếu, menu, bảng tên đảo */
  async shouts() {
    const [A, B] = await pair(), ids = await Promise.all([A, B].map((m) => m.G(() => window.game.coop.id))); let job = 'chest', vote = false; const n0 = 900;
    const here = { x: 3, z: -3.7 };
    A.link.edit = (m) => {
      if (m.t !== 's') return; const ends = m.now + 60, b = m.p.find((o) => o.id === ids[1]); m.w.pot = { by: [], kinds: [], cool: 0 };
      m.w.job = { n: n0, ends, k: job, ...{ chest: { ...here, dig: 0, on: 0 }, relay: { ids: [ids[0], ids[1], ids[0], ids[1]], i: 0 }, rush: { x: 0, z: -34, have: 1, goal: 4 }, crate: { x: 0, y: 0, z: -40, far: 0.8, warn: 0, surge: false, lines: [] }, ring: { x: 4, z: -36, spotter: ids[0], by: 0 } }[job] };
      m.w.voyage = vote ? { isle: 'frost', by: ids[1], yes: [ids[1]], ends: m.now + 15 } : null;
      if (b) Object.assign(b, { x: here.x + 0.8, y: 1, z: here.z, k: 'fight', f: { fish: 1, x: here.x, y: -0.5, z: here.z - 4, h: 0, dist: 5, tension: 0.3, stamina: 0.3, action: 'rest', warn: null, pull: 0 } });
    };
    await A.G(({ x, z }) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = 0; P.pitch = -0.27; }, here); await sleep(600);
    // đúng đường thật: server báo có việc mới, tên việc nào cũng phải đọc được
    for (job of ['rush', 'relay', 'crate', 'ring', 'chest']) {
      await sleep(250); A.link.send({ t: 'ev', l: [{ e: 'job', k: 'start', job, id: 0 }] }); await sleep(260); const got = await A.G(() => document.querySelector('.shout').innerText), { bad } = await A.G(measureShouts, [BLOCKS, [[got, '']], '.shout']);
      await A.shot(`viec-${job}`); check(`việc ${job}: hô tên, đọc được khi đang chạy`, got.length > 3 && !bad.length, `${got} ${bad.join(' ; ')}`);
    }
    for (job of ['relay', 'crate', 'chest']) await shouts(A, `80-viec-${job}`);
    vote = true; await sleep(200); await shouts(A, '81-phieu'); vote = false; await sleep(200);
    await A.tap('.g-more'); await shouts(A, '82-mo-het-nut', { redo: async () => { if (!(await A.G(() => document.querySelector('#ui').classList.contains('g-all')))) await A.tap('.g-more'); } }); await A.tap('.g-more');
    await A.tap('.g-top[aria-label="Biểu cảm"]'); await shouts(A, '83-bieu-cam'); await A.tap('.g-top[aria-label="Biểu cảm"]');
    await A.tap('.g-top[aria-label="Chat"]'); await shouts(A, '84-go-chat'); await A.tap('.co-chat .btn', 'Đóng');
    // bảng tên đảo: hiện 3,5 giây sau khi cập bến, giữ lại để đo
    await A.G(() => { const b = document.querySelector('.isle-banner'); b.innerHTML = '<small>Cập bến</small><b>Vịnh Hoàng Hôn</b>'; b.classList.remove('off'); }); await sleep(500); await shouts(A, '87-bang-dao', { sel: '.isle-banner' }); await shouts(A, '88-bang-dao-va-chu');
  },
  /** chữ lớn lúc đang mở bảng: còn chỗ ngoài bảng thì hiện ở đó, bảng phủ kín thì ẩn, đóng bảng vẫn thấy việc chung */
  async shoutpanel() {
    const put = (m, x, z, yaw = 0) => m.G(([x, z, yaw]) => { const P = window.game.player; P.pos.set(x, 1, z); P.yaw = yaw; }, [x, z, yaw]);
    const alone = async () => {
      const L = await open({ title: true }); await L.tap('.t-btns .btn', 'Chơi cùng'); await sleep(900); await shouts(L, 'a0-sanh-chung', { full: true }); await L.p.close();
      const C = await open({ save: RICH }); await put(C, 0.9, -20); await sleep(200); await C.tap('.g-pill', 'Lên thuyền'); await C.G(() => Object.assign(window.game.boat, { x: 0, z: -60, speed: 0, heading: 0 })); await sleep(300); await C.tap('.g-pill', 'Mở hải đồ'); await sleep(300); await shouts(C, 'a7-hai-do', { full: true }); await C.p.close();
      const E = await open({ save: stock({ ...RICH, log: Object.fromEntries(['kingSword', 'ghostShark', 'fireAngler', 'starManta', 'tang'].map((k) => [k, { n: 1, bestCm: 200 }])) }) }); await E.G(() => window.game.demo('tang', 24)); await E.until(() => document.querySelector('.catch .btn'), null, 6000); await sleep(300); await E.tap('.catch .btn', 'Bỏ vào xô'); await sleep(3200); check('đoạn kết', await E.phase() === 'ending'); await shouts(E, 'a8-man-ket');
    }, together = async () => {
    const [A, B] = await pair(), top = (n) => A.tap(`.g-top[aria-label="${n}"]`);
    // việc mới tới đúng lúc bảng đang mở, rồi đóng bảng
    await top('Tạm dừng'); await sleep(200); await say(B, '/viec chest'); await A.until(() => window.game.coop.shared.job?.k === 'chest', null, 4000); await sleep(150);
    check('tạm dừng: có việc mới mà chữ lớn không đè bảng', !(await A.G(measureShouts, [BLOCKS, [[await A.G(() => document.querySelector('.shout').textContent), '']], '.shout'])).bad.length); await A.shot('viec-luc-tam-dung');
    await A.tap('.main .btn', 'Câu tiếp'); await sleep(400); const left = await A.G(() => ['.co-job', '.co-chat'].map((s) => [...document.querySelectorAll(`${s} *`)].some((q) => q.checkVisibility() && /Kho báu chôn giấu/.test(q.innerText ?? '')))); check('đóng bảng: khung việc và dòng chat vẫn báo việc', left.every(Boolean), JSON.stringify(left)); await A.shot('viec-sau-khi-dong');
    // chữ lớn bị ẩn, thông báo ngắn thì tan sau 2,8 giây: đóng bảng ra phải còn dòng chat kể lại
    const told = async (what, re) => { await sleep(3200); await A.tap('.main .btn', 'Câu tiếp'); await sleep(300); const got = await A.G(() => [...document.querySelectorAll('.co-chat li')].filter((q) => q.checkVisibility({ opacityProperty: true })).map((q) => q.innerText)); check(`${what} lúc tạm dừng: đóng bảng vẫn đọc được`, got.some((t) => re.test(t)), JSON.stringify(got)); await A.shot(`ke-lai-${what.replace(/ /g, '-')}`); };
    const id = await A.G(() => window.game.coop.id); await A.G(() => { window.game.save.crew = 2; }); await top('Tạm dừng'); A.link.send({ t: 'ev', l: [{ e: 'order', k: 'done', line: 0, share: [id], all: false, coins: 20 }] }); await told('lên cấp', /Thuỷ thủ/);
    await top('Tạm dừng'); A.link.send({ t: 'ev', l: [{ e: 'giant', k: 'snap', id }] }); await told('đứt dây', /[Đđ]ứt dây/);
    // cá cắn thật, mở bảng rồi để nó nhả
    await put(A, 0, -26.4); let bit = false;
    for (let i = 0; i < 4 && !bit; i++) { const f = await A.G(() => { const g = window.game, P = g.player.pos; return g.school.agents.filter((a) => a.state === 'wander' && a.z < P.z - 4).map((a) => ({ x: a.x, z: a.z, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d < 14).sort((a, b) => a.d - b.d)[0] ?? { x: P.x, z: P.z - 9, d: 9 }; }); await A.face(f.x, f.z); if (await A.cast(Math.round(1150 * Math.max(0.05, Math.min(1, (f.d - 3) / 12))))) { bit = await A.until(biting, null, 14000); if (!bit) await A.tap('.g-reel'); } await sleep(200); }
    if (check('có cá cắn', bit)) { await top('Tạm dừng'); await A.until(() => !window.game.school.agents.some((a) => a.state === 'bite' && a.by === window.game.coop.id), null, 6000); await told('hụt cá', /nhả mồi/); await A.tap('.g-reel'); await A.until(() => window.game.phase === 'walk'); }
    // bảng mở ra khi chữ đang hiện
    await A.G(() => window.game.ui.shout('KHO BÁU CHÔN GIẤU')); await sleep(120); await top('Tạm dừng'); await sleep(200); const mid = await A.G(measureShouts, [BLOCKS, [['KHO BÁU CHÔN GIẤU', '']], '.shout']); check('mở bảng lúc chữ đang hiện: không đè', !mid.bad.filter((b) => !b.startsWith('không hiện')).length, mid.bad.join(' ; '));
    await shouts(A, 'a1-tam-dung', { full: true }); await A.tap('.main .link'); await shouts(A, 'a2-xoa-du-lieu', { full: true }); await A.tap('.confirm .btn', 'Thôi'); await A.tap('.main .btn', 'Cách chơi'); await shouts(A, 'a3-cach-choi', { full: true }); await A.tap('.help .btn', 'Quay lại'); await A.tap('.main .btn', 'Câu tiếp'); await sleep(200);
    await top('Sổ cá'); await shouts(A, 'a4-so-ca', { full: true }); await A.tap('.album .btn', 'Đóng'); await sleep(200);
    await top('Bản đồ'); await sleep(2300); await shouts(A, 'a5-ban-do'); await A.tap('.map-cap button'); await A.until(() => window.game.iso === 0);
    await put(A, 4.4, -7.6, -0.5); await sleep(300); if (!(await A.at('.g-pill', 'Mở sạp'))) await A.tap('.g-more'); await A.tap('.g-pill', 'Mở sạp'); await sleep(300); await shouts(A, 'a6-sap'); await A.tap('.shop .btn', 'Đóng'); await A.p.close(); await B.p.close();
    };
    await Promise.all([alone(), together()]);
  },
  /** chữ lớn lúc đang bận tay: hướng dẫn, chờ cá, trận thường và huyền thoại, phiếu giữa trận, thẻ cá, đấu trùm */
  async shoutfight() {
    const N = await open(); await shouts(N, '90-huong-dan'); await N.p.close();
    const [A, B] = await pair(), ids = await Promise.all([A, B].map((m) => m.G(() => window.game.coop.id))); let vote = true;
    A.link.edit = (m) => { if (m.t === 's' && vote) m.w.voyage = { isle: 'frost', by: ids[1], yes: [ids[1]], ends: m.now + 15 }; };
    await A.G(() => { const P = window.game.player; P.pos.set(-0.6, 1, -26.4); P.yaw = 0; P.pitch = -0.2; }); await B.G(() => window.game.player.pos.set(0.6, 1, -26.4));
    const calm = async () => { await A.T.up(3); await A.until(() => window.game.phase === 'walk', null, 7000); }, battle = (sp, cm) => async () => { await calm(); await A.G(([sp, cm]) => { window.game.save.taught = []; window.game.demo(sp, cm, 'escaped', 0, -36, 6000); }, [sp, cm]); await A.hold(3, '.g-main'); await sleep(500); };
    await shouts(A, '91-tran-phieu', { redo: battle('snapper', 40) }); await shouts(A, '92-huyen-thoai-phieu', { redo: battle('kingSword', 300) }); vote = false; await calm();
    await A.G(() => window.game.demo('snapper', 40)); await A.until(() => document.querySelector('.catch .btn'), null, 8000); await sleep(900); await shouts(A, '93-the-ca'); await A.tap('.catch .btn', 'Bỏ vào xô'); await sleep(900);
    if (check('quăng được', await A.cast(500))) await shouts(A, '94-cho-ca', { redo: async () => { if (await A.phase() !== 'wait') { await A.until(() => window.game.phase === 'walk', null, 3000); await A.cast(500); } } }); if (await A.phase() === 'wait') await A.tap('.g-reel');
    await say(B, '/muc'); await A.until(() => window.game.coop.shared.giant?.k >= 1, null, 12000); await shouts(A, '95-trum-noi', { sizes: [SIZES[0], SIZES[2]] }); vote = true;
    if (check('mắc dây vào trùm', await snag(A))) await shouts(A, '96-dau-trum-phieu');
  },
  /** phiếu đi đảo tới đúng lúc đang kéo cá */
  async votefight() {
    const [A, B] = await pair(), ids = await Promise.all([A, B].map((m) => m.G(() => window.game.coop.id))); let vote = false;
    A.link.edit = (m) => { if (m.t === 's' && vote) m.w.voyage = { isle: 'frost', by: ids[1], yes: [ids[1]], ends: m.now + 15 }; };
    const put = (m, x) => m.G((x) => { const P = window.game.player; P.pos.set(x, 1, -26.4); P.yaw = 0; P.pitch = -0.2; }, x); await put(A, -0.6); await put(B, 0.6);
    vote = true; await fit(A, '60-fight-vote', SIZES, async () => { await A.T.up(3); await A.until(() => window.game.phase === 'walk', null, 6000); await A.G(() => { window.game.save.taught = []; window.game.demo('snapper', 40, 'escaped', 0, -36, 2500); }); await A.hold(3, '.g-main'); for (const text of ['Đi đảo băng không?', 'Bên đó có cá ngừ to lắm, tớ mới mua hải đồ xong']) A.link.send({ t: 'chat', id: ids[1], name: 'An', text }); await sleep(900); });
    vote = false; A.link.edit = null; await A.T.up(3); await A.until(() => window.game.phase === 'walk', null, 6000);
    // phiếu thật, trận thật: ngón này giữ Cuốn, ngón kia bấm phiếu
    if (!check('A mắc cá', await A.hook())) return;
    let done = false, still = false; const ask = (async () => { await B.tap('.g-top[aria-label="Bản đồ"]'); await sleep(2300); await B.tap('.isle-bar .isle', 'Băng'); })();
    await A.fight(async (_s, held) => { if (done || !held || !(await A.G(() => document.querySelector('.co-vote .btn')?.checkVisibility()))) return; done = true; await A.shot('phieu'); await A.tap('.co-vote .btn', 'Từ chối'); still = await A.phase() === 'fight'; });
    await ask; check('bấm phiếu giữa trận, trận vẫn chạy', done && still); check('phiếu bị huỷ', await A.until(() => !window.game.coop.shared.voyage, null, 4000));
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
    if (check('mắc dây vào mực', await snag(A))) { await fit(A, '41-squid-line'); await A.tap('.g-reel', 'Thu dây'); check('bỏ dây mực', await A.phase() === 'walk'); }
    await A.until(() => window.game.phase === 'walk'); await A.tap('.g-top[aria-label="Tạm dừng"]'); await sleep(200); await fit(A, '42-invite');
  },
  bossfrost: () => boss('frost', 'freeze'), bossember: () => boss('ember', 'heat'), bossruins: () => boss('ruins', 'turn'),
  /** mọi lời nhắc của ba trùm đảo xa ở bốn cỡ: máy B (bạn tên dài) đang mắc dây, đòn dựng bằng cách sửa gói tin */
  async fitboss() {
    const [A, B] = await pair(), ids = await Promise.all([A, B].map((m) => m.G(() => window.game.coop.id))); let o = null;
    await B.G(() => window.game.player.pos.set(0.6, 1, -26.4)); await say(A, '/muc'); await B.until(() => window.game.coop.shared.giant?.k >= 1, null, 12000); if (!check('mắc dây vào trùm', await snag(B))) return;
    B.link.edit = (m) => { const g = m.t === 's' && m.w.giant; if (!g || !o) return; if (!g.lines.some((l) => l.id === ids[0])) g.lines.push({ id: ids[0], tension: 0.2, wear: 0 }); Object.assign(g, { kind: o.kind, action: o.soon ? 'roll' : o.act, warn: o.soon ? { action: o.act, k: 0.5 } : null, target: o.mine ? ids[1] : ids[0], dir: o.dir ?? 0, heave: 0.5 }); };
    for (const [kind, act, list] of [['narwhal', 'freeze', [{}, { mine: 1 }]], ['crab', 'heat', [{}, { mine: 1 }]], ['turtle', 'turn', [{ dir: -1 }, { dir: 1 }]]]) for (const v of list) for (const soon of [true, false]) {
      o = { kind, act, soon, ...v }; await sleep(250); const tag = `${act}${v.mine ? '-minh' : v.dir > 0 ? '-phai' : ''}${soon ? '-bao' : ''}`; await fit(B, `70-${tag}`); console.log('  ', await B.G(() => document.querySelector('.co-giant .co-cue span').innerText));
    }
    check('vẫn đang mắc dây', await B.phase() === 'giant');
  },
};
/** Hai máy vào chung một phòng, chỉ bằng chạm: qua link mời, hoặc gõ mã phòng. */
async function pair({ code = false, isle = 'bay' } = {}) {
  const save = stock({ ...RICH, coins: 100, isle, charts: [...new Set(['bay', 'frost', isle])] }), A = await open({ save, name: 'Bảo Ngọc', title: true });
  await A.tap('.t-btns .btn', 'Chơi cùng'); await A.until(() => !document.querySelector('[data-a=create]').disabled); await A.tap('.co-lobby .btn', 'Tạo phòng'); await A.until(() => window.game.coop.on);
  const room = await A.G(() => window.game.coop.room.code), B = await open({ save, name: 'An', ...(code ? { title: true } : { query: `&room=${room}` }) });
  if (code) { await B.tap('.t-btns .btn', 'Chơi cùng'); await B.until(() => !document.querySelector('[data-a=create]').disabled); await B.tap('#co-code'); check('chạm ô mã thì gõ được', await B.G(() => document.activeElement.id === 'co-code')); await B.p.keyboard.insertText(room.toLowerCase()); await B.shot('go-ma'); await B.tap('.co-lobby .btn', '^Vào$'); }
  await Promise.all([A, B].map((m) => m.until(() => window.game.coop.on && window.game.phase === 'walk' && window.game.iso === 0, null, 15000))); await A.until(() => window.game.coop.mates.length === 1);
  await sleep(300); return [A, B];
}
/** Quăng vào trùm tới khi mắc dây. */
async function snag(m) {
  for (let i = 0; i < 8 && await m.phase() !== 'giant'; i++) {
    const g = await m.G(() => window.game.coop.shared.giant); if (!g) return false;
    await m.face(g.x, g.z, -0.1); await m.cast(450 + i * 80); if (!(await m.until(() => window.game.phase === 'giant', null, 2500)) && await m.phase() === 'wait') await m.tap('.g-reel');
  }
  return await m.phase() === 'giant';
}
/** Hai máy đấu trùm của một đảo tới khi hạ, chỉ bằng nút Cuốn và cần ảo. */
async function boss(isle, special) {
  const [A, B] = await pair({ isle }), stand = (m, x) => m.G((x) => window.game.player.pos.set(x, 1, -26.4), x), pay = [];
  await stand(A, -0.6); await stand(B, 0.6); for (const m of [A, B]) pay.push(await m.G(() => window.game.save.coins));
  await say(B, '/muc'); check('trùm lên', await A.until(() => window.game.coop.shared.giant?.k >= 1, null, 12000));
  if (!check('cả hai mắc dây', (await Promise.all([snag(A), snag(B)])).every(Boolean))) return;
  const hand = new Map([A, B].map((m) => [m, { held: false, lean: 0 }])), seen = new Set(); let prev = '', good = 0, snaps = 0;
  const play = async (m) => {
    const h = hand.get(m), t = Date.now(), hold = async (on) => { if (on === h.held) return; h.held = on; if (on) await m.hold(3, '.g-main'); else await m.T.up(3); }, lean = async (d) => { if (d === h.lean) return; h.lean = d; await m.stick(d || null, 0); };
    while (Date.now() - t < 150000) {
      const s = await m.G(() => { const c = window.game.coop, g = c.shared.giant; return g && { a: g.action, w: g.warn?.action, mine: g.target === c.id, dir: g.dir, heave: g.heave, t: g.lines.find((l) => l.id === c.id)?.tension, phase: window.game.phase, cue: document.querySelector('.co-giant .co-cue span')?.innerText }; }); if (!s) break;
      if (m === A && s.a !== prev) { if (prev === special && s.a === (special === 'heat' ? 'roll' : 'tired')) good++; prev = s.a; }
      const tag = s.w === special ? 'bao' : s.a === special ? 'don' : '', name = `${tag}-${m === A ? 'A' : 'B'}`;
      if (tag && !seen.has(name)) { seen.add(name); console.log(`  ${name} | ${s.cue}`); await m.shot(name); }
      if (s.phase !== 'giant') { snaps++; await hold(false); await lean(0); await m.until(() => window.game.phase === 'walk', null, 3000); await snag(m); continue; }
      if (s.a === 'freeze' && !s.mine) { await hold(false); await m.tap('.g-main'); continue; }
      await lean(s.a === 'turn' || s.w === 'turn' ? s.dir : 0);
      await hold(!(s.a === 'freeze' || s.a === 'dive' || (s.a === 'lunge' && s.mine) || (s.a === 'heat' && !s.mine) || s.t > 0.72)); await sleep(20);
    }
    await hold(false); await lean(0);
  };
  await Promise.all([play(A), play(B)]);
  check(`xử đúng đòn ${special}`, good > 0, `${good} lần, đứt ${snaps}`);
  check('hạ được trùm', await A.until(() => window.game.save.giants === 1) && await B.until(() => window.game.save.giants === 1));
  const got = [await A.G(() => window.game.save.coins) - pay[0], await B.G(() => window.game.save.coins) - pay[1]]; check('cả hai được trả xu', got[0] > 0 && got[0] === got[1], got.join(' / '));
}
/** Chat bằng nút: gõ chữ là việc duy nhất phải qua bàn phím ảo. */
async function say(m, text) { await m.tap('.g-top[aria-label="Chat"]'); await m.p.keyboard.insertText(text); await m.tap('.co-chat .btn', 'Gửi'); await sleep(150); }

try { await scenes[scene](); } catch (e) { check('kịch bản chạy hết', false, e.stack?.slice(0, 500)); }
check('không lỗi trong trang', !errs.length, [...new Set(errs)].join('\n'));
console.log(fail ? `${fail} mục hỏng` : 'đạt hết', `${(performance.now() / 1000).toFixed(0)} giây`); await browser.close(); process.exit(fail ? 1 : 0);
