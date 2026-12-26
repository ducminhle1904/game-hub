// Người chơi máy: chơi thật trong Chrome bằng chuột + phím, chụp từng bước và đo FPS. node tools/play.mjs <fish|island|gear|sail|isles|save|tutor|legend|perf> [cổng]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [mode = 'fish', port = 5201] = process.argv.slice(2), dir = 'shots/play'; fs.mkdirSync(dir, { recursive: true });
const BASE = process.env.BASE ?? `http://localhost:${port}`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(4000); const errors = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => errors.push(e.stack?.slice(0, 500)));
const G = (f, a) => p.evaluate(f, a), wait = (ms) => p.waitForTimeout(ms), shot = (n) => p.screenshot({ path: `${dir}/${n}.png` });
const phase = () => G(() => window.game.phase);
const until = async (f, ms, poll = 40) => { const t = Date.now(); while (Date.now() - t < ms) { if (await G(f)) return true; await wait(poll); } return false; };
const fps = (sec) => G((s) => new Promise((r) => { const d = []; let t0 = performance.now(), l = t0; const f = (n) => { d.push(n - l); l = n; n - t0 < s * 1000 ? requestAnimationFrame(f) : (d.sort((a, b) => a - b), r({ fps: +(d.length / s).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), ...window.game.gfx.stats() })); }; requestAnimationFrame(f); }), sec);
const log = (...a) => console.log(...a);

/** Kéo cá tới khi xong trận, chụp vài ảnh đầu trận và mỗi lần sang hiệp. */
async function playFight(name, shots, max) {
  const f0 = Date.now(); let ph = 0; let held = true, key = null, snap = 0; log('dính', await G(() => window.game.fight?.fish.species));
  while ((await phase()) === 'fight' && Date.now() - f0 < max) {
    const s = await G(() => { const f = window.game.fight; return f && { t: f.tension, a: f.action, w: f.warn?.action, p: f.pull, ph: f.phase }; }); if (!s) break; if (s.ph > ph) { ph = s.ph; log('  hiệp', ph + 1, ((Date.now() - f0) / 1000).toFixed(1), 's'); if (shots) { await wait(250); await shot(`${name}-hiep${ph + 1}`); } }
    const stop = s.t > 0.72 || ['puff', 'jump', 'dive'].includes(s.a), want = s.a === 'anchor' ? (Date.now() - f0) % 750 < 400 && s.t < 0.7 : s.a === 'thrash' ? (held ? s.t < 0.52 : s.t < 0.36) : !stop && (held || s.t < 0.5);
    if (want !== held) { held = want; await (want ? p.mouse.down() : p.mouse.up()); }
    const k = s.a === 'jump' || s.w === 'jump' ? 's' : s.p > 0.15 ? 'a' : s.p < -0.15 ? 'd' : null;
    if (k !== key) { if (key) await p.keyboard.up(key); if (k) await p.keyboard.down(k); key = k; }
    if (snap < shots && Date.now() - f0 > 1200 * (snap + 1)) await shot(`${name}-${++snap}`);
    await wait(30);
  }
  if (key) await p.keyboard.up(key); await p.mouse.up();
}

await p.goto(`${BASE}/fishing/?test`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
// fish <cổng> <đảo> <giờ> [cần]: câu ở đảo và giờ bất kỳ
if (mode === 'fish' && process.argv[4]) { await G(([isle, hour, rod]) => localStorage.setItem('vinh-hoang-hon', JSON.stringify({ ...window.game.save, isle, boat: true, charts: ['bay', isle], hour: +hour, weather: 'clear', rod, rods: ['bamboo', rod] })), [process.argv[4], process.argv[5] ?? 12, process.argv[6] ?? 'carbon']); await p.reload(); await p.waitForFunction(() => document.title === 'ready'); }
const tag = mode === 'fish' && process.argv[4] ? `-${process.argv[4]}` : '';
await wait(800); if (mode === 'perf') { await shot('01-title'); log('fps tiêu đề', await fps(3)); }
await p.getByRole('button', { name: /Ra khơi|Tiếp tục/ }).first().click(); await wait(1000); if (mode === 'perf') await shot('02-transition'); await wait(1900);
log('phase', await phase(), 'khoá chuột', await G(() => !!document.pointerLockElement));
if (mode === 'perf') {
  await shot('03-dock'); log('fps nhìn ra biển', await fps(4));
  await G(() => { window.game.player.yaw = Math.PI; }); await wait(300); log('fps nhìn vào đảo', await fps(4));
  await p.keyboard.press('m'); await wait(2600); log('fps bản đồ', await fps(3));
}
if (mode === 'fish') {
let landed = 0; const end = Date.now() + 45000;
for (let n = 1; n <= 6 && landed < 2 && Date.now() < end; n++) {
  // ngắm con cá gần nhất trong tầm
  await G(() => { const g = window.game, P = g.player.pos; const f = g.school.agents.filter((a) => a.species !== 'swordfish').map((a) => ({ a, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 5 && o.d < 14 && o.a.z < P.z - 2).sort((x, y) => x.d - y.d)[0]; if (f) g.player.yaw = Math.atan2(-(f.a.x - P.x), -(f.a.z - P.z)) + 0.12; g.player.pitch = -0.2; });
  await p.mouse.move(800, 450); await p.mouse.down(); await wait(560); if (n === 1) await shot('04-charge'); await p.mouse.up();
  if (!(await until(() => window.game.phase === 'wait', 3000))) { log('quăng', n, 'không xuống nước, phase', await phase()); await G(() => { window.game.player.yaw += 0.5; }); continue; }
  await wait(500); if (n === 1) await shot(`05-wait${tag}`); const t = Date.now();
  if (!(await until(() => window.game.school.agents.some((a) => a.state === 'bite'), 25000))) { log('quăng', n, 'không cá cắn sau 25s'); await p.keyboard.press('r'); await wait(300); continue; }
  log('quăng', n, 'cắn sau', ((Date.now() - t) / 1000).toFixed(1), 's'); if (n === 1) await shot('06-bite'); await wait(120); await p.mouse.down(); await wait(60);
  if (!(await until(() => window.game.phase === 'fight', 500))) { await p.mouse.up(); log('giật trượt'); continue; }
  const f0 = Date.now(); await playFight(`07-fight${tag}`, n === 1 ? 3 : 0, 40000);
  log('trận', n, ((Date.now() - f0) / 1000).toFixed(1), 's →', await phase());
  if ((await phase()) === 'caught') { landed++; await wait(1100); await shot(`08-caught${tag}-${landed}`); log('cá', JSON.stringify(await G(() => window.game.caught))); await p.keyboard.press('e'); await wait(500); }
}
log('bắt được', landed);
}
if (mode === 'island') {
await G(() => { window.game.save.bucket.push({ species: 'tang', cm: 24, kg: 0.4, value: 22 }, { species: 'clownfish', cm: 10, kg: 0.1, value: 12 }); });
// đi bộ thật bằng phím tới sạp
await G(() => { window.game.player.yaw = Math.PI; window.game.player.pitch = -0.05; }); await wait(400); await shot('09-look-back');
await p.keyboard.down('w'); await wait(5200); await p.keyboard.up('w'); log('đi tới', await G(() => window.game.player.pos.toArray().map((v) => +v.toFixed(1))));
await G(() => { const g = window.game; g.player.yaw = Math.atan2(-(6.2 - g.player.pos.x), -(-4.6 - g.player.pos.z)); }); await p.keyboard.down('w'); await wait(1400); await p.keyboard.up('w'); await wait(300); await shot('10-shop-near');
await p.keyboard.press('e'); await wait(900); log('sạp phase', await phase()); await shot('11-shop');
const c0 = await G(() => window.game.save.coins); const all = p.getByRole('button', { name: /Bán (tất cả|hết)/i }).first(); if (await all.isEnabled().catch(() => false)) await all.click();
await wait(400); log('xu', c0, '→', await G(() => window.game.save.coins)); await p.keyboard.press('Escape'); await wait(500);
await G(() => { const P = window.game.player.pos; P.set(-1.6, P.y, -7.6); window.game.player.yaw = 1.0; window.game.player.pitch = -0.5; }); await wait(400); await shot('12-cat'); await p.keyboard.press('e'); await wait(600); await shot('13-cat-fed');
await p.keyboard.press('m'); await wait(2600); await shot('14-map'); await p.keyboard.press('m'); await wait(2300);
}
if (mode === 'gear') {
  // mua đồ, tạm dừng giữa trận, giữ chuột lì cho đứt dây, tải lại trang vẫn còn tiến độ
  await G(() => { const g = window.game; g.save.coins = 3000; g.player.pos.set(4.4, 1.4, -7.6); g.player.yaw = Math.atan2(-1.8, -3); }); await wait(300);
  await p.keyboard.press('e'); await wait(500); await p.getByRole('tab', { name: 'Cần câu' }).or(p.getByRole('button', { name: 'Cần câu' })).first().click(); await wait(300); await shot('15-rods');
  await p.getByRole('button', { name: /^Mua/ }).last().click(); await wait(300);
  await p.getByRole('tab', { name: 'Mồi' }).or(p.getByRole('button', { name: 'Mồi', exact: true })).first().click(); await wait(300); await p.getByRole('button', { name: /^Mua/ }).last().click(); await wait(200); await shot('16-bait');
  log('sau mua', JSON.stringify(await G(() => { const { coins, rod, rods, baits, bait } = window.game.save; return { coins, rod, rods, baits, bait }; })));
  await p.keyboard.press('Escape'); await wait(300); await p.keyboard.press('3'); await G(() => { const g = window.game; g.player.pos.set(0, 1, -26.4); g.player.yaw = 0; g.player.pitch = -0.2; }); await wait(300); log('mồi dùng', await G(() => window.game.save.bait)); await shot('17-captain-rod');
  const t = Date.now(); await p.mouse.down(); await wait(900); await p.mouse.up(); await until(() => window.game.phase === 'wait', 3000); await wait(300); await shot('18-far-cast');
  if (await until(() => window.game.school.agents.some((a) => a.state === 'bite'), 22000)) {
    await wait(100); await p.mouse.down(); await until(() => window.game.phase === 'fight', 400); log('cắn sau', ((Date.now() - t) / 1000).toFixed(1), 's', await G(() => window.game.fight?.fish.species));
    await wait(500); await p.keyboard.press('Escape'); await wait(300); const d0 = await G(() => window.game.fight?.dist); await wait(600); log('tạm dừng', await phase(), 'trận đứng yên', d0 === (await G(() => window.game.fight?.dist)));
    await p.getByRole('button', { name: /Thấp/ }).click(); await wait(300); await shot('19-pause'); await p.getByRole('button', { name: /Cao/ }).click(); await p.getByRole('button', { name: /Câu tiếp/ }).click(); await wait(200); log('chơi tiếp', await phase());
    await p.mouse.move(800, 450); await p.mouse.down(); let peak = 0; const f0 = Date.now(); while ((await phase()) === 'fight' && Date.now() - f0 < 25000) { const v = await G(() => window.game.fight?.tension ?? 0); if (v > 0.8 && peak <= 0.8) await shot('20-hot'); peak = Math.max(peak, v); await wait(60); } await p.mouse.up(); await wait(150); await shot('21-end'); log('giữ lì', ((Date.now() - f0) / 1000).toFixed(1), 's → ', await phase(), 'căng nhất', peak.toFixed(2));
  } else log('không cắn');
  const c = await G(() => window.game.save.coins); await p.reload(); await p.waitForFunction(() => document.title === 'ready'); await wait(300); log('tải lại: xu', c, '→', await G(() => window.game.save.coins), 'cần', await G(() => window.game.save.rod), 'nút', await p.getByRole('button', { name: /Tiếp tục|Ra khơi/ }).first().innerText());
}
if (mode === 'sail') {
  // mua thuyền + hải đồ ở sạp, lên thuyền bằng phím E, lái ra khơi, câu từ thuyền, sang đảo khác qua hải đồ
  const at = () => G(() => { const b = window.game.boat; return b && [b.x, b.z, b.speed].map((v) => +v.toFixed(1)); });
  await G(() => { const g = window.game; g.save.coins = 9000; g.player.pos.set(4.4, 1.4, -7.6); g.player.yaw = Math.atan2(-1.8, -3); }); await wait(300);
  await p.keyboard.press('e'); await wait(500); await p.getByRole('tab', { name: /Thuyền/ }).or(p.getByRole('button', { name: /Thuyền/ })).first().click(); await wait(300); await shot('30-boat-shop');
  for (let i = 0; i < 4; i++) { const m = p.getByRole('button', { name: /^Mua/ }).first(); if (await m.isEnabled().catch(() => false)) { await m.click(); await wait(250); } }
  log('sau mua', JSON.stringify(await G(() => { const { coins, boat, charts } = window.game.save; return { coins, boat, charts }; })));
  await p.keyboard.press('Escape'); await wait(300); await G(() => { const g = window.game; g.player.pos.set(1, 1, -20); g.player.yaw = -1.2; g.player.pitch = -0.35; }); await wait(300); await shot('31-moored');
  await p.keyboard.press('e'); await wait(400); log('lên thuyền', await G(() => window.game.aboard), await at()); await shot('32-aboard');
  await p.keyboard.down('w'); await wait(2500); await shot('33-driving'); log('chạy', await at()); await p.keyboard.up('w'); await p.keyboard.down('s'); await wait(900); await p.keyboard.up('s'); await until(() => Math.abs(window.game.boat.speed) < 0.6, 6000);
  await G(() => { window.game.player.pitch = -0.2; }); await p.mouse.move(800, 450); await p.mouse.down(); await wait(600); await p.mouse.up(); log('quăng từ thuyền', await until(() => window.game.phase === 'wait', 3000)); await wait(500); await shot('34-boat-wait');
  const t = Date.now(); if (await until(() => window.game.school.agents.some((a) => a.state === 'bite'), 20000)) { log('cắn sau', ((Date.now() - t) / 1000).toFixed(1)); await wait(100); await p.mouse.down(); await until(() => window.game.phase === 'fight', 500); await wait(900); await shot('35-boat-fight'); await p.mouse.up(); await until(() => window.game.phase !== 'fight', 6000); } else log('không cắn từ thuyền');
  if ((await phase()) === 'caught') await p.keyboard.press('e'); if ((await phase()) === 'wait') await p.keyboard.press('r'); await until(() => window.game.phase === 'walk', 8000); await wait(300);
  await p.keyboard.down('w'); const edge = await until(() => { const b = window.game.boat; return Math.hypot(b.x, b.z) > 48; }, 14000); await p.keyboard.up('w'); log('tới mép', edge, await at()); await wait(300); await shot('36-edge');
  await p.keyboard.press('e'); await wait(500); log('hải đồ phase', await phase()); await shot('37-chart');
  await p.getByRole('button', { name: /Băng Tâm/ }).first().click(); await wait(600); log('đi', await phase()); await wait(2000); await shot('38-sail-a'); await wait(1300); await shot('39-sail-b'); log('tới', await until(() => window.game.phase === 'walk' && window.game.iso === 0, 9000), await G(() => window.game.save.isle)); await wait(400); await shot('40-frost');
  await p.keyboard.press('b'); await wait(500); await shot('41-book'); await p.keyboard.press('b'); await wait(300);
  // về lại vịnh bằng phím M, đang đứng trên cầu
  await p.keyboard.press('m'); await wait(2400); await shot('42-map-isles'); await p.getByRole('button', { name: /Vịnh Hoàng Hôn/ }).click(); await wait(300);
  log('M đi đảo', await phase(), await until(() => window.game.phase === 'walk' && window.game.iso === 0, 12000), await G(() => window.game.save.isle)); await shot('43-back');
}
if (mode === 'tutor') {
  // người mới hoàn toàn: làm đúng theo từng bước hướng dẫn
  const cur = () => G(() => { const t = window.game.tutor.step; return t && { id: t.id, text: t.text, target: t.target, n: t.n, of: t.of }; }); let last = '', idx = 0; const end = Date.now() + 80000;
  while (Date.now() < end) {
    const st = await cur(); if (!st) { log('hướng dẫn xong'); break; } const ph = await phase();
    if (st.id !== last) { last = st.id; await wait(250); log(`${st.n}/${st.of}`, st.id, '|', st.text); await shot(`70-tutor-${++idx}-${st.id}`); }
    if (ph === 'fight') { await playFight('71-tutor', 0, 40000); await wait(700); continue; }
    if (ph === 'caught') { await wait(500); await p.keyboard.press('e'); await wait(400); continue; }
    if (ph === 'wait') { if (await until(() => window.game.school.agents.some((a) => a.state === 'bite'), 12000)) { await wait(250); await p.mouse.down(); await wait(80); if ((await phase()) !== 'fight') await p.mouse.up(); } continue; }
    if (ph === 'shop') { const all = p.getByRole('button', { name: /Bán (tất cả|hết)/i }).first(); await all.click(); await wait(400); await p.keyboard.press('Escape'); await wait(300); continue; }
    if (st.target === 'shop') { await G(() => { const g = window.game; g.player.pos.set(4.4, 1.4, -7.6); g.player.yaw = Math.atan2(-1.8, -3); }); await wait(500); await p.keyboard.press('e'); await wait(500); continue; }
    if (st.target === 'fish') { await G(() => { const g = window.game, P = g.player.pos, f = g.school.agents.map((a) => ({ a, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 5 && o.d < 14).sort((x, y) => x.d - y.d)[0]; if (f) g.player.yaw = Math.atan2(-(f.a.x - P.x), -(f.a.z - P.z)) + 0.1; g.player.pitch = -0.2; }); await p.mouse.down(); await wait(560); await p.mouse.up(); await until(() => window.game.phase !== 'flight', 3000); continue; }
    await p.mouse.move(700, 450); await p.mouse.move(900, 450, { steps: 8 }); await p.keyboard.down('a'); await wait(700); await p.keyboard.up('a'); await p.keyboard.down('d'); await wait(700); await p.keyboard.up('d');
  }
  log('tutored', await G(() => window.game.save.tutored), 'xu', await G(() => window.game.save.coins));
}
if (mode === 'legend') {
  // legend <cổng> <đảo>: đủ điều kiện → xoáy nước hiện → quăng đúng mồi từ thuyền → 3 hiệp → (đảo cuối) đoạn kết
  const isle = process.argv[4] ?? 'bay', D = await G(async (i) => { const { SPECIES } = await import('/games/fishing/src/sim/data.ts'); const L = Object.values(SPECIES).find((s) => s.legend && s.isles[0] === i); return { id: L.id, when: L.when, sky: L.sky, bait: L.legend.bait, spot: L.legend.spot, log: Object.fromEntries(Object.values(SPECIES).filter((s) => !s.legend || s.id !== L.id).map((s) => [s.id, { n: 1, bestCm: s.cm[0] }])) }; }, isle);
  const hour = { any: 12, day: 12, night: 22, twilight: 18 }[D.when], weather = { any: 'clear', clear: 'clear', rain: 'rain', fog: 'fog' }[D.sky]; log(D.id, D.when, D.sky, D.bait);
  await G(([D, isle, hour, weather]) => localStorage.setItem('vinh-hoang-hon', JSON.stringify({ ...window.game.save, tutored: true, isle, boat: true, charts: ['bay', 'frost', 'ember', 'ruins'], hour, weather, rod: 'abyss', rods: ['bamboo', 'abyss'], bait: D.bait, baits: { worm: 0, shrimp: 9, lure: 9, spinner: 9, glow: 9 }, log: D.log })), [D, isle, hour, weather]);
  await p.reload(); await p.waitForFunction(() => document.title === 'ready'); await p.getByRole('button', { name: /Ra khơi|Tiếp tục/ }).first().click(); await wait(2900);
  await G((w) => { window.game.env.weather = w; }, weather); log('xoáy nước', await until(() => (window.game.school.omen?.k ?? 0) > 0.9, 9000)); await G((s) => { const g = window.game; g.player.yaw = Math.atan2(-(s.x - g.player.pos.x), -(s.z - g.player.pos.z)); g.player.pitch = -0.05; }, D.spot); await wait(300); await shot(`80-omen-${isle}`);
  await G(() => { const g = window.game; g.player.pos.set(1, 1, -20); }); await wait(100); await p.keyboard.press('e'); await wait(300);
  await G((s) => { const g = window.game, l = Math.hypot(s.x, s.z), k = (l - 11) / l; Object.assign(g.boat, { x: s.x * k, z: s.z * k, speed: 0, heading: Math.atan2(s.x, -s.z) }); g.player.yaw = -g.boat.heading; g.player.pitch = -0.12; }, D.spot); await wait(400); await shot(`81-near-${isle}`);
  let done = false; for (let n = 1; n <= 3 && !done; n++) {
    await p.mouse.down(); await wait(430); await p.mouse.up(); if (!(await until(() => window.game.phase === 'wait', 3000))) { log('không quăng được'); continue; }
    if (!(await until(() => window.game.school.agents.some((a) => a.state === 'bite'), 17000))) { log('không cắn'); await p.keyboard.press('r'); await wait(500); continue; }
    await wait(120); await p.mouse.down(); await wait(80); if ((await phase()) !== 'fight') { await p.mouse.up(); continue; }
    const f0 = Date.now(); await wait(300); await playFight(`82-${isle}`, 1, 100000); log('trận', ((Date.now() - f0) / 1000).toFixed(1), 's →', await phase());
    if ((await phase()) === 'caught') { done = true; await wait(1300); await shot(`83-caught-${isle}`); await p.keyboard.press('e'); await wait(2600); log('sau khi cất', await phase()); await shot(`84-after-${isle}`); if ((await phase()) === 'ending') { await wait(2500); await shot(`85-ending-${isle}`); await p.getByRole('button', { name: /Câu tiếp/ }).first().click(); await wait(2600); log('sau đoạn kết', await phase()); } } else await wait(1000);
  }
}
if (mode === 'save') {
  // file lưu mốc 1 còn nguyên, nhận thưởng việc ở sạp, cho mèo ăn, mở sổ bằng phím B
  const v1 = { v: 1, coins: 321, rod: 'carbon', rods: ['bamboo', 'carbon'], bait: 'shrimp', baits: { worm: 0, shrimp: 5, lure: 2 }, bucket: [{ species: 'tang', cm: 24, kg: 0.4, value: 22 }], log: { tang: { n: 3, bestCm: 28 } }, taught: ['walk'], settings: { sound: 0.5, music: 0.5, sens: 1, quality: 'high' } };
  await p.goto('about:blank'); await p.goto(`${BASE}/fishing/?test`); await p.waitForFunction(() => document.title === 'ready'); await G((s) => { window.game.save.coins = 0; Object.defineProperty(Storage.prototype, 'setItem', { value() {} }); localStorage['vinh-hoang-hon'] = JSON.stringify(s); }, v1);
  await p.reload(); await p.waitForFunction(() => document.title === 'ready'); log('đọc save v1', JSON.stringify(await G(() => { const { v, coins, rods, rod, baits, bait, bucket, log, isle, quests } = window.game.save; return { v, coins, rods, rod, baits, bait, xo: bucket.length, log, isle, viec: quests.length }; })));
  await p.getByRole('button', { name: /Ra khơi|Tiếp tục/ }).first().click(); await wait(2900);
  await G(() => { const g = window.game; g.save.quests[0].have = g.save.quests[0].goal; g.player.pos.set(4.4, 1.4, -7.6); g.player.yaw = Math.atan2(-1.8, -3); }); await wait(300); await p.keyboard.press('e'); await wait(400);
  await p.getByRole('tab', { name: 'Việc' }).or(p.getByRole('button', { name: 'Việc', exact: true })).first().click(); await wait(200); const q0 = await G(() => [window.game.save.coins, window.game.save.quests[0].reward]); await p.getByRole('button', { name: /Nhận thưởng/ }).first().click(); await wait(200); await shot('50-quest'); log('nhận thưởng', q0, '→', await G(() => window.game.save.coins), 'đã trả', await G(() => window.game.save.questsDone));
  await p.keyboard.press('Escape'); await wait(300); await G(() => { const P = window.game.player.pos; P.set(-1.6, P.y, -7.6); window.game.player.yaw = 1.0; window.game.player.pitch = -0.5; }); await wait(300); await p.keyboard.press('e'); await wait(500); await shot('51-cat'); log('cho mèo ăn: xô còn', await G(() => window.game.save.bucket.length));
  await p.keyboard.press('b'); await wait(400); log('sổ', await phase()); await p.keyboard.press('Escape'); await wait(300); log('đóng sổ', await phase());
}
if (mode === 'isles') {
  // từng đảo × giờ: ảnh cầu cảng + nhìn vào đảo + sa bàn, đo khung hình
  const only = process.argv[4]?.split(',') ?? ['bay', 'frost', 'ember', 'ruins'];
  for (const id of only) {
    await G((i) => { localStorage.setItem('vinh-hoang-hon', JSON.stringify({ ...window.game.save, isle: i, boat: true, charts: ['bay', 'frost', 'ember', 'ruins'], hour: 12, weather: 'clear' })); }, id);
    await p.reload(); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }); await wait(500); await shot(`i-${id}-iso`); log(id, 'sa bàn', JSON.stringify(await fps(2)));
    await p.getByRole('button', { name: /Ra khơi|Tiếp tục/ }).first().click(); await wait(2900);
    for (const h of [12, 22]) { await G((v) => { window.game.env.hour = v; }, h); await wait(500); await G(() => { window.game.player.yaw = 0; window.game.player.pitch = -0.15; }); await wait(250); await shot(`i-${id}-sea-${h}`); log(id, h, 'biển', JSON.stringify(await fps(2))); await G(() => { window.game.player.yaw = Math.PI; window.game.player.pitch = 0; }); await wait(250); await shot(`i-${id}-land-${h}`); log(id, h, 'đảo', JSON.stringify(await fps(2))); }
  }
}
log('lưu', (await G(() => localStorage.getItem('vinh-hoang-hon')))?.slice(0, 260)); log('LỖI:', errors.length ? [...new Set(errors)].join('\n') : 'không');
await b.close();
