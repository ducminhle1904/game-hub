// Chơi trọn hai phe chỉ bằng chạm trên Chrome giả lập iPhone, rồi quét giao diện ở bốn cỡ màn.
// npx tsx tools/touch.mjs <thư mục ảnh> [cổng] [menu,end,prop,ghost,hunter,gestures,again,fair]
// ENGINE=webkit: chạy bằng WebKit, nhân của Safari. WebKit không có CDP: chạm nhanh một ngón là chạm thật (touchscreen.tap), còn giữ, kéo và
// nhiều ngón thì phát PointerEvent trong trang, nên không thử được cách Safari tự nhận cử chỉ, ngắt ngón hay cuộn trong các thao tác đó.
// Trạng thái trận chỉ được ĐỌC qua window.__game. Mọi thao tác, kể cả chỉnh phòng, đều đi qua Input.dispatchTouchEvent.
import { chromium, webkit } from 'playwright-core';
import fs from 'node:fs';
import { World, hitOf, rayBox } from '../shared/world.ts';
import { buildMap } from '../shared/maps/index.ts';
import { aimShot, aimedAt, onBox } from '../shared/aim.ts';
import { WEAPONS } from '../shared/config.ts';
const [dir, port = 5180, only = 'menu,end,prop,ghost,hunter,gestures,again,fair'] = process.argv.slice(2);
const BASE = process.env.BASE ?? `http://localhost:${port}`;
fs.mkdirSync(dir, { recursive: true });
/** cỡ màn và vùng an toàn (tai thỏ hai bên, thanh gạt ở đáy) */
const SIZES = [[568, 320, 0, 0], [667, 375, 0, 0], [750, 340, 47, 21], [863, 360, 59, 21]];
const WK = process.env.ENGINE === 'webkit';
const b = WK ? await webkit.launch() : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fail = 0;
const check = (n, ok, v = '') => { console.log(ok ? '✓' : '✗', n, typeof v === 'string' ? v : JSON.stringify(v)); if (!ok) fail++; return ok; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(tag, size = SIZES[1]) {
  const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.addInitScript('globalThis.__name = (f) => f'); // tsx chèn lời gọi __name vào hàm gửi sang trang
  // iPhone không có hai hàm này
  await c.addInitScript(() => { delete Element.prototype.requestPointerLock; delete Element.prototype.requestFullscreen; });
  const p = await c.newPage(), cdp = WK ? null : await c.newCDPSession(p), errs = [], at = new Map();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/api\/me/.test(m.location().url) && errs.push(m.text()));
  let sent = 0; p.on('websocket', (w) => w.url().includes('/ws/') && w.on('framesent', () => sent++));
  const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const pts = () => [...at].map(([id, q]) => ({ id, ...q }));
  /** WebKit: phát cho đúng phần tử đã nhận ngón lúc đặt xuống, kể cả khi nó đã bị gỡ khỏi trang, như Safari làm */
  const synth = (type, id) => p.evaluate(([type, id, x, y]) => {
    const map = (window.__fingers ??= new Map()); if (type === 'pointerdown') map.set(id, document.elementFromPoint(x, y));
    map.get(id)?.dispatchEvent(new PointerEvent(type, { pointerId: 100 + id, pointerType: 'touch', isPrimary: map.size === 1, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, composed: true }));
    if (type === 'pointerup') map.delete(id);
  }, [type, id, at.get(id).x, at.get(id).y]);
  const g = {
    p, tag, errs, get sent() { return sent; }, wait: (ms) => p.waitForTimeout(ms), get: (f, a) => p.evaluate(f, a),
    async down(id, x, y) { at.set(id, { x, y }); await (WK ? synth('pointerdown', id) : fire('touchStart', pts())); },
    async move(id, x, y) { at.set(id, { x, y }); await (WK ? synth('pointermove', id) : fire('touchMove', pts())); },
    async up(id) { if (WK) { await synth('pointerup', id); at.delete(id); return; } const q = at.get(id); at.delete(id); await fire('touchEnd', [{ id, ...q }]); },
    async tapAt(x, y, id = 9, ms = 50) { if (WK && !at.size) { await p.touchscreen.tap(x, y); return; } await g.down(id, x, y); await sleep(ms); await g.up(id); },
    /** kéo id từ chỗ đang đặt một đoạn */ async drag(id, dx, dy, n = 6, ms = 16) { const q = { ...at.get(id) }; for (let i = 1; i <= n; i++) { await g.move(id, q.x + (dx * i) / n, q.y + (dy * i) / n); await sleep(ms); } },
    async box(sel) { const q = p.locator(sel).filter({ visible: true }).first(); await q.evaluate((e) => { for (let s = e.parentElement; s; s = s.parentElement) if (/auto|scroll/.test(getComputedStyle(s).overflowY)) { const r = e.getBoundingClientRect(); if (r.top < 50 || r.bottom > innerHeight - 70) e.scrollIntoView({ block: 'center' }); break; } }, null, { timeout: 5000 }); const r = await q.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
    async tap(sel, id = 9) { const q = await g.box(sel); await g.tapAt(q.x, q.y, id); await sleep(90); },
    shot: (n) => p.screenshot({ path: `${dir}/${tag}-${n}.png` }),
    async size(s) { await p.setViewportSize({ width: s[0], height: s[1] }); if (!WK) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: s[2], right: s[2], bottom: s[3], top: 0 } }); else if (p.url() !== 'about:blank') await p.evaluate(([l, b]) => { const r = document.documentElement.style; for (const [k, v] of [['l', l], ['r', l], ['b', b]]) r.setProperty(`--safe-${k}`, `${v}px`); }, [s[2], s[3]]); await sleep(260); },
    /** quét màn đang hiện ở cả bốn cỡ */
    async sweep(name, root, only4 = SIZES) {
      const now = p.viewportSize(), bad = [];
      for (const s of only4) { await g.size(s); const r = await p.evaluate(scan, { root, safe: s }); if (r.length) bad.push(`${s[0]}x${s[1]}: ${r.join('; ')}`); await g.shot(`${name}-${s[0]}`); }
      await g.size([now.width, now.height, 0, 0]);
      check(`[${tag}] ${name}: không cắt, đè, tràn; chữ từ 12px, nút từ 44px`, !bad.length, bad.join('\n    '));
    },
  };
  await g.size(size);
  await p.goto(`${BASE}/prop-hunt/`); await p.waitForFunction(() => window.__game?.stage && document.fonts.status === 'loaded', null, { timeout: 50000 });
  return g;
}
/** Chạy trong trang: tìm nút nhỏ, chữ nhỏ, khối đè nhau, tràn khỏi vùng an toàn, chữ bị cắt. */
function scan({ root, safe }) {
  const R = document.querySelector(root), out = [], W = innerWidth, H = innerHeight, [, , sx, sb] = safe;
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const name = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}«${(e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 18)}»`;
  const clip = (e) => { for (let q = e.parentElement; q; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowY)) return q; return null; };
  const cut = (e) => { const s = clip(e); if (!s) return e.getBoundingClientRect(); const a = e.getBoundingClientRect(), c = s.getBoundingClientRect(); return new DOMRect(a.x, Math.max(a.y, c.y), a.width, Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y))); };
  const btns = [...R.querySelectorAll('button, a, .touch-btn, input, .wheel-item')].filter(seen);
  const info = [...R.querySelectorAll('.phase-tag, .timer-token, .left-tag, .whistle, .hp, .stamina, .disguise .tag, .prompt, .feed li, .perf, .game-chat .log p:not(.old), .spectator, .respawn, .banner, h1, h2, .podium, .awards, .code-card, .lan-card, .load-card, .blind .card, table')].filter(seen);
  for (const e of btns) { const r = e.getBoundingClientRect(); if ((r.width < 43.5 || r.height < 43.5) && e.type !== 'range') out.push(`nút nhỏ ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  const all = [...btns, ...info];
  for (const e of all) {
    const r = e.getBoundingClientRect(), s = clip(e);
    if (r.left < sx - 1 || r.right > W - sx + 1) out.push(`tràn ngang ${name(e)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (!s && (r.top < -1 || r.bottom > H - sb + 1)) out.push(`tràn dọc ${name(e)} ${Math.round(r.top)}..${Math.round(r.bottom)}`);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], c = all[j]; if (a.contains(c) || c.contains(a)) continue;
    const fa = a.closest('.actions, .chat-card:focus-within'), fc = c.closest('.actions, .chat-card:focus-within'); if (!!fa !== !!fc) continue; // khối ghim nổi trên trang cuộn
    const p = cut(a), q = cut(c), w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 2 && h > 2) out.push(`đè ${name(a)} × ${name(c)} ${Math.round(w)}x${Math.round(h)}`);
  }
  const walk = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement; if (!n.textContent.trim() || !seen(e)) continue;
    const f = parseFloat(getComputedStyle(e).fontSize); if (f < 11.99) out.push(`chữ ${f}px ${name(e)}`);
    const B = e.closest('button, a, .touch-btn, .wheel-item, .tag, .chip, .card'), G = document.createRange(); G.selectNodeContents(n); const u = G.getBoundingClientRect(), v = B?.getBoundingClientRect();
    if (v && (u.left < v.left - 1 || u.right > v.right + 1) && !e.closest('table') && getComputedStyle(e).overflowX !== 'hidden') out.push(`chữ tràn khỏi khung ${name(e)}`);
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflowX === 'hidden' && !e.matches('strong, b, td, .lan-url')) out.push(`chữ bị cắt ${name(e)}`);
  }
  for (const s of [R, ...R.querySelectorAll('.scroll, .lobby, .menu')]) if (seen(s) && s.scrollWidth > s.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(s).overflowX)) out.push(`cuộn ngang ${name(s).slice(0, 40)} ${s.scrollWidth}/${s.clientWidth}`);
  return [...new Set(out)];
}
const noKeys = (g, where) => g.get(() => { const t = document.getElementById('ui').innerText.match(/chuột|phím|\b(Shift|Space|Enter|Tab|Esc|W A S D|F:|Thả T|Giữ T)\b/gi); return t && [...new Set(t)]; }).then((v) => check(`[${g.tag}] ${where}: không còn chữ nhắc phím hay chuột`, !v, v ?? ''));

/** Tạo phòng và chỉnh luật bằng nút trong sảnh. Bước nhảy lấy từ nút − / +. */
async function lobby(g, map, want) {
  await g.tap('.menu .btn.primary.big'); await g.p.waitForFunction(() => __game.room?.phase === 'lobby', null, { timeout: 15000 }); await g.wait(300);
  await g.tap(`.map-card:has-text("${map}")`);
  for (const [label, value] of Object.entries(want)) for (let k = 0; k < 40; k++) {
    const row = `.stepper:has-text("${label}")`, txt = await g.p.locator(`${row} output`).textContent(), now = ['Dễ', 'Vừa', 'Khó'].includes(txt) ? ['Dễ', 'Vừa', 'Khó'].indexOf(txt) : parseInt(txt) || 0; if (now === value) break;
    await g.tap(`${row} button:nth-of-type(${now > value ? 1 : 2})`); await g.p.waitForFunction(([r, v]) => [...document.querySelectorAll('.stepper')].find((e) => e.textContent.includes(r)).querySelector('output').textContent !== v, [label, txt], { timeout: 3000 });
  }
}
const team = (g) => g.get(() => __game.room?.players.find((q) => q.id === __game.me)?.team);
/** Vào trận với đúng phe; bốc nhầm phe thì tạm dừng, dừng trận rồi bắt đầu lại. */
async function start(g, want) {
  for (let k = 0; k < 30; k++) {
    await g.tap('.actions .btn.primary'); await g.p.waitForFunction(() => __game.playing && __game.self && !document.querySelector('.game').hidden, null, { timeout: 30000 }); await g.wait(400);
    if ((await team(g)) === want) return;
    await g.tap('.t-pause'); await g.tap('.pause-card .btn.primary'); await g.p.waitForFunction(() => __game.room.phase === 'lobby', null, { timeout: 10000 }); await g.wait(300);
  }
  throw new Error('không bốc được phe ' + want);
}
const me = (g) => g.get(() => { const G = __game, m = G.pred.m, s = G.remotes.latest.get(G.me); return { x: m.x, y: m.y, z: m.z, yaw: m.yaw, d: s?.d ?? null, f: s?.f ?? 0, hp: s?.hp ?? 0, stamina: m.stamina, dash: m.dashCd, ammo: G.self?.ammo, reload: G.self?.reload, cd: G.self?.cd, now: G.net.time, rig: G.rig.yawTo, dist: G.rig.distTo, cx: G.ctl.mx, cy: G.ctl.my, uses: G.self?.uses }; });
const far = (a, c) => Math.hypot(a.x - c.x, a.z - c.z);
/** Món thật chưa vỡ quanh mình, kèm vị trí trên màn hình; chỉ lấy món nhìn thấy và không nằm dưới nút. */
const items = (g) => g.get(() => {
  const G = __game, m = G.pred.m, C = G.gfx.camera, V = C.position.clone(), l = [];
  const gone = new Set((G.log ?? []).filter((e) => e.e === 'break').map((e) => e.i));
  G.stage.map.placed.forEach((o, i) => { if (!o.prop || gone.has(i)) return; V.set(o.x, o.y + 0.25, o.z).project(C); const x = ((V.x + 1) / 2) * innerWidth, y = ((1 - V.y) / 2) * innerHeight; if (x < 20 || y < 60 || x > innerWidth - 20 || y > innerHeight - 20) return; const e = document.elementFromPoint(x, y); if (e?.closest('.touch-btn')) return; l.push({ i, m: o.m, x, y, wx: o.x, wy: o.y, wz: o.z, d: Math.hypot(o.x - m.x, o.z - m.z) }); });
  return l.sort((a, c) => a.d - c.d);
});
const watch = (g) => g.get(() => { __game.log = []; const o = __game.net.onMsg; __game.net.onMsg = (m) => { if (m.t === 'ev') __game.log.push(...m.l); o(m); }; __game.sent = []; const n = __game.net, f = n.send.bind(n); n.send = (m) => { if (m.t === 'act') __game.sent.push(m.a.k); f(m); }; });
const events = (g, e) => g.get((k) => __game.log.filter((q) => q.e === k), e);
/** Chỉ việc do chính người chơi làm: log có cả việc của bot cùng phòng. */
const mine = (g, e) => g.get((k) => __game.log.filter((q) => q.e === k && (q.e === 'use' ? q.by : q.id) === __game.me), e);
const worlds = new Map();
const worldOf = (id, seed) => { const key = `${id}:${seed}`; if (!worlds.has(key)) { const map = buildMap(id, seed); worlds.set(key, { map, W: new World(map), box: map.placed.map((p, i) => hitOf(p.m, p.x, p.y, p.z, (p.r * Math.PI) / 180, p.s, i)) }); } return worlds.get(key); };
/** Đứng đây bắn vũ khí w vào điểm đang ngắm trên món i: đạn toả lệch hết cỡ về phía nào cũng không quệt món đứng trước. Đồ đã vỡ thì bỏ.
 *  Trả '' là bắn được, không thì trả lý do bỏ qua. */
async function sure(g, w, i) {
  const c = await g.get(() => ({ id: __game.stage.map.id, seed: __game.stage.map.seed, me: { ...__game.pred.m }, aim: { ...__game.aim }, gone: __game.log.filter((e) => e.e === 'break').map((e) => e.i) })), { map, W, box } = worldOf(c.id, c.seed), gone = new Set(c.gone);
  const cast = (o, d, max) => { const h = W.raycast(o, d, max, (s) => s.kind === 'p' && gone.has(s.ref)); let t = h.t, key = h.solid?.kind === 'p' ? 'r' + h.solid.ref : undefined; map.placed.forEach((p, k) => { if (!p.solid && (p.prop || p.fragile || p.explosive) && !gone.has(k)) { const q = rayBox(o, d, box[k], t); if (q < t) { t = q; key = 'r' + k; } } }); return { t, key }; };
  const on = aimedAt(box.flatMap((b, k) => (map.placed[k].prop && !gone.has(k) ? [['r' + k, b]] : [])), c.aim), s = aimShot(c.me, c.aim, cast, on, on && box[+on.slice(1)]), o = s.via ?? s.from, e = WEAPONS[w].spread;
  if (w === 1) return ''; // nỏ hoa cải bắn chùm tám viên, chỉ cần một viên tới món
  if (s.blocked) return 'đường đạn bị chắn';
  for (const x of [-e, 0, e]) for (const y of [-e, 0, e]) for (const z of [-e, 0, e]) {
    const l = Math.hypot(s.dir.x + x, s.dir.y + y, s.dir.z + z), d = { x: (s.dir.x + x) / l, y: (s.dir.y + y) / l, z: (s.dir.z + z) / l }, { t } = cast(o, d, s.dist - 0.06); if (t < s.dist - 0.06 && !onBox(box[i], { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t })) return 'đạn toả có thể quệt món đứng trước';
  }
  return '';
}
/** Từ `eye` (không có thì từ camera của máy g) tới điểm pt có vướng gì không: trả tên thứ vướng, '' là thông. Dò trong thế giới va chạm dựng lại từ shared/, là luật của server,
 *  độc lập với code ngắm của client; nhìn từ camera thì dò thêm từng mặt tam giác của cảnh. Bỏ qua món `skip`. `body` = người đang giả món skip, cũng là vật chắn. */
async function clear(g, pt, skip, body = null, eye = null) {
  const c = await g.get(([pt, skip, eye]) => {
    const G = __game, C = G.gfx.camera.position, a = C.clone().set(pt.x, pt.y, pt.z), to = a.sub(C), far = to.length(), slots = [...G.stage.slots.entries()], out = { id: G.stage.map.id, seed: G.stage.map.seed, cam: { x: C.x, y: C.y, z: C.z }, by: '' };
    if (!eye) for (const mesh of new Set(slots.flatMap(([, l]) => l.map((s) => s.mesh)))) {
      const hit = []; mesh.raycast({ ray: { origin: C.clone(), direction: to.clone().multiplyScalar(1 / far) }, near: 0, far: far - 0.02 }, hit);
      for (const q of hit) { const i = slots.find(([, l]) => l.some((s) => s.mesh === mesh && s.id === q.batchId))[0]; if (i !== skip) out.by = G.stage.map.placed[i].m; }
    }
    return out;
  }, [pt, skip, eye]);
  if (c.by) return c.by;
  const { map, W, box } = worldOf(c.id, c.seed);
  const o = eye ?? c.cam, l = Math.hypot(pt.x - o.x, pt.y - o.y, pt.z - o.z), d = { x: (pt.x - o.x) / l, y: (pt.y - o.y) / l, z: (pt.z - o.z) / l };
  // tường, cây cao gần thợ săn thì game khoét mờ và cho tia nhìn xuyên qua
  const h = W.raycast(o, d, l, (s) => s.kind === 'p' && (s.ref === skip || (!eye && !!map.placed[s.ref].occlude))); if (h.t < l - 0.02) return `khung va chạm của ${h.solid?.kind === 'p' ? map.placed[h.solid.ref].m : h.solid?.kind ?? 'sàn'}`;
  for (const [i, p] of map.placed.entries()) if (i !== skip && p.prop && rayBox(o, d, box[i], l) < l - 0.02) return `khung va chạm của ${p.m}`;
  return body && rayBox(o, d, hitOf(map.placed[skip].m, body.x, body.y, body.z, body.yaw, 1, -1), l) < l - 0.02 ? 'chính người giả dạng' : '';
}
/** Chỗ m có cách đường xe chạy trong map hơn 2,5 mét không: xe đi qua là hất người đi. */
async function offRoad(g, m) {
  const c = await g.get(() => ({ id: __game.stage.map.id, seed: __game.stage.map.seed }));
  return worldOf(c.id, c.seed).map.movers.every(({ path }) => path.every(([x, z], i) => { const [x2, z2] = path[(i + 1) % path.length], dx = x2 - x, dz = z2 - z, k = Math.max(0, Math.min(1, ((m.x - x) * dx + (m.z - z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(m.x - x - dx * k, m.z - z - dz * k) > 2.5; }));
}
/** Điểm p của thế giới nằm ở đâu trên màn. */
const onScreen = (g, p) => g.get((p) => { const C = __game.gfx.camera, v = C.position.clone().set(p.x, p.y, p.z).project(C); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, p);
const STICK = [110, 250];
/** Đi bằng cần ảo về phía (x, z) của thế giới. until: hàm trả true thì dừng. */
async function walkTo(g, goal, near, ms = 9000) {
  const h = g.p.viewportSize().height; let t0 = Date.now(), stuck = 0, last = null; await g.down(1, STICK[0], h - 90);
  while (Date.now() - t0 < ms) {
    const q = await g.get((G0) => { const m = __game.pred.m, y = __game.rig.yaw, t = typeof G0 === 'number' ? __game.remotes.latest.get(G0) : G0; if (!t) return null; const dx = t.x - m.x, dz = t.z - m.z; return { d: Math.hypot(dx, dz), r: dx * Math.cos(y) - dz * Math.sin(y), f: -dx * Math.sin(y) - dz * Math.cos(y), x: m.x, z: m.z, dead: !!(__game.remotes.latest.get(__game.me)?.f & 8) }; }, goal);
    if (!q || q.dead || q.d < near) break;
    stuck = last && Math.hypot(q.x - last.x, q.z - last.z) < 0.12 ? stuck + 1 : 0; last = q;
    const a = Math.atan2(q.f, q.r) + (stuck > 2 ? (Math.random() < 0.5 ? 1.4 : -1.4) : 0); await g.move(1, STICK[0] + Math.cos(a) * 60, h - 90 - Math.sin(a) * 60);
    if (stuck > 2) await g.tap('.t-jump', 4);
    await sleep(stuck > 2 ? 350 : 110);
  }
  await g.up(1);
}

// ───────── Menu, sảnh ─────────
async function menu() {
  const g = await open('menu'), { p } = g;
  await g.wait(600); await g.sweep('menu', '.menu'); await noKeys(g, 'menu');
  await g.tap('.menu .btn:has-text("Cách chơi")'); await g.sweep('cach-choi', '.dialog'); await noKeys(g, 'cách chơi');
  await g.tap('.dialog .btn:has-text("Đóng")'); await g.tap('.menu .btn:has-text("Cài đặt")'); await g.sweep('cai-dat', '.dialog'); await g.tap('.dialog .btn:has-text("Đóng")');
  // Bàn phím ảo: màn thấp hẳn đi rồi trả về
  const shape = () => g.get(() => [...document.querySelectorAll('.menu .card, .menu .btn')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }).join('|') + scrollY);
  const s0 = await shape(); await g.tap('.menu input.field'); check('[menu] chạm ô tên thì gõ được', await g.get(() => document.activeElement?.tagName === 'INPUT'));
  await p.keyboard.insertText('Bé Na'); await g.size([667, 150, 0, 0]); await g.shot('go-ten');
  const vis = await g.get(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  await g.size(SIZES[1]); await g.get(() => document.activeElement.blur()); await g.wait(250); check('[menu] bàn phím ảo đóng thì bố cục về như cũ, ô đang gõ không bị che', vis && s0 === (await shape()), { vis });
  await lobby(g, 'Căn hộ', { 'Thêm bot cho đủ': 12 }); await g.wait(500);
  await g.sweep('sanh', '.lobby'); await noKeys(g, 'sảnh');
  // Mọi cột cuộn tới được
  for (const s of SIZES) { await g.size(s); const bad = await g.get(async () => { const L = document.querySelector('.lobby'), out = []; for (const e of L.querySelectorAll('.players li, .map-card, .mode-card, .stepper .btn, .chat-card input')) { e.scrollIntoView({ block: 'center' }); await new Promise(requestAnimationFrame); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!e.contains(t) && !t?.contains(e)) out.push(e.textContent.slice(0, 20)); } L.scrollTop = 0; return out; }); check(`[menu] sảnh ${s[0]}x${s[1]}: mọi mục cuộn tới và chạm được`, !bad.length, bad.join()); }
  await g.size(SIZES[1]);
  await g.tap('.chat-card input'); await p.keyboard.insertText('xin chào'); await g.size([667, 150, 0, 0]); await g.shot('go-chat-sanh');
  const ok = await g.get(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.tagName === 'INPUT' && r.top >= 0 && r.bottom <= innerHeight; });
  await g.tap('.chat-card .btn'); await g.wait(200); await g.size(SIZES[1]); check('[menu] chat ở sảnh gửi được khi bàn phím ảo mở', ok && (await g.get(() => document.querySelector('.lobby .log').textContent.includes('xin chào'))));
  await g.get(() => document.activeElement.blur());
  // Màn tải: model về chậm để kịp soi
  await p.route('**/models/**', async (r) => { await sleep(2500); await r.continue().catch(() => {}); }); await g.tap('.map-card:has-text("Trạm vũ trụ")'); await g.wait(100); await g.tap('.actions .btn.primary');
  await p.waitForFunction(() => !document.querySelector('.loading').hidden, null, { timeout: 5000 }); 
  { const s = SIZES[0]; await g.size(s); const r = await g.get(() => document.querySelector('.loading').hidden) ? null : await p.evaluate(scan, { root: '.loading', safe: s }); await g.shot('tai'); check('[menu] màn tải 568x320', !r?.length, r ? r.join('; ') : 'tải xong trước khi kịp đo'); }
  await g.size(SIZES[1]);
  await p.unroute('**/models/**'); await p.waitForFunction(() => __game.playing && __game.self, null, { timeout: 30000 }); await g.wait(300); await g.tap('.t-pause'); await g.tap('.pause-card .btn:has-text("Rời phòng")'); await g.wait(400); check('[menu] rời phòng về menu', await g.get(() => !document.querySelector('.menu').hidden));
  await g.tap('.menu a.home'); await p.waitForURL(`${BASE}/`, { timeout: 10000 }).catch(() => {}); check('[menu] link Về sảnh', new URL(p.url()).pathname === '/', p.url());
  check('[menu] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}

// ───────── Hết vòng, chung cuộc ─────────
async function end() {
  const g = await open('end'), { p } = g;
  await lobby(g, 'Căn hộ', { 'Thêm bot cho đủ': 12, 'Thời gian trốn': 10, 'Thời gian săn': 60, 'Số thợ săn': 6, 'Trình độ bot': 2, 'Số vòng': 1 }); await g.tap('.actions .btn.primary');
  // Trận một vòng, đông người: chờ hết để soi băng kết quả và bục
  await p.waitForFunction(() => __game.room.phase === 'roundEnd', null, { timeout: 110000 }); await g.wait(500); await g.sweep('ket-vong', '.game'); 
  await p.waitForFunction(() => __game.room.phase === 'matchEnd', null, { timeout: 15000 }); await g.wait(600); await g.sweep('chung-cuoc', '.match'); await noKeys(g, 'chung cuộc');
  await p.waitForFunction(() => __game.room.phase === 'lobby', null, { timeout: 20000 }); await g.tap('.lobby-top .btn:has-text("Rời phòng")'); await g.wait(400); check('[end] về menu', await g.get(() => !document.querySelector('.menu').hidden));
  check('[end] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}

// ───────── Phe đồ vật ─────────
async function prop() {
  const g = await open('prop'), { p } = g, H = SIZES[1][1];
  await lobby(g, 'Làng', { 'Thời gian trốn': 60, 'Thời gian săn': 300, 'Số thợ săn': 2, 'Thêm bot cho đủ': 6 }); await start(g, 'prop'); await watch(g);
  await g.wait(500); await noKeys(g, 'HUD đồ vật'); await g.sweep('hud', '.game');
  // Đi, chạy
  let a = await me(g); await g.down(1, 110, H - 90); await g.move(1, 140, H - 90); await g.wait(600); let c = await me(g); const walk = far(a, c) / 0.6;
  check('[prop] đẩy nhẹ cần: đi bộ, không chạy, không lướt', walk > 0.8 && !(c.f & 16) && !(await mine(g, 'dash')).length, `${walk.toFixed(1)} m/s`);
  await g.move(1, 50, H - 90); await g.wait(700); c = await me(g); check('[prop] đẩy hết cỡ: chạy nhanh, không tự lướt', !!(c.f & 16) && c.stamina < 1 && !(await mine(g, 'dash')).length, `thể lực ${c.stamina.toFixed(2)}`);
  await g.tap('.t-dash', 2); await g.wait(120); check('[prop] nút lướt khi đang chạy', (await mine(g, 'dash')).length === 1 && (await me(g)).dash > 0); await g.up(1);
  // Nhảy đôi
  await g.wait(400); a = await me(g); await g.tapAt(...Object.values(await g.box('.t-jump')), 2, 40); await sleep(170); await g.tapAt(...Object.values(await g.box('.t-jump')), 2, 40); let top = 0; for (let i = 0; i < 12; i++) { top = Math.max(top, (await me(g)).y - a.y); await sleep(30); } await g.wait(500);
  const jumps = (await mine(g, 'jump')).length; check('[prop] nhảy đôi cao hơn một cú nhảy (1,76 m)', top > 1.9, `${top.toFixed(2)} m, ${jumps} lần nhảy`);
  // Camera
  a = await me(g); await g.down(3, 330, 130); await g.drag(3, 90, 0); await g.up(3); c = await me(g); check('[prop] kéo một ngón bên phải xoay camera', Math.abs(c.rig - a.rig) > 0.4, (c.rig - a.rig).toFixed(2));
  await g.down(3, 340, 130); await g.down(4, 420, 130); for (let i = 1; i <= 6; i++) { await g.move(3, 340 - i * 8, 130); await g.move(4, 420 + i * 8, 130); await sleep(16); } await g.up(3); await g.up(4); const z = await me(g); check('[prop] chụm hai ngón phóng to', z.dist < c.dist - 3, `${c.dist.toFixed(1)} → ${z.dist.toFixed(1)}`);
  await g.down(3, 290, 130); await g.down(4, 450, 130); for (let i = 1; i <= 6; i++) { await g.move(3, 290 + i * 7, 130); await g.move(4, 450 - i * 7, 130); await sleep(16); } await g.up(3); await g.up(4); await g.wait(500);
  // Biến hình: chạm lệch 14px vẫn trúng món với tới được
  let l = (await items(g)).filter((q) => q.d < 6.5 && q.wy < 1); if (!l.length) { const [q] = await items(g); await walkTo(g, { x: q.wx, z: q.wz }, 3); await g.wait(500); l = (await items(g)).filter((e) => e.d < 6.5); }
  const farItem = (await items(g)).filter((q) => q.d > 11).pop();
  if (farItem) { const n = (await mine(g, 'morph')).length, all = (await events(g, 'morph')).length; await g.tapAt(farItem.x, farItem.y); await g.wait(200); const m = await g.get(() => document.querySelector('.prompt').innerText + ' / ' + document.querySelector('.toasts').innerText), same = (await mine(g, 'morph')).length === n; await g.shot('mon-o-xa'); check('[prop] chạm món ở xa: chỉ báo, không biến', same && m.includes('lại gần hơn'), `${m.replace(/\n/g, ' ')} (bot biến hình đúng lúc đó: ${(await events(g, 'morph')).length - all} lần)`); }
  await g.wait(1300); let hit = 0, tries = 0;
  for (const q0 of l.slice(0, 5)) { const q = (await items(g)).find((e) => e.i === q0.i); if (!q || q.d > 6.8) continue; tries++; const n = (await mine(g, 'morph')).length; await g.tapAt(q.x + 9, q.y - 9); await g.wait(350); const e = (await mine(g, 'morph')).slice(n); if (e.some((x) => x.d)) hit++; await g.wait(1150); }
  c = await me(g); await g.shot('bien-hinh'); check('[prop] chạm lệch 13px vẫn biến thành đồ trong tầm', hit > 0 && !!c.d, `${hit}/${tries} lần, đang là ${c.d}`);
  // Khoá, xoay nấc
  await g.wait(300); await g.tap('.t-lock'); await g.wait(300); a = await me(g); await g.sweep('hud-khoa', '.game'); await g.tap('.t-right'); await g.tap('.t-right'); await g.wait(500); c = await me(g);
  check('[prop] khoá hướng và xoay hai nấc 15°', !!(c.f & 32) && Math.abs(Math.abs(c.yaw - a.yaw) - Math.PI / 6) < 0.03, `${(((c.yaw - a.yaw) * 180) / Math.PI).toFixed(1)}°`); await g.tap('.t-lock');
  // Kỹ năng: mồi nhử → hoán đổi → ngẫu nhiên → tàng hình → hoá đá → bom choáng
  const ab = async (id, label) => { await g.tap(`.token[aria-label="${label}"]`); await g.wait(350); check(`[prop] kỹ năng ${label}`, (await mine(g, 'ability')).some((e) => e.k === id), await g.get(() => document.querySelector('.prompt:not([hidden])')?.innerText ?? '')); };
  await ab('decoy', 'Mồi nhử'); await walkTo(g, { x: (await me(g)).x + 3, z: (await me(g)).z }, 1, 900); await ab('swap', 'Hoán đổi'); await ab('random', 'Ngẫu nhiên'); await ab('cloak', 'Tàng hình'); await ab('shield', 'Hoá đá');
  a = await me(g); await g.tap('.token[aria-label="Bom choáng"]'); await g.wait(350); let pr = (await mine(g, 'proj')).filter((e) => e.kind === 'flash'); const ang = (e) => Math.atan2(e.vx, e.vz), diff = (x, y) => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y)));
  check('[prop] bom choáng, chạm nhanh: ném theo hướng đang nhìn', pr.length === 1 && diff(ang(pr[0]), a.yaw) < 0.12, pr[0] && `lệch ${((diff(ang(pr[0]), a.yaw) * 180) / Math.PI).toFixed(1)}°`);
  // Khiêu khích, biểu cảm
  await g.tap('.token[aria-label="Khiêu khích"]'); await g.wait(200); await g.sweep('banh-xe', '.wheel'); await noKeys(g, 'bánh xe'); await g.tap('.wheel-item.taunt:has-text("Meo")'); await g.wait(300); check('[prop] bánh xe: chọn Meo~', (await mine(g, 'taunt')).some((e) => e.k === 1) && (await g.get(() => document.querySelector('.wheel').hidden)));
  await g.tap('.token[aria-label="Khiêu khích"]'); await g.tap('.wheel-item.emote:has-text("Vẫy")'); await g.wait(300); check('[prop] biểu cảm Vẫy gọi', (await mine(g, 'emote')).some((e) => e.k === 1));
  await g.tap('.token[aria-label="Khiêu khích"]'); await g.tapAt(330, 130); await g.wait(200); check('[prop] chạm ngoài thì đóng bánh xe', await g.get(() => document.querySelector('.wheel').hidden));
  // Bảng điểm, chat, tạm dừng
  await g.tap('.t-score'); await g.wait(150); await g.sweep('bang-diem', '.score'); await g.tapAt(20, 360); await g.wait(150); check('[prop] bảng điểm mở và đóng', await g.get(() => document.querySelector('.score').hidden));
  await g.tap('.t-chat'); await g.wait(200); await p.keyboard.insertText('trốn kỹ nha'); await g.size([667, 150, 0, 0]); const cv = await g.get(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.tagName === 'INPUT' && r.top >= 0 && r.bottom < innerHeight; }); await g.shot('chat-mo'); await g.tap('.chat-input .btn'); await g.size(SIZES[1]); await g.tapAt(330, 200); await g.wait(400);
  check('[prop] chat gửi được, ô gõ không bị bàn phím ảo che, chạm ngoài thì đóng', cv && (await g.get(() => document.querySelector('.game-chat .log').textContent.includes('trốn kỹ nha') && document.querySelector('.chat-input').hidden)));
  await g.tap('.t-pause'); await g.wait(150); await g.sweep('tam-dung', '.pause'); await g.tap('.pause-card .btn.teal'); check('[prop] tạm dừng rồi tiếp tục', await g.get(() => document.querySelector('.pause').hidden));
  // Kéo từ ô bom để chọn hướng
  await p.waitForFunction(() => (__game.self.cd.flash ?? 0) < __game.net.time, null, { timeout: 12000 }); const fb = await g.box('.token[aria-label="Bom choáng"]'), rig = await g.get(() => __game.rig.yaw); await g.down(5, fb.x, fb.y); await g.drag(5, -60, 0); await g.wait(120); await g.shot('chon-huong-nem'); await g.up(5); await g.wait(350); pr = (await mine(g, 'proj')).filter((e) => e.kind === 'flash');
  const want = Math.atan2(-Math.cos(rig), Math.sin(rig)); check('[prop] bom choáng, kéo sang trái: ném đúng hướng kéo', pr.length === 2 && diff(ang(pr[1]), want) < 0.12, pr[1] && `lệch ${((diff(ang(pr[1]), want) * 180) / Math.PI).toFixed(1)}°`);
  // Tương tác
  const it = await g.get(() => { const m = __game.pred.m; return __game.stage.map.interact.filter((i) => !i.locked && Math.abs(i.y - m.y) < 2 && !['teleport', 'heal'].includes(i.kind)).sort((a, c) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(c.x - m.x, c.z - m.z)).map((i) => ({ id: i.id, x: i.x, z: i.z, r: i.reach })); });
  for (const q of it.slice(0, 4)) { await walkTo(g, q, q.r * 0.7, 6000); if (await p.locator('.t-use').isVisible()) break; }
  if (check('[prop] nút tương tác hiện khi lại gần', await p.locator('.t-use').isVisible())) { await g.shot('tuong-tac'); await g.tap('.t-use'); await g.wait(300); check('[prop] chạm nút tương tác', (await mine(g, 'use')).length > 0); }
  check('[prop] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}

// ───────── Bị hạ: theo dõi, ám đồ ─────────
async function ghost() {
  const g = await open('ghost'), { p } = g; let a;
  await lobby(g, 'Làng', { 'Thời gian trốn': 10, 'Thời gian săn': 300, 'Số thợ săn': 3, 'Thêm bot cho đủ': 9, 'Trình độ bot': 2 }); await start(g, 'prop'); await watch(g);
  // Chết: ra chỗ thợ săn đứng cho bắn
  await p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 60000 }); const t0 = Date.now(), dead = () => g.get(() => !!(__game.remotes.latest.get(__game.me)?.f & 8));
  while (Date.now() - t0 < 100000 && !(await dead())) { const id = await g.get(() => { const m = __game.pred.m; return [...__game.remotes.latest.values()].filter((s) => __game.room.players.find((q) => q.id === s.id)?.team === 'hunter' && !(s.f & 8)).sort((a, c) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(c.x - m.x, c.z - m.z))[0]?.id; }); if (id) await walkTo(g, id, 2.5, 5000); await sleep(200); }
  if (!check('[ghost] bị hạ', await dead(), `${Math.round((Date.now() - t0) / 1000)} giây`)) return;
  await g.wait(600); await g.sweep('theo-doi', '.game'); await noKeys(g, 'theo dõi'); const who = () => p.locator('.spectator strong').innerText(), w0 = await who(); await g.tap('.t-next'); await g.wait(300); check('[ghost] đổi người theo dõi', w0 !== (await who()), `${w0} → ${await who()}`);
  // Chết đúng lúc nhấc ngón khỏi cần đi thì cú nhấc đó thành một cú chạm ám và bắt đầu hồi chiêu (HAUNT_CD): chờ hồi xong mới đếm
  await p.waitForFunction(() => (__game.self?.haunt ?? 0) <= __game.net.time, null, { timeout: 9000 }); await g.wait(300); const n0 = (await events(g, 'haunt')).length; let q; for (const e of (await items(g)).slice(0, 4)) { q = (await items(g)).find((x) => x.i === e.i) ?? e; await g.tapAt(q.x, q.y); await g.wait(400); if ((await events(g, 'haunt')).length > n0) break; } const hs = await events(g, 'haunt'); check('[ghost] hồn ma chạm món đồ để ám', hs.length > n0, hs.at(-1) && `món ${hs.at(-1).i}, chạm món ${q.i}`); await g.shot('am-do');
  a = await me(g); await g.down(3, 330, 130); await g.drag(3, 90, 0); await g.up(3); check('[ghost] theo dõi vẫn xoay được camera', Math.abs((await me(g)).rig - a.rig) > 0.4);
  check('[ghost] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}

// ───────── Phe thợ săn ─────────
/** Kéo ngón trên vùng ngắm tới khi tâm ở (x, y); vòng kín như mắt người. */
async function aimAt(g, x, y, id = 3) {
  const [W, H] = [g.p.viewportSize().width, g.p.viewportSize().height];
  for (let k = 0; k < 30; k++) {
    const q = await g.get(() => [__game.ctl.mx, __game.ctl.my]), dx = x - q[0], dy = y - q[1]; if (Math.hypot(dx, dy) < 1.2) return;
    const l = Math.min(1, 90 / Math.hypot(dx, dy)), sx = W * 0.55, sy = H * 0.45, ux = dx * l, uy = dy * l, u = Math.hypot(ux, uy);
    await g.down(id, sx, sy); await g.move(id, sx + (ux / u) * 11, sy + (uy / u) * 11); await sleep(20); // 11px đầu là vùng chết của cú chạm
    const n = Math.max(3, Math.round(u / 3)); for (let i = 1; i <= n; i++) { await g.move(id, sx + (ux / u) * 11 + (ux * i) / n, sy + (uy / u) * 11 + (uy * i) / n); await sleep(17); }
    await sleep(40); await g.up(id);
  }
}
/** Điểm v cách hộp bao của món o bao xa (mét), 0 = nằm trên món. */
const SIZE = JSON.parse(fs.readFileSync(new URL('../../../packages/assets/kaykit.json', import.meta.url), 'utf8'));
function outside(v, o) {
  const [w, h, d] = SIZE[o.m].s, a = (o.r * Math.PI) / 180, x = v.x - o.x, z = v.z - o.z, c = Math.cos(a), s = Math.sin(a);
  return Math.hypot(Math.max(0, Math.abs(x * c - z * s) - w / 2), Math.max(0, o.y - v.y, v.y - o.y - h), Math.max(0, Math.abs(x * s + z * c) - d / 2));
}
async function hunter() {
  // mình là thợ săn duy nhất: có bot thợ săn thì chúng bắt hết đồ vật, vòng kết thúc giữa lúc đo và game chặn bắn
  const g = await open('hunter'), { p } = g, H = SIZES[1][1];
  await lobby(g, 'Làng', { 'Thời gian trốn': 10, 'Thời gian săn': 300, 'Phạt bắn nhầm': 0, 'Số thợ săn': 1, 'Thêm bot cho đủ': 4, 'Trình độ bot': 0 }); await start(g, 'hunter'); await watch(g);
  await g.sweep('bit-mat', '.game', [SIZES[0], SIZES[3]]); await noKeys(g, 'bịt mắt');
  await p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 20000 }); await g.wait(2700); await noKeys(g, 'HUD thợ săn'); await g.sweep('hud', '.game');
  const look = () => g.get(() => { const e = document.querySelector('.cross'), c = getComputedStyle(e); return [e.className, c.width, c.height, c.opacity, c.filter, c.backgroundImage.length, c.animationName, e.children.length].join(); });
  // Tâm ngắm: dấu trên màn, điểm ngắm 3D và toạ độ gửi đi là một
  const looks = new Set(); let worst = 0; for (const [x, y] of [[220, 90], [420, 130], [330, 260], [500, 70]]) { await aimAt(g, x, y); await g.wait(500); worst = Math.max(worst, await g.get(() => { const G = __game, C = G.gfx.camera, v = C.position.clone().set(G.aim.x, G.aim.y, G.aim.z).project(C), r = document.querySelector('.cross').getBoundingClientRect(); return Math.hypot(((v.x + 1) / 2) * innerWidth - r.x - r.width / 2, ((1 - v.y) / 2) * innerHeight - r.y - r.height / 2); })); looks.add(await look()); }
  for (const q0 of (await items(g)).slice(0, 4)) { await aimAt(g, q0.x, q0.y); await g.wait(200); looks.add(await look()); } check('[hunter] tâm ngắm vẽ y hệt nhau dù trỏ vào sàn hay món đồ', looks.size === 1, `${looks.size} kiểu`);
  check('[hunter] tâm trên màn hình trùng điểm ngắm 3D (< 1px)', worst < 1, `lệch nhiều nhất ${worst.toFixed(3)}px`);
  let a = await me(g); await g.down(3, 300, 200); await g.drag(3, 800, -600, 8); await g.up(3); let c = await me(g); check('[hunter] tâm kẹp trong màn hình', c.cx <= 667 - 8 && c.cy >= 8 && c.cx > a.cx, [c.cx, c.cy]);
  a = await me(g); const n0 = (await events(g, 'shot')).filter((e) => e.id).length; await g.tapAt(300, 120); await g.wait(300); c = await me(g); check('[hunter] chạm lên cảnh không bắn, không dời tâm', a.cx === c.cx && a.ammo.join() === c.ammo.join());
  // Bắn trúng đúng món đã chọn, từng vũ khí
  const names = ['Nỏ liên thanh', 'Nỏ hoa cải', 'Nỏ hạng nặng', 'Gậy cầu phép'], ID = await g.get(() => __game.me);
  for (let w = 0; w < 4; w++) {
    await g.tap(`.weapon[aria-label="${names[w]}"]`); await g.wait(250); const on = await g.get((n) => document.querySelector(`.weapon[aria-label="${n}"]`).classList.contains('sel') ? __game.remotes.latest.get(__game.me).w : -1, names[w]);
    let good = 0, shots = 0, note = [];
    for (let k = 0; k < 16 && shots < 2; k++) {
      const l = (await items(g)).filter((q) => q.d > 2.5 && q.d < (w === 1 ? 8 : 13) && q.y < 300); if (!l.length) { const q = (await items(g)).find((e) => e.d > 3); await walkTo(g, { x: q.wx, z: q.wz }, 4, 3000); await g.wait(500); continue; }
      const q0 = l[(k * 3 + w) % l.length]; await aimAt(g, q0.x, q0.y); await g.wait(450); for (let r = 0; r < 2; r++) { const q = (await items(g)).find((e) => e.i === q0.i); if (q) await aimAt(g, q.x, q.y); await g.wait(300); }
      const o = await g.get((i) => { const q = __game.stage.map.placed[i]; return { x: q.x, y: q.y, z: q.z, r: q.r, m: q.m }; }, q0.i);
      // Đường đạn báo thông (không có dấu ✕) thì mới tính: đúng luật như bản chuột
      const st = await g.get(() => { const G = __game; let x = false; G.gfx.scene.traverse((s) => { if (s.isSprite && s.renderOrder === 22 && s.visible) x = true; }); return { x }; }); if (outside(await g.get(() => ({ ...__game.aim })), o) > 0.15 || st.x) continue; // tâm phải nằm trên món (chưa vỡ) và không có dấu ✕ báo bị chắn
      const why = await sure(g, w, q0.i); if (why) { console.log('  bỏ qua', names[w], '→', o.m, why); continue; }
      const state = () => g.get(() => { const G = __game, s = G.remotes.latest.get(G.me); return { đứng: [G.pred.m.x, G.pred.m.y, G.pred.m.z].map((v) => +v.toFixed(2)).join(), quanhMón: [...G.remotes.latest.values()].filter((q) => q.id !== G.me).map((q) => [q.id, q.d, +q.x.toFixed(1), +q.z.toFixed(1), q.f].join(' ')), vòng: G.room.round, pha: G.room.phase, súng: s?.w, đạn: G.self?.ammo.join(), nạp: G.self?.reload, choáng: +(G.self?.m.stun ?? 0).toFixed(2), máu: s?.hp, chết: !!(s?.f & 8), tâm: [G.ctl.mx, G.ctl.my].map(Math.round).join(), ngắm: [G.aim.x, G.aim.y, G.aim.z].map((v) => +v.toFixed(2)).join() }; });
      const m0 = await g.get(() => { __game.sent.length = 0; return __game.log.length; }), s0 = await state(); await g.tap('.t-fire', 6); await g.wait(w === 3 ? 900 : 350); shots++; const s1 = await state(), sent = await g.get(() => __game.sent.join());
      const e = await g.get(([m0, id]) => __game.log.slice(m0).filter((e) => (e.e === 'shot' && e.id === id) || e.e === 'boom' || (e.e === 'proj' && e.id === id)), [m0, ID]);
      const pts = e.flatMap((v) => (v.e === 'shot' ? v.hits : v.e === 'boom' ? [v] : [])), d = Math.min(99, ...pts.map((v) => outside(v, o)));
      // Nỏ liên thanh và nỏ hoa cải có độ toả ngẫu nhiên: xét chỗ đường đạn đi sát món nhất, cho lệch đúng bằng độ toả ở cự ly đó
      const path = Math.min(d, ...e.filter((v) => v.e === 'shot').flatMap((v) => v.hits.flatMap((q) => { const a = v.via ?? v.from; return Array.from({ length: 60 }, (_, i) => outside({ x: a.x + ((q.x - a.x) * i) / 59, y: a.y + ((q.y - a.y) * i) / 59, z: a.z + ((q.z - a.z) * i) / 59 }, o)); })));
      if (path < 0.4 + [0.02, 0.13, 0, 0][w] * q0.d) good++; else console.log('  phát hụt', o.m, JSON.stringify({ trước: s0, sau: s1, đãGửi: sent, món: [o.x, o.y, o.z].map((v) => +v.toFixed(2)), sựKiện: e.map((v) => [v.e, v.x, v.y, v.z, v.hits?.[0], v.from ?? [v.vx, v.vy, v.vz], v.via, v.turn && 'vòng']) })); note.push(`${o.m.split('/')[1]} ${path.toFixed(2)}m`); await g.wait(w === 2 ? 900 : 700);
    }
    check(`[hunter] ${names[w]}: chọn bằng cách chạm ô, bắn trúng món đã ngắm`, on === w && good > 0 && good === shots, `${good}/${shots} phát: ${note.join(', ')}`);
  }
  await g.shot('ban'); check('[hunter] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}
async function gestures() {
  const g = await open('gestures'), { p } = g, H = SIZES[1][1]; let a, c;
  await lobby(g, 'Làng', { 'Thời gian trốn': 10, 'Thời gian săn': 300, 'Phạt bắn nhầm': 0, 'Số thợ săn': 1, 'Thêm bot cho đủ': 4, 'Trình độ bot': 0 }); await start(g, 'hunter'); await watch(g); const ID = await g.get(() => __game.me);
  await p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 20000 }); await g.wait(500);
  // Vừa đi vừa ngắm vừa giữ bắn: ba ngón
  await g.tap('.weapon[aria-label="Nỏ liên thanh"]'); await g.tap('.t-reload'); await g.wait(1700); check('[gestures] nút nạp đạn', (await me(g)).ammo[0] === 24, (await me(g)).ammo.join());
  a = await me(g); const fb = await g.box('.t-fire'); await g.down(1, 110, H - 90); await g.move(1, 110, H - 150); await g.down(6, fb.x, fb.y); await g.down(3, 380, 170); await g.drag(3, 90, -40, 20, 45); await g.shot('ba-ngon'); c = await me(g);
  const act = await g.get(() => ({ v: { ...__game.ctl.walk }, fire: __game.ctl.fire })); check('[gestures] ba ngón cùng lúc: đi, dời tâm, bắn liên tục', far(a, c) > 1.5 && Math.abs(c.cx - a.cx) > 40 && a.ammo[0] - c.ammo[0] >= 4 && act.fire, `đi ${far(a, c).toFixed(1)}m, tâm dời ${(c.cx - a.cx).toFixed(0)}px, ${a.ammo[0] - c.ammo[0]} phát`);
  await g.up(3); a = await me(g); await g.drag(6, -60, -30, 10); c = await me(g); check('[gestures] kéo ngay trên nút bắn cũng dời tâm', c.cx < a.cx - 30, `${(c.cx - a.cx).toFixed(0)}px`); await g.up(6); await g.up(1); await g.wait(200); const am = (await me(g)).ammo[0]; await g.wait(500); check('[gestures] nhả nút là ngừng bắn', am === (await me(g)).ammo[0]);
  // Kéo tâm không sinh thêm tin nhắn
  const count = async (f) => { const n = g.sent, t = Date.now(); await f(); return ((g.sent - n) * 1000) / (Date.now() - t); }; const idle = await count(() => g.wait(2500)); await g.down(3, 380, 170); const drag = await count(async () => { for (let i = 0; i < 6; i++) await g.drag(3, i % 2 ? -120 : 120, 0, 20, 16); }); await g.up(3); check('[gestures] kéo tâm không tăng tin nhắn gửi đi', drag < idle * 1.1 + 1, `đứng yên ${idle.toFixed(1)}/s, đang kéo ${drag.toFixed(1)}/s`);
  // Hai ngón: xoay và phóng, tâm đứng yên
  a = await me(g); await g.down(3, 330, 170); await g.down(4, 430, 170); for (let i = 1; i <= 8; i++) { const t = (i * Math.PI) / 24; await g.move(3, 380 - Math.cos(t) * (50 + i * 3), 170 - Math.sin(t) * (50 + i * 3)); await g.move(4, 380 + Math.cos(t) * (50 + i * 3), 170 + Math.sin(t) * (50 + i * 3)); await sleep(16); } await g.wait(60); await g.up(3); c = await me(g); await g.drag(4, 20, 20, 3); await g.up(4); await g.wait(60); const e2 = await me(g); check('[gestures] nhấc lệch hai ngón không hất tâm', e2.cx === a.cx && e2.cy === a.cy);
  check('[gestures] xoay hai ngón 60° xoay camera 60°, xoè thì phóng to, tâm không dời', Math.abs(c.rig - a.rig - Math.PI / 3) < 0.12 && c.dist < a.dist && c.cx === a.cx && c.cy === a.cy, `${(((c.rig - a.rig) * 180) / Math.PI).toFixed(0)}°, ${a.dist.toFixed(1)} → ${c.dist.toFixed(1)}`);
  // Kỹ năng
  const calm = () => p.waitForFunction(() => __game.self?.m.stun <= 0 && !(__game.remotes.latest.get(__game.me).f & 8), null, { timeout: 12000 }); // bot ném bom choáng thì chờ hết choáng
  await aimAt(g, 330, 110); for (const [id, label] of [['scan', 'Sóng dò'], ['grenade', 'Lựu đạn'], ['trap', 'Bẫy kẹp'], ['drone', 'Chim mồi'], ['rally', 'Thần tốc'], ['hammer', 'Bổ rìu']]) { await calm(); a = await me(g); const aim = await g.get(() => ({ ...__game.aim })); await g.tap(`.token[aria-label="${label}"]`); await g.wait(350); const e = (await events(g, 'ability')).some((q) => q.k === id && q.id === ID); let v = ''; if (id === 'grenade') { const q = (await events(g, 'proj')).find((x) => x.kind === 'grenade' && x.id === ID), d = q && Math.abs(Math.atan2(Math.sin(Math.atan2(q.vx, q.vz) - Math.atan2(aim.x - a.x, aim.z - a.z)), Math.cos(Math.atan2(q.vx, q.vz) - Math.atan2(aim.x - a.x, aim.z - a.z)))); v = `ném lệch tâm ${((d * 180) / Math.PI).toFixed(1)}°`; check('[gestures] lựu đạn ném theo tâm ngắm', d < 0.1, v); } check(`[gestures] kỹ năng ${label}`, e); }
  await calm(); await g.tap('.t-dash'); await g.wait(200); check('[gestures] nút lướt', (await me(g)).dash > 0);
  await g.tap('.t-emote'); await g.wait(150); await g.tap('.wheel-item.emote:has-text("Ăn mừng")'); await g.wait(250); check('[gestures] biểu cảm', (await events(g, 'emote')).some((e) => e.id === ID));
  await g.tap('.t-pause'); await g.tap('.pause-card .btn:has-text("Cách chơi")'); await g.wait(150); await noKeys(g, 'cách chơi trong trận'); await g.tap('.dialog .btn:has-text("Đóng")'); await g.tap('.pause-card .btn:has-text("Rời phòng")'); await g.wait(500); check('[gestures] rời phòng về menu', await g.get(() => !document.querySelector('.menu').hidden));
  check('[gestures] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}


// ───────── Bấm lại lần hai: không nút nào kẹt ─────────
async function again() {
  const g = await open('again'), { p } = g, H = SIZES[1][1];
  await lobby(g, 'Làng', { 'Thời gian trốn': 60, 'Thời gian săn': 300, 'Phạt bắn nhầm': 0, 'Số thợ săn': 1, 'Thêm bot cho đủ': 6 }); await start(g, 'prop'); await watch(g); await g.wait(400);
  const l = (await items(g)).filter((q) => q.wy < 1); if (l[0].d > 6) { await walkTo(g, { x: l[0].wx, z: l[0].wz }, 3); await g.wait(500); }
  for (const q0 of (await items(g)).filter((q) => q.d < 6.5).slice(0, 4)) { const q = (await items(g)).find((e) => e.i === q0.i); if (!q) continue; await g.tapAt(q.x, q.y); await g.wait(500); if ((await me(g)).d) break; await g.wait(900); }
  check('[again] chạm món đồ để biến hình', !!(await me(g)).d, (await me(g)).d ?? '');
  const seen = []; for (let i = 0; i < 8; i++) { await g.tap('.t-lock'); await g.wait(260); seen.push(!!((await me(g)).f & 32)); } check('[again] khoá, mở khoá hướng 8 lần liền', seen.every((v, i) => v === (i % 2 === 0)), seen.map((v) => (v ? 'khoá' : 'mở')).join(' '));
  /** bấm hai lần: lần đầu dùng được, lần hai dùng được nữa hoặc báo còn hồi chiêu, tức là nút vẫn nhận ngón */
  const twice = async (id, label, first = true) => {
    const n = async () => (await events(g, 'ability')).filter((e) => e.k === id && e.id === ID).length, said = () => g.get((t) => document.querySelector('.prompt:not([hidden])')?.innerText.includes(t) ?? false, label), sel = `.token[aria-label="${label}"]`;
    const a = await n(); await g.tap(sel); await g.wait(300); const c = await n(); await g.wait(500); await g.tap(sel); await g.wait(250); const two = (await n()) > c || (await said());
    const stuck = await g.get((s) => document.querySelector(s).classList.contains('on'), sel); check(`[again] ô ${label}: bấm hai lần đều nhận`, (!first || c > a) && two && !stuck, `lần 1 ${c > a ? 'dùng' : 'không dùng'}, lần 2 ${two ? 'nhận' : 'không nhận'}`);
  };
  let ID = await g.get(() => __game.me);
  for (const [id, label] of [['decoy', 'Mồi nhử'], ['swap', 'Hoán đổi'], ['random', 'Ngẫu nhiên'], ['flash', 'Bom choáng'], ['cloak', 'Tàng hình'], ['shield', 'Hoá đá']]) { // hoán đổi trước ngẫu nhiên: đổi sang món to hơn thì chỗ mồi nhử có thể quá chật, bị từ chối đúng luật
    if (id === 'swap') await walkTo(g, { x: (await me(g)).x + 3, z: (await me(g)).z }, 1, 900); await twice(id, label);
  }
  const shown = (s) => g.get((q) => !document.querySelector(q).hidden, s), pair = [];
  for (let i = 0; i < 2; i++) { await g.tap('.token[aria-label="Khiêu khích"]'); await g.wait(200); const o = await shown('.wheel'); await g.tap('.wheel-item.taunt:has-text("Bíp")'); await g.wait(200); pair.push(o, !(await shown('.wheel'))); await g.wait(400); } check('[again] bánh xe mở, chọn, hai lượt', pair.every(Boolean) && (await events(g, 'taunt')).filter((e) => e.k === 2).length >= 1);
  pair.length = 0; for (let i = 0; i < 2; i++) { await g.tap('.t-score'); await g.wait(200); pair.push(await shown('.score')); await g.tapAt(20, 360); await g.wait(200); pair.push(!(await shown('.score'))); } check('[again] bảng điểm mở, đóng, hai lượt', pair.every(Boolean));
  // Bảng dựng lại đúng lúc ngón đang đặt: sự kiện nhấc tới phần tử đã gỡ
  await g.tap('.t-score'); await g.wait(200); const tb = await g.box('.score td'); await g.down(7, tb.x, tb.y); await g.get(() => { const s = document.querySelector('.score'); s.replaceChildren(...[...s.childNodes].map((n) => n.cloneNode(true))); }); await g.up(7); await g.wait(150); check('[again] bảng điểm dựng lại lúc đang chạm vẫn đóng được', !(await shown('.score')));
  pair.length = 0; for (let i = 0; i < 2; i++) { await g.tap('.t-chat'); await g.wait(250); pair.push(await g.get(() => document.activeElement.tagName === 'INPUT')); await g.tapAt(330, 210); await g.wait(500); pair.push(!(await shown('.chat-input')) && (await g.get(() => document.activeElement.tagName !== 'INPUT'))); } check('[again] chat mở, chạm ngoài đóng, hai lượt', pair.every(Boolean), pair.join());
  check('[again] nửa đồ vật đo xong khi thợ săn chưa vào', await g.get(() => __game.room.phase === 'hide'), `còn ${await g.get(() => Math.round(__game.room.ends - __game.net.time))} giây trốn`);
  // Đổi phe: trận mới, là thợ săn duy nhất giữa năm đồ vật. Có bot săn cùng thì bot hạ hết đồ vật chỉ sau vài giây, vòng hết giữa lúc đo và ô kỹ năng biến mất
  await g.tap('.t-pause'); await g.tap('.pause-card .btn.primary'); await p.waitForFunction(() => __game.room.phase === 'lobby', null, { timeout: 10000 }); await g.wait(400);
  for (const [label, n, d] of [['Thời gian trốn', 10, 1]]) for (let k = 0; k < 30; k++) { const row = `.stepper:has-text("${label}")`; if ((parseInt(await p.locator(`${row} output`).textContent()) || 0) === n) break; await g.tap(`${row} button:nth-of-type(${d})`); await g.wait(120); }
  await start(g, 'hunter'); ID = await g.get(() => __game.me); await g.get(() => { __game.log.length = 0; }); await p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 20000 }); await g.wait(400);
  const got = []; for (let r = 0; r < 2; r++) for (const [i, w] of ['Nỏ liên thanh', 'Nỏ hoa cải', 'Nỏ hạng nặng', 'Gậy cầu phép'].entries()) { await g.tap(`.weapon[aria-label="${w}"]`); await g.wait(200); got.push(await g.get(([w, i]) => document.querySelector(`.weapon[aria-label="${w}"]`).classList.contains('sel') && document.querySelectorAll('.weapon.sel').length === 1 && __game.remotes.latest.get(__game.me).w === i, [w, i])); } check('[again] bốn ô vũ khí, mỗi ô bấm hai lượt', got.every(Boolean), got.join());
  for (const [id, label] of [['scan', 'Sóng dò'], ['grenade', 'Lựu đạn'], ['trap', 'Bẫy kẹp'], ['drone', 'Chim mồi'], ['rally', 'Thần tốc'], ['hammer', 'Bổ rìu']]) await twice(id, label);
  // Đi, ngắm, bắn cùng lúc, hai lượt
  await g.tap('.weapon[aria-label="Nỏ liên thanh"]'); for (let r = 0; r < 2; r++) { await g.tap('.t-reload'); await g.wait(1700); const fb = await g.box('.t-fire'), a = await me(g); await g.down(1, 110, H - 90); await g.move(1, r ? 170 : 50, H - 90); await g.down(6, fb.x, fb.y); await g.down(3, 380, 170); await g.drag(3, r ? -90 : 90, 0, 20, 30); const c = await me(g); await g.up(3); await g.up(6); await g.up(1); await g.wait(250); const e = await g.get(() => ({ v: Math.hypot(__game.ctl.walk.x, __game.ctl.walk.y), f: __game.ctl.fire })); check(`[again] đi + ngắm + bắn, lượt ${r + 1}`, far(a, c) > 1 && Math.abs(c.cx - a.cx) > 40 && a.ammo[0] - c.ammo[0] >= 3 && !e.v && !e.f, `đi ${far(a, c).toFixed(1)}m, tâm ${(c.cx - a.cx).toFixed(0)}px, ${a.ammo[0] - c.ammo[0]} phát, nhả hết`); }
  check('[again] không lỗi trình duyệt', !g.errs.length, g.errs.slice(0, 3).join(' | '));
}

// ───────── Đồ thật và người giả dạng: nhìn từ tâm ngắm phải như nhau ─────────
async function fair() {
  const [A, B] = await Promise.all([open('fair-a'), open('fair-b')]); await lobby(A, 'Làng', { 'Thời gian trốn': 40, 'Thời gian săn': 300, 'Số thợ săn': 1, 'Thêm bot cho đủ': 0 });
  const code = await A.get(() => __game.room.code); await B.tap('.code-in'); await B.p.keyboard.insertText(code); await B.tap('.menu .btn.teal'); await B.p.waitForFunction(() => __game.room?.players.length === 2, null, { timeout: 10000 }); await B.wait(300);
  await B.tap('.actions .btn.teal'); await A.tap('.actions .btn.primary'); await Promise.all([A, B].map((g) => g.p.waitForFunction(() => __game.playing && __game.self, null, { timeout: 40000 }))); await A.wait(500);
  await watch(A); await watch(B); let h, q;
  // Đồ vật biến thành món M rồi đứng cạnh chính món M đó. Chỉ lấy cặp mà từ camera nhìn thẳng được cả hai: vướng mái bạt thì tâm nằm trên mái, không đo được gì
  const up = (p) => ({ x: p.wx ?? p.x, y: (p.wy ?? p.y) + 0.35, z: p.wz ?? p.z }), skipped = [];
  // camera dời theo tâm nên tia ngắm thật đi cách điểm định ngắm tới 0,2m: quanh điểm đó 0,3m cũng phải thông
  const around = (p) => [[0, 0, 0], [0, 0.3, 0], [0, -0.3, 0], [0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3]].map(([x, y, z]) => ({ x: p.x + x, y: p.y + y, z: p.z + z }));
  let o = null, same = false, f, gap = 0, d1 = 99, d2 = 0;
  // Đồ đạc và chỗ sinh ra đổi theo vòng: quanh chỗ này không có cặp nào nhìn thẳng được thì dừng trận, chơi trận mới có hạt giống khác
  for (let round = 1; round <= 6 && !o; round++) {
  if (round > 1) {
    skipped.push(`→ trận ${round}`); await A.tap('.t-pause'); await A.tap('.pause-card .btn.primary'); await Promise.all([A, B].map((g) => g.p.waitForFunction(() => __game.room.phase === 'lobby' && !__game.playing, null, { timeout: 10000 }))); await B.wait(400);
    if (!(await B.get(() => __game.room.players.find((p) => p.id === __game.me).ready))) await B.tap('.actions .btn.teal'); await A.tap('.actions .btn.primary');
    await Promise.all([A, B].map((g) => g.p.waitForFunction(() => __game.playing && __game.self, null, { timeout: 40000 }))); await A.wait(500); for (const g of [A, B]) await g.get(() => { __game.log.length = 0; });
  }
  [h, q] = (await team(A)) === 'hunter' ? [A, B] : [B, A]; const list = (await items(q)).filter((e) => e.wy < 0.3 && /barrel|crate|sack|box|bucket/i.test(e.m));
  for (const e of list.slice(0, 8)) {
    await walkTo(q, { x: e.wx, z: e.wz }, 2.6, 7000); await q.wait(500); const e2 = (await items(q)).find((x) => x.i === e.i); if (!e2) continue;
    let by = await clear(q, up(e), e.i); if (by) { skipped.push(`${e.m} khuất sau ${by}`); continue; }
    await q.tapAt(e2.x, e2.y); await q.wait(500); if ((await me(q)).d !== e.m) { await q.wait(900); continue; }
    same = true; await q.tap('.t-lock'); await q.wait(300); f = await me(q); const real = { x: e.wx, z: e.wz }; gap = far(f, real);
    if (!(by = (await clear(q, up(e), e.i, f)) || (await clear(q, up(f), -1)))) {
      await h.p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 45000 });
      // Thợ săn tới đường trung trực của hai món, cách khoảng 6 mét
      const mid = { x: (f.x + real.x) / 2, z: (f.z + real.z) / 2 }, n = { x: -(f.z - real.z) / gap, z: (f.x - real.x) / gap };
      for (const k of [6, -6, 5, -5, 7, -7, 4, -4]) { await walkTo(h, { x: mid.x + n.x * k, z: mid.z + n.z * k }, 0.35, 12000); await h.wait(600); const m = await me(h); d1 = far(m, real); d2 = far(m, f); if (Math.abs(d1 - d2) < 0.5 && d1 < 10 && (await offRoad(h, m))) break; }
      by = (await offRoad(h, await me(h))) ? '' : 'đường xe chạy, xe hất thợ săn đi giữa lúc đo';
      // camera dời theo tâm ngắm, nên đưa tâm lên từng món rồi mới xét nhìn thẳng
      for (const [p, skip, body] of [[up(e), e.i, f], [up(f), -1, null]]) { for (let k = 0; !by && k < 3; k++) { await aimAt(h, ...(await onScreen(h, p))); await h.wait(500); } for (const t of around(p)) by ||= await clear(h, t, skip, body); }
      // đường đạn tới cả hai món phải thông ở cùng một độ cao nòng mà game cho phép, chừa mỗi phía 0,3m
      const m = await me(h), gun = (y) => ({ x: m.x, y: m.y + y, z: m.z }); let shut = '';
      for (const y of [1.4, 2, 2.6, 3.2]) { shut = ''; for (const t of around(up(e))) shut ||= await clear(h, t, e.i, f, gun(y)); for (const t of around(up(f))) shut ||= await clear(h, t, -1, null, gun(y)); if (!shut) break; }
      by ||= shut && `${shut} (đường đạn)`;
    }
    if (!by) { o = e; break; }
    skipped.push(`${e.m} khuất sau ${by}`); await q.tap('.t-lock'); await q.wait(900);
  }
  }
  if (!check('[fair] đồ vật biến thành đúng món đứng cạnh', same, o?.m ?? '') || !check('[fair] nhìn thẳng được cả món thật và người giả dạng', !!o, skipped.length ? `bỏ qua: ${skipped.join(', ')}` : '')) return;
  const id = await q.get(() => __game.me); if (!check('[fair] thợ săn đứng cách đều hai món', Math.abs(d1 - d2) < 0.5 && d1 < 10, `món thật ${d1.toFixed(2)}m, người giả dạng ${d2.toFixed(2)}m, hai món cách nhau ${gap.toFixed(2)}m`)) return;
  await h.get(() => { __game.buzz = 0; navigator.vibrate = () => { __game.buzz++; return true; }; });
  const spot = (who) => h.get(([who, id, i]) => { const G = __game, s = who === 'giả' ? G.remotes.latest.get(id) : G.stage.map.placed[i], C = G.gfx.camera, v = C.position.clone().set(s.x, s.y + 0.35, s.z).project(C); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, [who, id, o.i]);
  /** mọi thứ trên màn có thể đổi theo món đang trỏ: tâm, chữ nhắc, lớp HUD, viền sáng và dấu trong cảnh 3D, rung máy, góc camera */
  const look = () => h.get(() => {
    const G = __game, e = document.querySelector('.cross'), c = getComputedStyle(e), sprites = []; let meshes = 0, mats = [];
    G.gfx.scene.traverse((s) => { if (s.isSprite && s.renderOrder === 22) sprites.push(s.visible); if (s.isMesh && s.material?.transparent && s.material.color?.getHex?.() === 0x2fe0bd && s.visible) meshes++; });
    return JSON.stringify({ tâm: [e.className, c.display, c.width, c.height, c.opacity, c.filter, c.backgroundImage.length, c.animationName, e.children.length], nhắc: document.querySelector('.prompt').hidden ? '' : document.querySelector('.prompt').innerText, lớpHUD: document.querySelector('.game').className, thân: document.body.className, conTrỏ: getComputedStyle(document.getElementById('view')).cursor.length, dấuChắn: sprites, viềnSáng: meshes, rung: G.buzz, camera: [+G.rig.yawTo.toFixed(4), G.rig.distTo], dấuTrúng: document.querySelectorAll('.mark').length, sốVậtTrongCảnh: G.gfx.scene.children.length });
  });
  const on = async (who, how) => { for (let k = 0; k < 3; k++) { const [x, y] = await spot(who); if (how === 'chạm') await aimAt(h, x, y); else await h.p.mouse.move(x, y); await h.wait(500); } const a = await h.get(() => ({ ...__game.aim })), c = who === 'giả' ? { ...(await me(q)), m: o.m, r: ((await me(q)).yaw * 180) / Math.PI } : await h.get((i) => ({ ...__game.stage.map.placed[i] }), o.i); return { v: await look(), off: outside(a, c) }; };
  /** kéo chậm đều 40px ngang qua món: có hút hay dính thì quãng đi sẽ hụt hoặc lệch */
  const sweep = async (who) => { const [x, y] = await spot(who); await aimAt(h, x - 20, y); await h.wait(300); const [ax] = await h.get(() => [__game.ctl.mx]); await h.down(3, 330, 180); await h.move(3, 341, 180); await sleep(60); const a = await h.get(() => [__game.ctl.mx, __game.ctl.my]); for (let i = 1; i <= 80; i++) { await h.move(3, 341 + i / 2, 180); await sleep(13); } /* bước 0,5px: 1px rơi vào khung hình 8ms là đã chạm ngưỡng gia tốc của tâm (120 px/s) */ await sleep(60); const c = await h.get(() => [__game.ctl.mx, __game.ctl.my]); await h.up(3); await sleep(400); const z = await h.get(() => [__game.ctl.mx, __game.ctl.my]); return { đi: +(c[0] - a[0]).toFixed(3), lệchDọc: +(c[1] - a[1]).toFixed(3), trôiSauNhấc: +Math.hypot(z[0] - c[0], z[1] - c[1]).toFixed(3) }; };
  const tr = await on('thật', 'chạm'), tf = await on('giả', 'chạm'); await h.shot('tam-tren-do-gia'); check('[fair] tâm đã nằm trên món thật và trên người giả dạng', tr.off < 0.2 && tf.off < 0.3, `cách hộp ${tr.off.toFixed(2)}m và ${tf.off.toFixed(2)}m`);
  check('[fair] chạm: mọi thứ trên màn như nhau', tr.v === tf.v, tr.v === tf.v ? tr.v : `\n    thật ${tr.v}\n    giả  ${tf.v}`);
  const s1 = await sweep('thật'), s2 = await sweep('giả'); check('[fair] kéo tâm ngang qua: quãng đi như nhau, không hút, không trôi', JSON.stringify(s1) === JSON.stringify(s2) && !s1.trôiSauNhấc && !s1.lệchDọc, `thật ${JSON.stringify(s1)}, giả ${JSON.stringify(s2)}`);
  const mr = await on('thật', 'chuột'), mf = await on('giả', 'chuột'); check('[fair] chuột: mọi thứ trên màn như nhau', mr.v === mf.v && mr.off < 0.2 && mf.off < 0.3, mr.v === mf.v ? mr.v : `\n    thật ${mr.v}\n    giả  ${mf.v}`);
  check('[fair] không lỗi trình duyệt', ![...A.errs, ...B.errs].length, [...A.errs, ...B.errs].slice(0, 3).join(' | '));
}

const parts = { menu, end, prop, ghost, hunter, gestures, again, fair };
await Promise.all(only.split(',').map((k) => parts[k]().catch((e) => check(`[${k}] chạy hết kịch bản`, false, e.stack.slice(0, 700)))));
await b.close(); console.log(fail ? `${fail} mục hỏng` : 'mọi mục đạt'); process.exit(fail ? 1 : 0);
