// Chơi chung thật: 2–4 trình duyệt, người thứ hai trở đi qua proxy trễ, thao tác bằng phím và chuột.
// node tools/duo.mjs [cổng] [trễ mỗi chiều ms] [kịch bản…]   (không nêu kịch bản = chạy mọi kịch bản song song; nhiều máy thì nên nêu từng đợt 3 cái)
// Trùm đảo khác (giant là Mực ở vịnh): giantfrost giantember giantruins.
// Nhiệm vụ chung: order relay crate cratedrop ring chest pot gift.
// Cần server chạy với COOP_DEV=1 (lệnh chat /muc gọi mực, /viec <tên> mở việc, /don xong đơn, /noi nguội nồi). `perf` (đo FPS, ISLE=frost để đo trùm đảo khác) chạy riêng.
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const [port = '5261', lag = '60', ...want] = process.argv.slice(2), dir = process.env.SHOTS ?? 'shots/duo';
fs.mkdirSync(dir, { recursive: true });
const ALL = ['see', 'share', 'scoop', 'chum', 'giant', 'giantfrost', 'giantember', 'giantruins', 'boat', 'net', 'solo', 'order', 'relay', 'crate', 'cratedrop', 'ring', 'chest', 'pot', 'gift'];
if (want.length !== 1) {
  const run = (s) => new Promise((done) => {
    const c = spawn(process.execPath, [process.argv[1], port, lag, s]); let out = '';
    c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
    const kill = setTimeout(() => c.kill(), 240000);
    c.on('close', (code) => { clearTimeout(kill); console.log(`\n=== ${s} (${code}) ===\n${out.trim()}`); done(code !== 0); });
  });
  process.exit((await Promise.all((want.length ? want : ALL).map(run))).some(Boolean) ? 1 : 0);
}
const scene = want[0];

// Địa chỉ gốc: mặc định máy này, đặt BASE=https://... để thử bản trên mạng (proxy vẫn làm trễ được, chỉ đổi Host)
const base = new URL(process.env.BASE ?? `http://localhost:${port}`), secure = base.protocol === 'https:';
const upstream = () => { const o = { host: base.hostname, port: +(base.port || (secure ? 443 : 80)) }; return secure ? tls.connect({ ...o, servername: o.host, allowHalfOpen: true }) : net.connect({ ...o, allowHalfOpen: true }); };
const rehost = (d) => (/^(GET|POST|PUT|DELETE|HEAD) /.test(d.subarray(0, 7).toString('latin1')) ? Buffer.from(d.toString('latin1').replace(/^Host: .*$/m, `Host: ${base.host}\r`).replace(/^Origin: .*$/m, `Origin: ${base.origin}\r`).replace(/\r\r/g, '\r'), 'latin1') : d);

// ─── proxy trễ; frozen = mất mạng ngầm, dead = máy chủ tắt ───
const link = { frozen: false, dead: false, socks: new Set() };
const pipe = (a, b) => {
  const l = []; let on = false;
  const run = () => { const h = l[0]; if (!h) { on = false; return; } on = true; setTimeout(() => { if (link.frozen) return run(); l.shift(); h.f(); run(); }, link.frozen ? 100 : Math.max(0, h.at - Date.now())); };
  const put = (f) => { l.push({ f, at: Date.now() + +lag + Math.random() * 10 }); if (!on) run(); };
  a.on('data', (d) => put(() => b.writable && b.write(rehost(d)))); a.on('end', () => put(() => b.end())); a.on('close', () => put(() => b.destroy())); a.on('error', () => {});
};
const proxy = net.createServer({ allowHalfOpen: true }, (c) => {
  const s = upstream(); c.setNoDelay(); s.setNoDelay(); pipe(c, s); pipe(s, c);
  c.once('data', (d) => { if (!String(d).startsWith('GET /ws/')) return; if (link.dead) { c.destroy(); s.destroy(); } else link.socks.add(c); });
}).listen(0);
await new Promise((r) => proxy.once('listening', r));

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = [], pages = [];
let fail = 0;
const check = (name, ok, v = '') => { console.log(ok ? '✓' : '✗', name, v); if (!ok) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function open({ via = false, query = '', save = null, name = 'A', size = [1280, 720] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] } }), p = await ctx.newPage();
  await ctx.addInitScript(([save, name]) => {
    if (!localStorage.getItem('hub.profile')) localStorage.setItem('hub.profile', JSON.stringify({ name, skin: name.charCodeAt(0) % 5 }));
    if (save && !localStorage.getItem('vinh-hoang-hon')) localStorage.setItem('vinh-hoang-hon', save);
  }, [save && JSON.stringify(save), name]);
  p.on('pageerror', (e) => errs.push(`${name}: ${e.stack?.slice(0, 300)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|Failed to load/.test(m.text())) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  p.sockets = 0; p.on('websocket', (w) => { if (w.url().includes('/ws/')) p.sockets++; });
  p.setDefaultTimeout(8000);
  await p.goto(`${via ? `http://localhost:${proxy.address().port}` : base.origin}/fishing/?test${query}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
  pages.push(p); return p;
}
const G = (p, f, a) => p.evaluate(f, a);
const until = async (p, f, a, ms = 8000) => { try { await p.waitForFunction(f, a, { timeout: ms, polling: 50 }); return true; } catch { return false; } };
const shot = (p, n) => p.screenshot({ path: `${dir}/${scene}-${n}.png` });
/** Đặt mình ở (x,z), nhìn về (tx,tz): chỉ để khỏi đi bộ và ngắm bằng chuột. */
const place = (p, x, z, tx, tz, pitch = -0.2) => G(p, ([x, z, tx, tz, pitch]) => { const P = window.game.player; P.pos.set(x, 1, z); if (tx !== null) P.yaw = Math.atan2(-(tx - x), -(tz - z)); P.pitch = pitch; }, [x, z, tx, tz, pitch]);
const press = async (p, k) => { await p.keyboard.press(k); await sleep(250); };
async function host(o = {}) {
  const A = await open(o);
  await A.getByRole('button', { name: 'Chơi cùng bạn bè' }).click(); await A.getByRole('button', { name: 'Tạo phòng' }).click();
  await A.waitForFunction(() => window.game.coop.on);
  await A.mouse.click(640, 360); await sleep(200);
  return [A, await G(A, () => window.game.coop.room.code)];
}
async function guest(code, o = {}) {
  const B = await open({ via: true, name: 'B', ...o, query: `&room=${code}` });
  await B.waitForFunction(() => window.game.coop.on && window.game.phase === 'walk', null, { timeout: 15000 });
  await B.mouse.click(640, 360); await sleep(200);
  return B;
}
async function cast(p, hold = 500) {
  const v = p.viewportSize(); await p.mouse.move(v.width / 2, v.height / 2); await p.mouse.down(); await sleep(hold); await p.mouse.up();
  return until(p, () => window.game.phase === 'wait', null, 3000);
}
/** Quăng gần con cá gần nhất trước đầu cầu, chờ cắn rồi giật. */
async function hook(p, tries = 4) {
  for (let i = 0; i < tries; i++) {
    await G(p, () => { const g = window.game, P = g.player.pos; const f = g.school.agents.filter((a) => a.state === 'wander' && a.species !== 'swordfish' && a.z < P.z - 3).map((a) => ({ a, d: Math.hypot(a.x - P.x, a.z - P.z) })).filter((o) => o.d > 4 && o.d < 15).sort((x, y) => x.d - y.d)[0]; g.player.yaw = f ? Math.atan2(-(f.a.x - P.x), -(f.a.z - P.z)) + 0.1 : 0; g.player.pitch = -0.2; });
    if (!(await cast(p))) continue;
    if (!(await until(p, () => window.game.school.agents.some((a) => a.by === window.game.coop.id && a.state === 'bite') || (!window.game.coop.on && window.game.school.agents.some((a) => a.state === 'bite')), null, 25000))) { await press(p, 'r'); continue; }
    // cá kiếm kéo hơn một phút: thu dây, quăng lại
    if (await G(p, () => window.game.school.agents.some((a) => a.state === 'bite' && a.species === 'swordfish' && (!window.game.coop.on || a.by === window.game.coop.id)))) { await press(p, 'r'); await sleep(600); continue; }
    await sleep(80); await p.mouse.down(); await sleep(60); await p.mouse.up();
    if (await until(p, () => window.game.phase === 'fight', null, 1500)) return true;
  }
  return false;
}
/** Một nhịp điều khiển trận của mình. */
const driver = (p) => {
  let held = false, key = null;
  const set = async (want) => { if (want !== held) { held = want; await (want ? p.mouse.down() : p.mouse.up()); } };
  return {
    async tick() {
      const s = await G(p, () => { const f = window.game.fight; return f && { t: f.tension, a: f.action, w: f.warn?.action, p: f.pull }; });
      if (!s) return false;
      await set(s.a === 'anchor' ? Date.now() % 750 < 400 && s.t < 0.7 : s.a === 'thrash' ? s.t < (held ? 0.52 : 0.36) : !(s.t > 0.72 || ['puff', 'jump', 'dive'].includes(s.a)) && (held || s.t < 0.5));
      const k = s.a === 'jump' || s.w === 'jump' ? 's' : s.p > 0.15 ? 'a' : s.p < -0.15 ? 'd' : null;
      if (k !== key) { if (key) await p.keyboard.up(key); if (k) await p.keyboard.down(k); key = k; }
      return true;
    },
    async stop() { await set(false); if (key) await p.keyboard.up(key); key = null; },
  };
};
async function reelAll(p, each = async () => {}) {
  const d = driver(p), t = Date.now();
  while (Date.now() - t < 60000 && (await d.tick())) { await each(); await sleep(30); }
  await d.stop();
  if (Date.now() - t >= 60000) console.log('  hết 60 giây:', await G(p, () => { const f = window.game.fight; return f && JSON.stringify({ loài: f.fish.species, cách: +f.dist.toFixed(1), sức: +f.stamina.toFixed(2), căng: +f.tension.toFixed(2), làm: f.action }); }));
  return G(p, () => window.game.phase);
}
const mateSeen = (p) => G(p, () => window.game.coop.mates.map((m) => ({ id: m.id, x: m.x, z: m.z, k: m.k, name: m.name })));
const myPos = (p) => G(p, () => ({ x: window.game.player.pos.x, z: window.game.player.pos.z }));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ─── nhiệm vụ chung ───
async function cmd(p, text) { await press(p, 'Enter'); await p.keyboard.type(text); await press(p, 'Enter'); }
const jobOf = (p) => G(p, () => window.game.coop.shared.job);
const wallet = (p) => G(p, () => ({ xu: window.game.save.coins, tom: window.game.save.baits.shrimp, crew: window.game.save.crew, xo: window.game.save.bucket.map((c) => c.species) }));
const both = (A, B, f) => Promise.all([A, B].map(f));
const seeText = async (p, text) => until(p, (t) => document.body.innerText.includes(t), text, 3000);
/** Cả hai máy nhận đúng ngần ấy xu, mồi và thêm một việc đã xong. */
async function paid(A, B, before, coins, bait = 0) {
  await until(A, (n) => window.game.save.crew === n, before[0].crew + 1); await until(B, (n) => window.game.save.crew === n, before[1].crew + 1);
  const after = await both(A, B, wallet), ok = after.map((w, i) => w.xu - before[i].xu === coins && w.tom - before[i].tom === bait && w.crew === before[i].crew + 1);
  check(`cả hai nhận ${coins} xu${bait ? ` và ${bait} tôm` : ''}`, ok.every(Boolean), after.map((w, i) => `${w.xu - before[i].xu} xu ${w.tom - before[i].tom} tôm`).join(' / '));
}
/** Quăng bằng chuột thật cho phao rơi gần (x, z) của `at()`: lực giữ tính theo cần tre. */
async function castAt(p, at) {
  const t = await at(), d = await G(p, ([x, z]) => { const P = window.game.player; P.yaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); P.pitch = -0.15; return Math.hypot(x - P.pos.x, z - P.pos.z); }, [t.x, t.z]);
  return cast(p, Math.round(1150 * Math.max(0.05, Math.min(1, (d - 3) / 12)) ** (1 / 1.1)));
}
/** Quăng tới khi mắc dây vào thùng. */
async function snag(p) {
  for (let i = 0; i < 6; i++) {
    if (await castAt(p, () => jobOf(p))) { if (await until(p, () => window.game.phase === 'giant', null, 2500)) return true; await press(p, 'r'); }
  }
  return false;
}
async function duo(o = {}, o2 = {}) {
  const [A, code] = await host(o), B = await guest(code, o2);
  await place(A, -0.6, -26.4, 0, -38); await place(B, 0.6, -26.4, 0, -38);
  await sleep(500);
  return [A, B];
}
const stock = (...species) => ({ v: 3, coins: 0, tutored: true, bucket: species.map((s) => ({ species: s, cm: s === 'clownfish' ? 10 : 15, kg: 0.1, value: 12 })) });

/** Đấu trùm ở một đảo bằng phím và chuột thật: xử đúng đòn riêng rồi hạ nó. */
async function bossFight(isle, kind, special, reward) {
  const [A, code] = await host({ save: { v: 3, coins: 0, tutored: true, isle, charts: ['bay', isle] } }), B = await guest(code);
  const xu = (p) => G(p, () => window.game.save.coins), before = [await xu(A), await xu(B)];
  await place(A, -0.6, -26.4, 0, -38); await place(B, 0.6, -26.4, 0, -38);
  await cmd(A, '/muc');
  check('trùm đúng loài nổi lên', await until(A, (k) => window.game.coop.shared.giant?.kind === k, kind), await G(A, () => `${window.game.coop.shared.isle} ${window.game.coop.shared.giant?.kind}`));
  await sleep(2500); await shot(A, 'rise-A');
  const castIn = async (p) => {
    for (let i = 0; i < 8; i++) {
      await G(p, () => { const g = window.game, s = g.coop.shared.giant, P = g.player.pos; if (s) g.player.yaw = Math.atan2(-(s.x - P.x), -(s.z - P.z)); g.player.pitch = -0.1; });
      if (await cast(p, 450 + i * 80)) { if (await until(p, () => window.game.phase === 'giant', null, 2500)) return true; await press(p, 'r'); }
    }
    return false;
  };
  check('cả hai mắc dây', (await Promise.all([castIn(A), castIn(B)])).every(Boolean));
  await sleep(600); await shot(A, 'hooked-A'); await shot(B, 'hooked-B');
  const mine = new Map([A, B].map((p) => [p, { held: false, key: null }]));
  const hold = async (p, want) => { const m = mine.get(p); if (want !== m.held) { m.held = want; await (want ? p.mouse.down() : p.mouse.up()); } };
  const lean = async (p, key) => { const m = mine.get(p); if (key === m.key) return; if (m.key) await p.keyboard.up(m.key); if (key) await p.keyboard.down(key); m.key = key; };
  let met = 0, good = 0, prev = '', snaps = 0, shots = new Set();
  const t = Date.now();
  while (Date.now() - t < 150000) {
    for (const p of [A, B]) {
      const s = await G(p, () => { const c = window.game.coop, g = c.shared.giant, l = g?.lines.find((l) => l.id === c.id); return g && { a: g.action, w: g.warn?.action, mine: g.target === c.id, dir: g.dir, heave: g.heave, n: g.lines.length, t: l?.tension, phase: window.game.phase }; });
      if (!s) continue;
      if (p === A && s.a !== prev) {
        if (s.a === special) met++;
        // đập băng, lật rùa: gỡ được thì nó đuối ngay; dây nóng: qua hết nhịp mà không ai đứt
        if (prev === special && s.a === (special === 'heat' ? 'roll' : 'tired')) good++;
        prev = s.a;
      }
      const tag = s.w === special ? 'soon' : s.a === special ? 'act' : null, name = tag && `${tag}-${p === A ? 'A' : 'B'}`;
      if (name && !shots.has(name) && (tag === 'soon' || s.heave > 0.2)) { shots.add(name); await shot(p, name); }
      if (s.phase === 'walk') { snaps++; await hold(p, false); await lean(p, null); await castIn(p); continue; }
      if (s.a === 'freeze' && !s.mine) { await hold(p, false); await p.mouse.down(); await p.mouse.up(); continue; }
      await lean(p, s.a === 'turn' || s.w === 'turn' ? (s.dir < 0 ? 'a' : 'd') : null);
      await hold(p, !(s.a === 'freeze' || s.a === 'dive' || (s.a === 'lunge' && s.mine) || (s.a === 'heat' && !s.mine) || s.t > 0.72));
    }
    if (!(await G(A, () => window.game.coop.shared.giant))) break;
    await sleep(20);
  }
  for (const p of [A, B]) { await hold(p, false); await lean(p, null); }
  check(`gặp đòn ${special} và xử đúng`, met >= 1 && good >= 1, `${good}/${met} lần, đứt ${snaps}, ${((Date.now() - t) / 1000).toFixed(0)}s`);
  check('hạ được trùm', await until(A, () => window.game.save.giants === 1) && await until(B, () => window.game.save.giants === 1));
  const got = [await xu(A) - before[0], await xu(B) - before[1]];
  check('cả hai nhận đúng xu', got.every((c) => c === reward), got.join(' / '));
  await sleep(600); await shot(A, 'won-A'); await shot(B, 'won-B');
}

const scenes = {
  giantfrost: () => bossFight('frost', 'narwhal', 'freeze', 210),
  giantember: () => bossFight('ember', 'crab', 'heat', 290),
  giantruins: () => bossFight('ruins', 'turtle', 'turn', 385),
  async order() {
    const [A, B] = await duo();
    check('cả hai thấy đơn ba dòng', (await both(A, B, (p) => until(p, () => window.game.coop.shared.order?.lines.length === 3))).every(Boolean));
    await shot(A, 'A'); await shot(B, 'B');
    const before = await both(A, B, wallet), reward = await G(A, () => window.game.coop.shared.order.reward);
    await cmd(A, '/don');
    await paid(A, B, before, reward);
    await sleep(600); await shot(A, 'done-A'); await shot(B, 'done-B');
  },
  async relay() {
    const [A, B] = await duo(), before = await both(A, B, wallet);
    const ids = await both(A, B, (p) => G(p, () => window.game.coop.id));
    await cmd(A, '/viec relay');
    await until(A, () => window.game.coop.shared.job?.k === 'relay');
    for (let turn = 0; turn < 4; turn++) {
      const j = await jobOf(A);
      if (!j) break;
      const p = j.ids[j.i] === ids[0] ? A : B;
      check(`lượt ${j.i + 1}: đúng người mắc cá`, await hook(p));
      if (turn === 0) { await shot(A, 'turn-A'); await shot(B, 'turn-B'); }
      const end = await reelAll(p);
      check(`lượt ${j.i + 1}: kéo được`, end === 'caught', end);
      if (end === 'caught') await press(p, 'e');
      await sleep(400);
    }
    check('hết bốn lượt thì việc xong', await until(A, () => !window.game.coop.shared.job));
    // câu cá còn có xu chuỗi: phần thưởng việc phải nằm trong số xu tăng thêm
    const after = await both(A, B, wallet);
    check('cả hai được thưởng việc', after.every((w, i) => w.xu - before[i].xu >= 70 && w.crew === before[i].crew + 1), after.map((w, i) => w.xu - before[i].xu).join(' / '));
  },
  async crate() {
    const [A, B] = await duo(), before = await both(A, B, wallet);
    await cmd(A, '/viec crate');
    await until(B, () => window.game.coop.shared.job?.k === 'crate');
    await shot(A, 'far-A');
    check('A mắc dây vào thùng', await snag(A));
    await A.mouse.down(); await sleep(1000);
    const f0 = (await jobOf(A)).far; await sleep(2500); const f1 = (await jobOf(A)).far;
    check('một người cuốn thì thùng không về', f1 >= f0 - 0.001, `${f0} → ${f1}`);
    await shot(A, 'alone-A'); await A.mouse.up();
    check('B mắc dây vào thùng', await snag(B));
    await sleep(500); await shot(B, 'hooked-B');
    const held = new Map([[A, false], [B, false]]), t = Date.now(); let n = 0, mid = false;
    while (Date.now() - t < 90000) {
      const j = await jobOf(A);
      if (!j) break;
      for (const p of [A, B]) {
        const want = !j.surge && (await G(p, () => window.game.phase)) === 'giant';
        if (want !== held.get(p)) { held.set(p, want); await (want ? p.mouse.down() : p.mouse.up()); }
      }
      if (!mid && j.far < 0.5) { mid = true; await shot(A, 'pull-A'); await shot(B, 'pull-B'); }
      if (j.surge && !n++) await shot(A, 'surge-A');
      await sleep(50);
    }
    for (const p of [A, B]) await p.mouse.up();
    check('hai người kéo được thùng', !(await jobOf(A)), `${((Date.now() - t) / 1000).toFixed(0)} s`);
    await paid(A, B, before, 80, 3);
    check('cả hai về đi lại', (await both(A, B, (p) => until(p, () => window.game.phase === 'walk'))).every(Boolean));
    await sleep(700); await shot(A, 'loot-A'); await shot(B, 'loot-B');
  },
  async cratedrop() {
    const [A, B] = await duo();
    await cmd(A, '/viec crate');
    await until(B, () => window.game.coop.shared.job?.k === 'crate');
    check('cả hai mắc dây', (await snag(A)) && (await snag(B)));
    await A.mouse.down(); await B.mouse.down(); await sleep(1500);
    link.frozen = true;
    check('bạn rớt mạng: việc huỷ, A không kẹt', await until(A, () => !window.game.coop.shared.job && window.game.phase === 'walk', null, 15000));
    await A.mouse.up(); await shot(A, 'dropped-A');
    link.frozen = false; await B.mouse.up();
    check('B nối lại, không kẹt dây', await until(B, () => window.game.coop.on && window.game.coop.up && window.game.phase === 'walk' && !window.game.coop.shared.job, null, 15000));
    await place(A, -0.6, -26.4, 0, -38);
    check('A quăng lại câu được', await hook(A));
  },
  async ring() {
    const [A, B] = await duo(), before = await both(A, B, wallet);
    await cmd(A, '/viec ring');
    await until(B, () => window.game.coop.shared.job?.k === 'ring');
    const spotter = (await jobOf(A)).spotter, isA = (await G(A, () => window.game.coop.id)) === spotter;
    const S = isA ? A : B, C = isA ? B : A;
    // ánh nhẫn là tấm phẳng 4,4 m trong hình co-op
    const gleam = (p) => G(p, () => { let on = null; window.game.crew.group.traverse((o) => { if (o.geometry?.parameters?.width === 4.4) on = o.visible; }); return on; });
    await sleep(500);
    for (const p of [A, B]) { const j = await jobOf(p); await G(p, ([x, z]) => { const P = window.game.player; P.yaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); P.pitch = -0.3; }, [j.x, j.z]); }
    await sleep(300);
    const seen = [await gleam(S), await gleam(C)];
    check('chỉ người được chỉ định thấy ánh nhẫn', seen[0] === true && seen[1] === false, seen.join(' / '));
    await shot(S, 'spotter'); await shot(C, 'other');
    check('người thấy nhẫn được nhắc G', await seeText(S, 'Chỉ chỗ chiếc nhẫn'));
    await press(S, 'g'); await sleep(400); await shot(C, 'pointed');
    let done = false;
    for (let i = 0; i < 4 && !done; i++) {
      if (!(await castAt(C, () => jobOf(C)))) continue;
      if (!(await until(C, () => window.game.coop.shared.job?.by === window.game.coop.id, null, 2000))) { await press(C, 'r'); continue; }
      if (i === 0) { await shot(C, 'lure-C'); await shot(S, 'lure-S'); }
      const t = Date.now();
      if (!(await until(C, () => window.game.school.agents.some((a) => a.by === window.game.coop.id && a.state === 'bite'), null, 20000))) { await press(C, 'r'); continue; }
      console.log('  cá cắn sau', ((Date.now() - t) / 1000).toFixed(1), 's');
      await sleep(80); await C.mouse.down(); await sleep(60); await C.mouse.up();
      if (!(await until(C, () => window.game.phase === 'fight', null, 1500))) continue;
      const end = await reelAll(C);
      if (end === 'caught') { done = true; await press(C, 'e'); }
    }
    check('người kia nhử và bắt được', done && (await until(A, () => !window.game.coop.shared.job)));
    const after = await both(A, B, wallet);
    check('cả hai được thưởng việc', after.every((w, i) => w.xu - before[i].xu >= 90 && w.crew === before[i].crew + 1), after.map((w, i) => w.xu - before[i].xu).join(' / '));
  },
  async chest() {
    const [A, B] = await duo(), before = await both(A, B, wallet);
    await cmd(A, '/viec chest');
    await until(B, () => window.game.coop.shared.job?.k === 'chest');
    await sleep(500); await shot(A, 'search-A');
    const j = await jobOf(A);
    await place(A, j.x - 0.8, j.z, j.x, j.z, -0.6); await place(B, j.x + 0.8, j.z, j.x, j.z, -0.6);
    check('gần kho báu thì nhắc giữ E', await seeText(A, 'Giữ E để đào'));
    const p0 = await myPos(A);
    await A.keyboard.down('e'); await A.keyboard.down('w'); await sleep(3800); await A.keyboard.up('w');
    check('đang đào thì đứng yên', dist(p0, await myPos(A)) < 0.05);
    const one = await jobOf(A);
    check('một người đào không xong', one?.dig === 0 && one.on === 1, JSON.stringify(one));
    await shot(B, 'one-B');
    await B.keyboard.down('e'); await sleep(1600); await shot(A, 'dig-A'); await shot(B, 'dig-B');
    check('hai người đào thì xong', await until(B, () => !window.game.coop.shared.job, null, 8000));
    await A.keyboard.up('e'); await B.keyboard.up('e');
    await paid(A, B, before, 70, 3);
    await sleep(900); await shot(A, 'loot-A'); await shot(B, 'loot-B');
  },
  async pot() {
    const [A, B] = await duo({ save: stock('crab', 'tang') }, { save: stock('clownfish') });
    // trước sạp vẫn mở được sạp dù xô có cá
    await place(A, 4.4, -4.6, 6.2, -4.6); await press(A, 'e');
    check('nồi không cướp phím E của sạp', (await G(A, () => window.game.phase)) === 'shop');
    await press(A, 'Escape'); await A.mouse.click(640, 360); await sleep(300);
    await place(A, 1.6, -3.2, 2.4, -3.2, -0.5); await place(B, 2.4, -2.2, 2.4, -3.2, -0.5); await sleep(500);
    check('đứng cạnh nồi thì nhắc góp cá', await seeText(A, 'Góp cá vào nồi canh'));
    await shot(A, 'before-A');
    await press(A, 'e');
    check('A góp: cá rời xô', await until(A, () => window.game.save.bucket.length === 1 && window.game.coop.shared.pot.by.length === 1));
    await sleep(400); await shot(B, 'one-B');
    await press(B, 'e');
    check('đủ hai người thì nồi chín', await until(A, () => window.game.coop.shared.pot.cool > 0));
    check('cả hai được may mắn', (await both(A, B, (p) => seeText(p, 'Nồi canh chín! May mắn 120 giây nhờ 2 loài'))).every(Boolean));
    await sleep(500); await shot(A, 'served-A'); await shot(B, 'served-B');
    check('đang nguội thì nói còn bao lâu', await seeText(A, 'Nồi canh đang nguội'));
    await cmd(A, '/noi');
    check('nguội xong góp tiếp được', await seeText(A, 'Góp cá vào nồi canh'));
  },
  async gift() {
    const [A, B] = await duo({ save: stock('tang', 'crab') });
    await place(A, 0, -26.4, 0, -28, -0.15); await place(B, 0, -20, 0, -36); await sleep(500);
    await press(A, 't'); await sleep(400);
    check('đứng xa thì không tặng được', (await wallet(A)).xo.length === 2);
    await place(B, 0.4, -28, 0, -26.4, -0.15); await sleep(600);
    check('đứng gần thì nhắc T', await seeText(A, 'Tặng cua đỏ cho B'));
    await shot(A, 'before-A');
    await press(A, 't'); await sleep(600);
    const [a, b] = await both(A, B, wallet);
    check('cá mới nhất sang xô bạn', a.xo.join() === 'tang' && b.xo.join() === 'crab', `${a.xo} | ${b.xo}`);
    check('người nhận không ghi sổ cá', await G(B, () => !Object.keys(window.game.save.log).length));
    check('cả hai có lời báo', (await seeText(A, 'Đã tặng cua đỏ cho B')) && (await seeText(B, 'tặng bạn một con cua đỏ')));
    await shot(A, 'A'); await shot(B, 'B');
  },
  async see() {
    const [A, code] = await host(), B = await guest(code);
    check('vào phòng đổi địa chỉ', (await A.url()).includes(`room=${code}`), await A.url());
    await place(A, 0.6, -20, 0.6, -30); await A.keyboard.down('w'); await sleep(900); await A.keyboard.up('w'); await sleep(900);
    const a = await myPos(A), seen = (await mateSeen(B))[0];
    check('B thấy A đúng chỗ (< 0.2 m)', !!seen && dist(a, seen) < 0.2, seen && dist(a, seen).toFixed(3));
    const fish = (p) => G(p, () => window.game.school.agents.map((f) => [f.id, f.species, f.x, f.z]));
    const [fa, fb] = await Promise.all([fish(A), fish(B)]), m = new Map(fb.map((f) => [f[0], f]));
    const both = fa.filter((f) => m.get(f[0])?.[1] === f[1]), far = Math.max(...both.map((f) => Math.hypot(f[2] - m.get(f[0])[2], f[3] - m.get(f[0])[3])));
    check('cùng một đàn cá', both.length >= fa.length - 2 && both.length > 5 && far < 2, `${both.length}/${fa.length} con, lệch nhất ${far.toFixed(2)} m`);
    await place(B, 0, -26.4, a.x, a.z, -0.1); await place(A, a.x, a.z, 0, -26.4, -0.1);
    await press(B, '6'); await press(A, 'Enter'); await A.keyboard.type('chào cả nhà'); await press(A, 'Enter'); await sleep(500);
    const [da, db] = await Promise.all([A, B].map((p) => G(p, () => window.game.env.day + window.game.env.hour / 24)));
    check('cùng ngày (tuần trăng) và giờ', Math.floor(da) === Math.floor(db) && Math.abs(da - db) * 24 < 0.3, `${da.toFixed(3)} / ${db.toFixed(3)}`);
    check('chat tới máy kia', (await B.locator('.co-chat').innerText()).includes('chào cả nhà'));
    await shot(A, 'A'); await shot(B, 'B');
  },
  async share() {
    const [A, code] = await host(), B = await guest(code);
    await place(A, 0, -26, 0, -36); await place(B, 1.2, -26, 0, -36);
    check('A mắc cá', await hook(A));
    await sleep(500); await press(B, 'e');
    check('B đang kéo cùng', await until(A, () => window.game.coop.mates[0]?.k === 'help'));
    await B.mouse.down(); await sleep(300); await B.mouse.up();
    let n = 0;
    const end = await reelAll(A, async () => {
      if (++n === 8) { await shot(B, 'help-B'); await shot(A, 'help-A'); }
      const want = await G(B, () => { const f = window.game.coop.mates[0]?.f; return !!f && f.tension < 0.6 && f.action === 'rest'; });
      await (want ? B.mouse.down() : B.mouse.up());
    });
    await B.mouse.up(); await sleep(800);
    const c = await G(A, () => window.game.caught), got = await G(B, () => window.game.save.bucket);
    check('A bắt được', end === 'caught', end);
    check('B nhận con y hệt', got.length === 1 && got[0].species === c?.species && got[0].cm === c?.cm, JSON.stringify(got));
    await shot(B, 'card-B'); await shot(A, 'card-A'); await press(A, 'e');
  },
  async scoop() {
    const [A, code] = await host(), B = await guest(code);
    await place(A, 0, -26, 0, -36); await place(B, 1, -26.5, 0, -36);
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      if (!(await hook(A))) break;
      let last = 0;
      await reelAll(A, async () => {
        const f = await G(A, () => { const f = window.game.fight; return f && { x: f.fish.x, z: f.fish.z, d: f.dist, s: f.stamina, a: f.action }; });
        if (!f || f.d > 6.4 || f.s >= 0.48 || !['rest', 'tired'].includes(f.a) || Date.now() - last < 1500) return;
        // B bước tới chỗ đứng được gần cá nhất rồi vợt
        await place(B, Math.max(-1, Math.min(1, f.x)), Math.max(-26.8, Math.min(-22, f.z)), f.x, f.z, -0.35); await sleep(350);
        if (!last) await shot(B, 'before-B');
        last = Date.now(); await B.keyboard.press('f'); await sleep(500);
        if ((await G(A, () => window.game.phase)) === 'caught') { ok = true; await shot(A, 'netted-A'); }
      });
      if (!ok && (await G(A, () => window.game.phase)) === 'caught') await press(A, 'e');
    }
    await sleep(600);
    check('B vợt được cá cho A', ok);
    check('người vợt nhận một con', (await G(B, () => window.game.save.bucket.length)) === 1);
    await shot(B, 'card-B');
  },
  async chum() {
    const [A, code] = await host(), B = await guest(code);
    await place(A, 0, -26, 0, -36); await place(B, 1.1, -26, 1.1, -36);
    for (const p of [A, B]) {
      if (!(await hook(p))) { check('mắc cá', false); continue; }
      const end = await reelAll(p); check('kéo được', end === 'caught', end);
      if (end === 'caught') await press(p, 'e');
    }
    await sleep(500);
    const streak = await G(A, () => window.game.coop.shared.streak);
    check('hai người câu nối tiếp thì có chuỗi', streak >= 1, `×${streak}`);
    await place(A, 0, -26, 0, -34, -0.4); await press(A, 'c'); await sleep(600);
    const z = await Promise.all([A, B].map((p) => G(p, () => window.game.coop.shared.chum)));
    check('cả hai thấy vùng mồi', !!z[0] && !!z[1], JSON.stringify(z[0]));
    const had = await G(B, () => window.game.save.bucket.length); await place(B, 1.1, -26, 1, -34, -0.4); await press(B, 'c');
    check('đang có mồi thì C không tốn cá', (await G(B, () => window.game.save.bucket.length)) === had, `xô ${had}`);
    await press(B, 'g'); await sleep(300); await shot(A, 'A'); await shot(B, 'B');
  },
  async giant() {
    const [A, code] = await host(), B = await guest(code);
    await place(A, -0.6, -26.4, 0, -38); await place(B, 0.6, -26.4, 0, -38);
    await press(A, 'Enter'); await A.keyboard.type('/muc'); await press(A, 'Enter');
    check('mực nổi lên', await until(A, () => !!window.game.coop.shared.giant));
    await sleep(2500); await shot(A, 'rise-A');
    const castIn = async (p) => {
      for (let i = 0; i < 8; i++) {
        await G(p, () => { const g = window.game, s = g.coop.shared.giant, P = g.player.pos; if (s) g.player.yaw = Math.atan2(-(s.x - P.x), -(s.z - P.z)); g.player.pitch = -0.1; });
        if (await cast(p, 450 + i * 80)) { if (await until(p, () => window.game.phase === 'giant', null, 2500)) return true; await press(p, 'r'); }
      }
      return false;
    };
    check('cả hai mắc dây', (await Promise.all([castIn(A), castIn(B)])).every(Boolean));
    await sleep(600); await shot(A, 'hooked-A'); await shot(B, 'hooked-B');
    // B cố tình ghì lì cho đứt dây
    await B.mouse.down();
    let snapped = false, recast = false, won = false, mid = false; const held = new Map([[A, false]]);
    const t = Date.now();
    while (Date.now() - t < 160000 && !won) {
      if (!snapped && (await G(B, () => window.game.phase)) === 'walk') { snapped = true; await B.mouse.up(); await shot(B, 'snap-B'); recast = await castIn(B); held.set(B, false); }
      for (const p of snapped ? [A, B] : [A]) {
        const s = await G(p, () => { const c = window.game.coop, g = c.shared.giant, l = g?.lines.find((l) => l.id === c.id); return g && l && { a: g.action, mine: g.target === c.id, t: l.tension, w: l.wear }; });
        if (!s) continue;
        const want = s.a === 'dive' || (s.a === 'lunge' && s.mine) ? false : s.a === 'heave' ? true : s.t < (held.get(p) ? 0.68 : 0.5) && s.w < 0.8;
        if (want !== held.get(p)) { held.set(p, want); await (want ? p.mouse.down() : p.mouse.up()); }
      }
      const hp = await G(A, () => window.game.coop.shared.giant?.hp);
      if (!mid && hp < 0.6) { mid = true; await shot(A, 'mid-A'); await shot(B, 'mid-B'); }
      won = (await G(A, () => window.game.save.giants)) > 0;
      await sleep(50);
    }
    check('B đứt dây rồi quăng lại được', snapped && recast);
    check('hạ được mực', won, `${((Date.now() - t) / 1000).toFixed(0)} s`);
    await sleep(900); await shot(A, 'win-A'); await shot(B, 'win-B');
    const r = await Promise.all([A, B].map((p) => G(p, () => ({ g: window.game.save.giants, c: window.game.save.coins, phase: window.game.phase }))));
    check('cả hai được thưởng', r.every((v) => v.g === 1 && v.c >= 160 && v.phase === 'walk'), JSON.stringify(r));
  },
  async boat() {
    const save = { v: 3, coins: 0, boat: true, charts: ['bay', 'frost'], tutored: true };
    const [A, code] = await host({ save }), B = await guest(code);
    const at = await G(A, () => ({ x: window.game.boat.x, z: window.game.boat.z }));
    await place(A, at.x > 0 ? 1 : -1, at.z, at.x, at.z, -0.4); await press(A, 'e');
    check('A lên thuyền', await G(A, () => window.game.aboard));
    await place(B, at.x > 0 ? 1 : -1, at.z, at.x, at.z, -0.4); await sleep(700); await shot(B, 'near-B'); await press(B, 'e'); await sleep(500);
    const b0 = await myPos(B);
    await A.keyboard.down('w'); await sleep(3500); await A.keyboard.up('w'); await sleep(2500);
    const [a, b] = await Promise.all([G(A, () => ({ x: window.game.boat.x, z: window.game.boat.z })), myPos(B)]);
    check('B đi nhờ cùng thuyền', dist(b0, b) > 4 && dist(a, b) < 1.6, `đi ${dist(b0, b).toFixed(1)} m, cách tâm thuyền ${dist(a, b).toFixed(2)} m`);
    await G(B, () => { window.game.player.pitch = -0.25; }); await shot(B, 'ride-B'); await shot(A, 'drive-A');
    await G(A, () => { const b = window.game.boat; b.x = 0; b.z = -62; b.speed = 0; }); await sleep(600); await press(A, 'e');
    check('A mở hải đồ', (await G(A, () => window.game.phase)) === 'chart');
    await A.getByRole('button', { name: /Đảo Băng|Vịnh Băng|Băng/ }).last().click(); await sleep(600); await shot(B, 'vote-B');
    await press(B, 'y');
    await sleep(1800); await shot(B, 'sailing-B');
    check('cả nhóm sang đảo mới', (await Promise.all([A, B].map((p) => until(p, () => window.game.phase === 'walk' && window.game.coop.shared.isle === 'frost', null, 9000)))).every(Boolean));
    await sleep(2500);
    const isles = await Promise.all([A, B].map((p) => G(p, () => window.game.save.isle)));
    check('save.isle chỉ đổi ở người có hải đồ', isles[0] === 'frost' && isles[1] === 'bay', isles.join(' / '));
    await shot(A, 'arrived-A'); await shot(B, 'arrived-B');
    await press(A, 'm'); await sleep(2300); await shot(A, 'map-A');
    await A.getByRole('button', { name: /Vịnh Hoàng Hôn/ }).click(); await sleep(600);
    check('phím M: A đề nghị rồi về lại cầu, B thấy phiếu', (await G(A, () => window.game.phase)) === 'walk' && (await G(B, () => window.game.coop.shared.voyage?.isle)) === 'bay');
    await press(B, 'y');
    check('phím M: cả nhóm về vịnh', (await Promise.all([A, B].map((p) => until(p, () => window.game.phase === 'walk' && window.game.coop.shared.isle === 'bay', null, 12000)))).every(Boolean));
    await press(B, 'Escape'); await B.getByRole('button', { name: 'Rời phòng' }).click(); await sleep(1000);
    check('rời phòng về đảo của save', (await G(B, () => !window.game.coop.on && window.game.save.isle)) === 'bay' && !(await B.url()).includes('room='), await B.url());
    await shot(B, 'left-B');
  },
  async net() {
    const [A, code] = await host(), B = await guest(code);
    await place(A, 0, -26, 0, -36); await place(B, 0.8, -22, 0.8, -36);
    check('B mắc cá', await hook(B));
    const before = await myPos(B);
    await B.reload(); await B.waitForFunction(() => document.title === 'ready' && window.game.coop.on, null, { timeout: 30000 });
    await sleep(600);
    const after = await G(B, () => ({ x: window.game.player.pos.x, z: window.game.player.pos.z, phase: window.game.phase, fight: !!window.game.fight }));
    check('F5 giữa trận: vào lại đúng phòng, đúng chỗ', dist(before, after) < 0.3 && after.phase === 'walk' && !after.fight, JSON.stringify(after));
    check('A vẫn thấy đúng 1 người', (await G(A, () => window.game.coop.room.players.length)) === 2);
    await shot(B, 'f5-B');
    link.frozen = true; await sleep(5000); link.frozen = false; await sleep(2500);
    check('mất mạng 5 giây rồi chơi tiếp trong phòng', await G(B, () => window.game.coop.on && window.game.coop.up && window.game.coop.mates.length === 1));
    link.dead = true; for (const s of link.socks) s.destroy();
    await sleep(1500); await shot(B, 'down-B');
    // máy người chơi chờ nối lại GIVE_UP = 56 giây (shared/coop.ts)
    check('máy chủ tắt hẳn: báo rồi về chơi một mình', await until(B, () => !window.game.coop.on, null, 64000));
    await sleep(300); await shot(B, 'solo-B');
    await B.mouse.click(640, 360); await place(B, 0, -26, 0, -36);
    check('chơi một mình tiếp được', await hook(B));
    check('A không bị ảnh hưởng', await G(A, () => window.game.coop.on && window.game.coop.room.players.length >= 1));
  },
  async solo() {
    link.dead = true;
    const A = await open({ via: true, size: [1600, 900] });
    await A.getByRole('button', { name: /Ra khơi|Tiếp tục/ }).click(); await sleep(2600);
    await place(A, 0, -26, 0, -36);
    check('một mình: câu được', await hook(A));
    await shot(A, 'fight');
    const end = await reelAll(A); check('kéo tới cùng', end === 'caught' || end === 'walk', end);
    await sleep(900); await shot(A, 'end');
    check('không mở WebSocket', A.sockets === 0, String(A.sockets));
  },
  async perfjob() {
    const [A, code] = await host({ size: [1600, 900] });
    const others = [];
    for (const name of ['B', 'C', 'D']) others.push(await guest(code, { name, size: [480, 270] }));
    for (const [i, p] of [A, ...others].entries()) await place(p, -0.9 + i * 0.6, -26.4, 0, -38, -0.08);
    for (const [k, pitch, yaw] of [['crate', -0.1, 0], ['chest', -0.15, Math.PI]]) {
      await cmd(A, `/viec ${k}`); await until(A, (k) => window.game.coop.shared.job?.k === k, k);
      await G(A, ([pitch, yaw]) => { window.game.player.pitch = pitch; window.game.player.yaw = yaw; }, [pitch, yaw]); await sleep(1500);
      const measure = () => G(A, () => new Promise((r) => {
        const d = []; let t0 = performance.now(), l = t0, calls = 0, tris = 0;
        const f = (n) => { d.push(n - l); l = n; const s = window.game.gfx.stats(); calls = Math.max(calls, s.calls); tris = Math.max(tris, s.tris); if (n - t0 < 4000) return requestAnimationFrame(f); d.sort((a, b) => a - b); r({ fps: +(d.length / 4).toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), calls, tris }); };
        requestAnimationFrame(f);
      }));
      const m = await measure();
      await G(A, () => { window.game.crew.group.visible = false; }); const base = await measure(); await G(A, () => { window.game.crew.group.visible = true; });
      console.log('  không vẽ hình co-op:', base.calls, 'draw,', base.tris, 'tri');
      await shot(A, k);
      check(`4 người + ${k}: 60 FPS, < 110 draw, < 205k tam giác`, m.fps >= 57 && m.calls < 110 && m.tris < 205000, JSON.stringify(m));
    }
  },
  async perf() {
    const isle = process.env.ISLE ?? 'bay', [A, code] = await host({ size: [1600, 900], save: { v: 3, coins: 0, tutored: true, isle, charts: ['bay', isle] } });
    const others = [];
    for (const [i, name] of ['B', 'C', 'D'].entries()) others.push(await guest(code, { name, size: [480, 270] }));
    const all = [A, ...others];
    for (const [i, p] of all.entries()) await place(p, -0.9 + i * 0.6, -26.4, 0, -38, -0.08);
    await press(A, 'Enter'); await A.keyboard.type('/muc'); await press(A, 'Enter'); await sleep(2800);
    for (const p of all) { await G(p, () => { window.game.player.pitch = -0.1; }); await p.mouse.click(p.viewportSize().width / 2, p.viewportSize().height / 2); for (let k = 0; k < 5; k++) { if (await cast(p, 500 + k * 100)) { if (await until(p, () => window.game.phase === 'giant', null, 2500)) break; await press(p, 'r'); } } }
    const measure = () => G(A, () => new Promise((r) => {
      const d = []; let t0 = performance.now(), l = t0, calls = 0, tris = 0;
      const f = (n) => { d.push(n - l); l = n; const s = window.game.gfx.stats(); calls = Math.max(calls, s.calls); tris = Math.max(tris, s.tris); if (n - t0 < 4000) return requestAnimationFrame(f); d.sort((a, b) => a - b); r({ fps: +(d.length / 4).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), calls, tris, scale: s.scale, quality: window.game.save.settings.quality }); };
      requestAnimationFrame(f);
    }));
    const m = await measure();
    // tách phần cảnh đảo và phần hình co-op
    await G(A, () => { window.game.crew.group.visible = false; }); const base = await measure(); await G(A, () => { window.game.crew.group.visible = true; });
    console.log('  không vẽ hình co-op:', base.calls, 'draw,', base.tris, 'tri → co-op thêm', m.calls - base.calls, 'draw,', m.tris - base.tris, 'tri');
    await shot(A, 'giant-4');
    check(`4 người + trùm ở ${isle} giữ 60 FPS ở 1600x900`, m.fps >= 57, JSON.stringify(m));
    check('ngân sách: < 100 draw, < 175k tam giác', m.calls < 100 && m.tris < 175000, `${m.calls} draw, ${m.tris} tri, ${await G(A, () => window.game.coop.shared.giant?.lines.length)} dây`);
  },
};
try { await scenes[scene](); }
catch (e) { check('kịch bản chạy hết', false, e.message.split('\n').slice(0, 3).join(' | ')); await Promise.all(pages.map((p, i) => shot(p, `crash-${i}`).catch(() => {}))); }
check('không lỗi trình duyệt', !errs.length, errs.slice(0, 4).join(' | '));
await browser.close(); proxy.close(); process.exit(fail ? 1 : 0);
