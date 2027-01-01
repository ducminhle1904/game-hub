import { createRequire } from 'node:module'; const R = '/private/tmp/city/render/wt/', { chromium } = createRequire(R + 'package.json')('playwright-core');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }); p.on('pageerror', (e) => console.log('LỖI', e.message));
await p.goto('http://127.0.0.1:5411/games/city/dev-live.html?q=low&t=2289600&speed=4&z=0'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
console.log(JSON.stringify(await p.evaluate(async () => {
  const d = window.dev, S = 30, nap = () => new Promise((f) => { setTimeout(f, 0); }), lag = [], end = [], why = {}, V = [], seen = new Map(), n = { run: 0, max: 0, starts: 0, jump: 0 }; d.hold(); const T = d.clock + 6 * 3600;
  while (d.clock < T) { while (d.clock + 6 > d.have) { d.play(0); await nap(); } d.play(0.05); const now = d.clock / S; n.max = Math.max(n.max, d.cars.fleet.length);
    for (const c of d.cars.fleet) { const k = seen.get(c.id); if (c.mode === 'run') { const due = c.d0 + Math.min(c.d1 - c.d0, Math.max(0, (now - c.t0) * c.V)), b = due - c.d; lag.push(b); n.run++; if (c.v < 0.3) { const g = `dừng, đã chờ ${Math.min(9, Math.floor(c.hold))}s`; why[g] = (why[g] ?? 0) + 1; } if (k?.mode !== 'run') { V.push(c.V); n.starts++; } if (now >= c.t1 && !(k?.t1 === c.t1 && k?.late)) { end.push(c.d1 - c.d); seen.set(c.id, { mode: 'run', t1: c.t1, late: true }); continue; } } seen.set(c.id, { mode: c.mode, t1: c.t1, late: k?.t1 === c.t1 && k?.late }); } }
  const q = (l, u) => { l.sort((x, y) => x - y); return +(l[Math.floor(l.length * u)] ?? 0).toFixed(1); };
  return { n, tre: [q(lag, 0.1), q(lag, 0.5), q(lag, 0.9), q(lag, 0.99)], luc_toi_con_cach: [q(end, 0.1), q(end, 0.5), q(end, 0.9), end.length], V: [q(V, 0.05), q(V, 0.5), q(V, 0.95)], why };
}))); await b.close();
