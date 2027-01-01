// Chụp vài căn nhà đứng riêng, nền trong: node nha1.mjs <chặng> <nhãn> <id,id,...|kiểu:số> [cao px]. Ra <nhãn>-<id>.png
const pw = await import('/private/tmp/city/render/wt2/node_modules/playwright-core/index.mjs'), fs = await import('node:fs'), [phase, tag, want, big = '0'] = process.argv.slice(2), b = await pw.chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 700, height: 900 }, deviceScaleFactor: +big ? 2 : 1 }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://127.0.0.1:5413/games/city/dev-city.html?map=cang&phase=${phase}&h=15.5&q=high&n=10&cars=4&hud=0`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
const out = await p.evaluate(async ({ want }) => {
  const M = dev.city.map, H = dev.city.homes, tick = () => new Promise((f) => setTimeout(f, 0)), C = dev.gfx.camera, pipe = dev.gfx.pipe, S = dev.gfx.scene; dev.hold?.(); cancelAnimationFrame(0);
  const B = M.buildings.filter((q) => q && !q.gone), ids = want.includes(':') ? (() => { const [k, n] = want.split(':'), R = {}; const L = B.filter((q) => k === '*' || q.kind === k || q.sub === k).filter((q) => { const s = `${q.kind}/${q.sub}/${q.floors}`; if (R[s]) return false; R[s] = 1; return true; }); return L.slice(0, +n).map((q) => q.id); })() : want.split(',').map(Number);
  return { ids, info: ids.map((i) => { const q = M.buildings[i]; return `${i}:${q.kind}/${q.sub}/${q.floors}t w${q.w?.toFixed(0)} d${q.d?.toFixed(0)} h${q.h?.toFixed(0)}`; }), keys: Object.keys(dev).join() };
}, { want });
console.log(out.info.join('\n')); console.log(out.keys); await b.close();
