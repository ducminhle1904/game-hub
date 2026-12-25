import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const DIR = path.dirname(fileURLToPath(import.meta.url)), EV = path.join(DIR, process.env.EV ?? 'evidence');
const { chromium } = createRequire(path.join(DIR, '../../package.json'))('playwright-core');
export const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
export const watch = (p, errs) => { p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 200))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200))); };
export const T = (id, name, ok, v = '') => { const s = `${ok ? '✓' : '✗'} ${id} ${name} | ${v}`; console.log(s); return ok; };
/** Mở trang, tạo phòng, vào vòng với vai cần. */
export async function play(b, { port = 5295, map = 'apartment', team = 'hunter', settings = {}, view = { width: 1440, height: 900 }, phase = 'hunt', errs = [] }) {
  const c = await b.newContext({ viewport: view }), p = await c.newPage(); watch(p, errs); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.__game?.me, null, { timeout: 30000 });
  await p.evaluate(() => __game.net.send({ t: 'create' })); await p.waitForFunction(() => __game.room);
  await p.evaluate((s) => __game.net.send({ t: 'settings', settings: s }), { map, fill: 2, hunters: 1, hideTime: 3, huntTime: 600, rounds: 1, botLevel: 0, ...settings }); await p.waitForTimeout(300);
  for (let k = 0; k < 14; k++) { await p.evaluate(() => __game.net.send({ t: 'start' })); await p.waitForFunction(() => __game.playing && __game.self, null, { timeout: 40000 }); if (await p.evaluate((t) => __game.room.players.find((q) => q.id === __game.me).team === t, team)) break; await p.evaluate(() => __game.net.send({ t: 'stop' })); await p.waitForFunction(() => __game.room.phase === 'lobby'); await p.waitForTimeout(150); }
  if (phase === 'hunt') await p.waitForFunction(() => __game.room.phase === 'hunt', null, { timeout: 40000 }); return p; }
