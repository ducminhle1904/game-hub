// Bản sao của .claude/skills/game-engine/scripts/scenes.mjs, chỉ khác: --add nhận nhiều cảnh cách nhau bằng ;; và --cost mở mọi cảnh của một mức cùng lúc rồi đo xen kẽ, để số còn so được khi máy bận.
// Soi các cảnh chuẩn của bốn game và sảnh: chụp, gom lỗi, đếm lệnh vẽ, so với bản cũ, đo tốc độ. Cần vite đang chạy; không đụng code game.
//   node scenes.mjs <địa chỉ> <thư mục ảnh ra> [tuỳ chọn]
//   --old <địa chỉ>     bản cũ chạy ở cổng khác: ảnh xếp cặp cũ | mới, kèm độ lệch hình; --cost in thêm tỉ lệ
//   --only dungeon,hub  chỉ cảnh có tên bắt đầu như vậy          --levels high,medium,low
//   --add 'ten=/duong/dan?q={q}'  thêm một trang, {q} là mức     --engine webkit   nhân của Safari, để bắt lỗi Chrome bỏ qua
//   --cost              ms mỗi khung khi vẽ hết sức, cũ mới đo xen kẽ. Chỉ tin khi máy rảnh
//   --layers            tắt từng lớp của engine rồi đo lại: biết lớp nào tốn bao nhiêu
//   --parts             giấu từng vật trong cảnh rồi đo lại: biết vật nào tốn nhất. Đặt `mesh.name` thì đọc được ngay
//   --open              lần đầu mở trang (cache shader trống): trang đứng hình tổng cộng bao lâu, lần dài nhất bao lâu
//   --setup '<js>'      chạy trong trang trước khi chụp và đo, để dời camera hay bày thêm đồ: "dev.go(12, 30)"
//   --size 1280x720     --dpr 1      màn Retina là 2
// Đồng hồ, requestAnimationFrame và Math.random của trang bị thay bằng bản tất định, nên cùng code thì hai lượt ra cùng hình.
// Ra: <thư mục>/<mức>.jpg là tấm ghép, <thư mục>/<mức>/<cảnh>.png là ảnh đúng cỡ để phóng to, <thư mục>/so.json. Thoát mã 1 khi có cảnh lỗi.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium, webkit } from 'playwright-core';

const sharp = createRequire(path.resolve(import.meta.dirname, '../../../packages/assets/package.json'))('sharp');
const args = process.argv.slice(2), flag = (k) => args.includes(k) && !!args.splice(args.indexOf(k), 1);
const opt = (k, d) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : d);

const SCENES = {
  'hub': '/apps/hub/dev-sea.html?shot=1', 'hub/dem': '/apps/hub/dev-sea.html?shot=1&night=1',
  'fishing/dock': '/fishing/dev-world.html?v=dock&h=17.5', 'fishing/dao': '/fishing/dev-world.html?v=back&h=12', 'fishing/dem': '/fishing/dev-world.html?v=back&h=21',
  'prop-hunt/village': '/prop-hunt/preview.html?map=village&dist=40&q={q}', 'prop-hunt/apartment': '/prop-hunt/preview.html?map=apartment&dist=40&q={q}',
  'dungeon/1': '/dungeon/dev-stage.html?n=1&seed=7&size=4&q={q}', 'dungeon/3': '/dungeon/dev-stage.html?n=3&seed=7&size=4&q={q}',
  'homebound/camp': '/homebound/dev-stage.html?go=camp&bar=0&q={q}', 'homebound/old': '/homebound/dev-stage.html?go=old&bar=0&clock=0.4&q={q}',
};
/** mức mà trang không có thì bỏ qua */ const HAS = { hub: ['high', 'low'], 'prop-hunt': ['ultra', 'high', 'medium', 'low'], dungeon: ['ultra', 'high', 'medium', 'low'] };
/** từng lớp của engine và cách tắt nó ở preset */ const LAYERS = { ao: { ao: 0 }, bloom: { bloom: false }, air: { air: false }, mirror: { mirror: false }, tilt: { tilt: false }, 'ao còn 3': { ao: 3 }, 'msaa còn 2': { msaa: 2 }, 'mật độ còn 1': { dpr: 1 }, 'vẽ lại bóng': { still: true } };

const add = opt('--add'), setup = opt('--setup'), old = opt('--old'), only = opt('--only', '').split(',').filter(Boolean), levels = opt('--levels', 'high,medium,low').split(','), engine = opt('--engine', 'chrome');
const cost = flag('--cost'), layers = flag('--layers'), parts = flag('--parts'), first = flag('--open'), slow = cost || layers || parts, [W, H] = opt('--size', '1280x720').split('x').map(Number), dpr = +opt('--dpr', 1), [base, out] = args;
if (add) for (const a of add.split(';;')) SCENES[a.slice(0, a.indexOf('='))] = a.slice(a.indexOf('=') + 1);
const names = Object.keys(SCENES).filter((n) => !only.length || only.some((o) => n.startsWith(o)));
if (!out || args.length > 2 || !names.length) { console.error(`cách dùng: scenes.mjs <địa chỉ> <thư mục ảnh ra> [--old địa chỉ] [--only tên,tên] [--levels high,medium,low] [--add 'tên=/đường/dẫn?q={q}'] [--setup 'js'] [--engine webkit] [--cost] [--layers] [--parts] [--open]\ncảnh có sẵn: ${Object.keys(SCENES).join(' ')}`); process.exit(2); }
if (engine === 'webkit' && (slow || first)) { console.error('WebKit khoá nhịp khung theo màn hình nên không đo tốc độ được, chỉ dùng để soi lỗi và hình'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

/** chạy trong trang, trước mọi script khác. Khung hình chỉ chạy khi công cụ gọi `tick`, mỗi khung đúng 1/60 giây */
function inject() {
  const real = performance.now.bind(performance), base = Date.UTC(2026, 0, 1), gls = [], px = new Uint8Array(4), get = HTMLCanvasElement.prototype.getContext;
  let seed = 7, now = 0, beat = 0, id = 1e6, queue = [], auto = true;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) { const g = get.call(this, kind, ...a); if (g && kind === 'webgl2' && !gls.includes(g)) gls.push(g); return g; };
  performance.now = () => now; Date.now = () => base + now;
  window.requestAnimationFrame = (fn) => { queue.push([++id, fn]); return id; };
  window.cancelAnimationFrame = (n) => { queue = queue.filter((q) => q[0] !== n); };
  // độ phân giải động đọc nhịp khung ở đây: cho nó thấy đúng 60 khung một giây, không thì đang đo nó tự hạ hình
  Object.defineProperty(AnimationTimeline.prototype, 'currentTime', { configurable: true, get: () => (beat * 1000) / 60 });
  const pipe = () => [...document.querySelectorAll('canvas')].find((c) => c.pipe)?.pipe, rest = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const flush = () => { const due = queue; queue = []; for (const [, fn] of due) fn(now); };
  const tick = () => { now += 1000 / 60; beat++; flush(); };
  const sync = () => { for (const g of gls) if (!g.isContextLost()) { const f = g.getParameter(g.FRAMEBUFFER_BINDING); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); g.bindFramebuffer(g.FRAMEBUFFER, f); } };
  /** Chờ đủ shader mà cảnh đứng yên: cất vòng khung hình của game sang bên, chỉ chạy phần của engine. Mỗi lượt chờ một khác, để game chạy theo thì hai lượt ra hai hình. */
  const settle = async () => {
    const p = pipe(), end = real() + 25000, held = queue; let done = !p;
    if (p) { queue = []; void p.settle({ all: true }).then(() => { done = true; }); }
    while (!done && real() < end) { flush(); await rest(4); }
    if (p) queue = [...held, ...queue];
    return done;
  };
  window.__soi = {
    tick,
    /** đặt mức cho trang không nhận mức trên địa chỉ; trả false khi không có cách nào */
    level(l) { if (window.gfx?.setQuality) window.gfx.setQuality(l); else if (pipe()) pipe().setQuality(l, true); else return l === 'high'; return true; },
    /** chờ shader rồi chạy đúng 90 khung; trả số lệnh vẽ, tam giác lớn nhất của một khung trong 30 khung cuối (vài khung đầu game còn đang áp mức) */
    async freeze() {
      const ok = await settle(); let calls = 0, tris = 0;
      now = 1e5; seed = 11;
      for (let i = 0; i < 90; i++) { tick(); const n = i < 60 ? null : (pipe() ?? window.gfx)?.renderer.info.render; calls = Math.max(calls, n?.calls ?? 0); tris = Math.max(tris, n?.triangles ?? 0); if (i % 8 === 7) { sync(); await rest(0); } }
      sync(); return { ok, calls, tris };
    },
    state() { const p = pipe(); if (!p) return null; const g = p.renderer.getContext(); return { level: p.level, wait: p.pending, error: g.getError(), lost: g.isContextLost() }; },
    /** ms mỗi khung, tính tới lúc GPU vẽ xong */
    run(n) { for (let i = 0; i < 6; i++) tick(); sync(); const t = real(); for (let i = 0; i < n; i++) { tick(); if (i % 8 === 7) sync(); } sync(); return (real() - t) / n; },
    /** đổi tạm preset đang chạy rồi dựng lại hậu kỳ; trả các giá trị cũ */
    async preset(change) {
      const p = pipe(), m = p.renderer.shadowMap;
      // ngừng vẽ lại bản đồ bóng, kể cả khi game tự đòi
      if (change.still) { auto = m.autoUpdate; m.autoUpdate = false; Object.defineProperty(m, 'needsUpdate', { get: () => false, set() {}, configurable: true }); return { still: false }; }
      if (change.still === false) { delete m.needsUpdate; m.autoUpdate = auto; m.needsUpdate = true; return null; }
      const keep = Object.fromEntries(Object.keys(change).map((k) => [k, p.preset[k]])); Object.assign(p.preset, change); p.rebuild(); await settle(); return keep;
    },
    has: () => ({ ...pipe()?.preset }),
    /** ms mỗi khung bớt được khi giấu từng vật, tốn nhất đứng đầu */
    parts() {
      const r = pipe().renderer, draw = r.render, all = []; let scene = null, most = 0;
      r.render = function (s, c) { let n = 0; s.traverse(() => { n++; }); if (n > most) { most = n; scene = s; } return draw.call(this, s, c); };
      tick(); r.render = draw;
      scene.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) all.push(o); });
      const many = (o) => (o.isInstancedMesh ? o.count : o.isBatchedMesh ? o.instanceCount : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);
      const size = (o) => { const g = o.geometry; if (!o.isMesh) return 0; if (o.isBatchedMesh) return Math.round(o._multiDrawCounts.slice(0, o._multiDrawCount).reduce((n, k) => n + k, 0) / 3); return Math.round(((g.index ?? g.attributes.position).count / 3) * many(o)); };
      const name = (o) => {
        for (let q = o; q && q !== scene; q = q.parent) if (q.name) return q === o ? q.name : `${q.name} > ${o.type}`;
        const whole = o.isInstancedMesh || o.isBatchedMesh ? o : o.geometry; if (!whole.boundingBox) whole.computeBoundingBox();
        const { min, max } = whole.boundingBox; return `không tên, ${many(o) > 1 ? `${many(o)} bản, ` : ''}cỡ ${['x', 'y', 'z'].map((k) => +(max[k] - min[k]).toFixed(1)).join('x')} m`;
      };
      const probe = (q) => { const a = this.run(12), { mask } = q.o.layers; q.o.layers.mask = 0; const b = this.run(12); q.o.layers.mask = mask; q.x.push(a - b); };
      const rows = all.map((o) => ({ o, ten: name(o), tamGiac: size(o), x: [] }));
      // một lượt cho mọi vật, rồi đo kỹ những vật đứng đầu
      for (const q of rows) probe(q);
      const top = rows.sort((a, b) => b.x[0] - a.x[0]).slice(0, 14); for (let k = 0; k < 4; k++) for (const q of top) probe(q);
      return top.map(({ ten, tamGiac, x }) => ({ ten, tamGiac, ms: x.sort((a, b) => a - b)[2] })).sort((a, b) => b.ms - a.ms).filter((q) => q.ms > 0.05).slice(0, 8);
    },
  };
}
/** chạy trong trang khi đo `--open`: mỗi shader một hằng số riêng nên cache của trình duyệt lẫn của máy đều vô dụng, đúng như máy của người mới */
function chill() {
  const P = WebGL2RenderingContext.prototype, source = P.shaderSource, long = (window.__dung = []);
  P.shaderSource = function (s, t) { const v = /gl_Position/.test(t), u = v ? 'uQv' : 'uQf'; return source.call(this, s, t.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, `uniform highp float ${u}; void main() { if (${u} == ${(Math.random() * 1e3 + 1).toFixed(5)}) ${v ? '{ gl_Position = vec4(0.); return; }' : 'return;'}`)); };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push(e.duration); }).observe({ type: 'longtask', buffered: true });
}
// trang tầng ngầm gán `window.dev` trước khi tải xong, nên còn phải đợi nó vẽ khung đầu
const READY = "document.title === 'ready' || window.__ready || window.__game || window.__stage || (window.dev && (!window.dev.stats || window.dev.stats.calls > 0)) || window.stats";

/** `free`: bỏ khoá nhịp khung, chỉ để đo tốc độ; mở trang kiểu đó thì GPU bị dồn việc, số đứng hình thành sai */
const launch = (free) => (engine === 'webkit' ? webkit.launch() : chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...(free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] }));
const browser = await launch(slow), view = { viewport: { width: W, height: H }, deviceScaleFactor: dpr, serviceWorkers: 'block' }, address = (root, name, level) => new URL(SCENES[name].replace('{q}', level), root).href;
/** `wide`: nửa bề rộng của nửa số lần đo nằm giữa, là độ nhiễu */
const med = (x) => [...x].sort((a, b) => a - b)[x.length >> 1], wide = (x) => { const s = [...x].sort((a, b) => a - b); return (s[Math.ceil(s.length * 0.75) - 1] - s[s.length >> 2]) / 2; }, vn = (v, d = 2) => v.toFixed(d).replace('.', ','), can = (n, l) => (HAS[n.split('/')[0]] ?? ['high', 'medium', 'low']).includes(l);

/** mở một cảnh ở một mức, dừng ở đúng một thời điểm. Trả null khi bản đó không đặt được mức này */
async function open(root, name, level) {
  const ctx = await browser.newContext(view), page = await ctx.newPage(), log = [];
  page.on('pageerror', (e) => log.push(`lỗi trang: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/favicon|\/api\//.test(m.location().url)) log.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  await page.addInitScript(inject);
  await page.goto(address(root, name, level));
  // chỉ bơm khung khi trang chưa sẵn sàng, để số khung đã chạy lượt nào cũng như nhau
  for (const end = Date.now() + 60000; !(await page.evaluate(`(${READY}) ? true : (window.__soi?.tick(), false)`));) { if (Date.now() > end) throw new Error('trang không báo sẵn sàng sau 60 giây'); await new Promise((r) => { setTimeout(r, 15); }); }
  if (!SCENES[name].includes('{q}') && !(await page.evaluate((l) => window.__soi.level(l), level))) { await ctx.close(); return null; }
  if (setup) await page.evaluate(`(async () => { ${setup} })()`);
  const { ok, calls, tris } = await page.evaluate(() => window.__soi.freeze()), s = await page.evaluate(() => window.__soi.state());
  if (!ok) log.push('quá 25 giây vẫn thiếu shader');
  if (s?.error) log.push(`lỗi WebGL ${s.error}`);
  if (s?.lost) log.push('mất WebGL context');
  if (s?.wait) log.push(`còn ${s.wait} vật chưa vẽ được`);
  if (s && s.level !== level) log.push(`đang chạy mức ${s.level}, không phải ${level}`);
  return { page, ctx, log, calls, tris };
}
/** độ lệch giữa hai ảnh: phần điểm ảnh đổi thấy được, tính theo phần trăm */
async function apart(a, b) {
  const [x, y] = await Promise.all([a, b].map((p) => sharp(p).removeAlpha().raw().toBuffer())); let n = 0;
  for (let i = 0; i < x.length; i += 3) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 12) n++;
  return (n * 300) / x.length;
}

const result = {}, jobs = levels.flatMap((l) => names.filter((n) => can(n, l)).map((n) => [l, n])), shots = {};
let bad = 0;
async function look([level, name]) {
  const row = ((result[level] ??= {})[name] = {}), sides = [];
  for (const root of old ? [old, base] : [base]) {
    let p = null;
    try { p = await open(root, name, level); } catch (e) { if (root === base) row.loi = [e.message.split('\n')[0]]; } // bản cũ chưa có trang này thì để trống
    if (!p) { sides.push(null); continue; }
    sides.push(await p.page.screenshot());
    fs.mkdirSync(path.join(out, level), { recursive: true }); fs.writeFileSync(path.join(out, level, `${name.replaceAll('/', '-')}${root === base ? '' : '-cu'}.png`), sides.at(-1));
    // lỗi của bản cũ không phải việc của lần soi này
    if (root === base) Object.assign(row, { lenh: p.calls, tamGiac: Math.round(p.tris), loi: [...(row.loi ?? []), ...new Set(p.log)] });
    await p.ctx.close();
  }
  if (sides.length > 1 && sides[0] && sides[1]) row.lech = +(await apart(sides[0], sides[1])).toFixed(1);
  (shots[level] ??= {})[name] = sides;
}
/** đo tốc độ phải chạy từng cảnh một: máy chỉ có một GPU */
async function time([level, name]) {
  const row = result[level][name], who = [...(old && cost ? [['cu', old]] : []), ['ms', base]], pages = [];
  for (const [k, root] of who) { const p = await open(root, name, level).catch(() => null); if (p) pages.push({ k, ...p, x: [] }); }
  if (cost) {
    for (let r = 0; r < 10; r++) for (const p of r % 2 ? [...pages].reverse() : pages) p.x.push(await p.page.evaluate((n) => window.__soi.run(n), 24));
    for (const p of pages) row[p.k] = +med(p.x).toFixed(2);
    row.nhieu = +Math.max(...pages.map((p) => wide(p.x))).toFixed(2);
  }
  const p = pages.at(-1);
  if (layers && p?.k === 'ms') {
    const has = await p.page.evaluate(() => window.__soi.has()), kinds = Object.entries(LAYERS).filter(([, c]) => Object.entries(c).some(([k, v]) => (k === 'still' ? true : k === 'dpr' ? dpr > 1 && has.dpr > 1 : typeof v === 'number' ? has[k] > v : has[k]))), x = kinds.map(() => []);
    // đo xen kẽ có và không có: máy lúc nhanh lúc chậm cũng không lệch hiệu số
    for (let r = 0; r < 5; r++) for (const [i, [, change]] of kinds.entries()) { const a = await p.page.evaluate(() => window.__soi.run(24)), keep = await p.page.evaluate((c) => window.__soi.preset(c), change), b = await p.page.evaluate(() => window.__soi.run(24)); await p.page.evaluate((c) => window.__soi.preset(c), keep); x[i].push(a - b); }
    row.lop = Object.fromEntries(kinds.map(([k], i) => [k, +med(x[i]).toFixed(2)])); row.nhieuLop = +Math.max(...x.map(wide)).toFixed(2);
  }
  if (parts && p?.k === 'ms') row.vat = await p.page.evaluate(() => window.__soi.parts());
  await Promise.all(pages.map((q) => q.ctx.close()));
}
/** trình duyệt mới mỗi lượt, chờ tới khi một giây liền không có việc nào trên 50 ms. Trả [tổng, dài nhất], mili giây */
async function stall(root, name, level) {
  const b = await launch(false), page = await (await b.newContext(view)).newPage();
  await page.addInitScript(chill); await page.goto(address(root, name, level)); await page.waitForFunction(READY, null, { timeout: 60000 });
  for (let n = -1, still = 0; still < 5;) { await page.waitForTimeout(200); const k = await page.evaluate(() => window.__dung.length); still = k === n ? still + 1 : 0; n = k; }
  const long = await page.evaluate(() => window.__dung); await b.close();
  return [long.reduce((a, d) => a + d - 50, 0), Math.max(0, ...long)].map(Math.round);
}

const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = queue.shift());) await look(j); }));
// bản sao để đo khi máy bận: mở mọi cảnh của một mức cùng lúc, đo xen kẽ từng lượt nên cảnh nào cũng chịu cùng một tải
if (cost) for (const level of levels) { const mine = jobs.filter((j) => j[0] === level), pages = (await Promise.all(mine.map(async ([l, n]) => ({ n, ...(await open(base, n, l)), x: [] }))));
  for (let r = 0; r < 10; r++) for (const p of r % 2 ? [...pages].reverse() : pages) p.x.push(await p.page.evaluate((n) => window.__soi.run(n), 24));
  const moc = pages.find((p) => p.n.startsWith('dungeon')); for (const p of pages) { const row = result[level][p.n]; row.ms = +med(p.x).toFixed(2); row.nhieu = +wide(p.x).toFixed(2); row.ti = +med(p.x.map((v, i) => v / moc.x[i])).toFixed(3); } await Promise.all(pages.map((p) => p.ctx.close())); }
if (first) for (const [l, n] of jobs) { const row = result[l][n]; row.mo = await stall(base, n, l).catch(() => undefined); if (old) row.moCu = await stall(old, n, l).catch(() => undefined); }
await browser.close();

for (const [level, name] of jobs) {
  const r = result[level][name], fail = !!r.loi?.length;
  bad += fail ? 1 : 0;
  console.log([`${level.padEnd(6)} ${name.padEnd(20)}`, r.lenh && `${String(r.lenh).padStart(3)} lệnh vẽ, ${String(Math.round(r.tamGiac / 1000)).padStart(3)} nghìn tam giác`, r.lech !== undefined && `lệch hình ${vn(r.lech, 1)}%`, r.ms && `${vn(r.ms)} ms (±${vn(r.nhieu)})${r.nhieu > r.ms * 0.1 ? ' MÁY ĐANG BẬN, đo lại' : ''}`, r.cu && `cũ ${vn(r.cu)} ms, nhanh x${vn(r.cu / r.ms)}`, r.lop && `giá từng lớp (±${vn(r.nhieuLop)}): ${Object.entries(r.lop).map(([k, v]) => `${k} ${vn(v)}`).join(', ')}`, r.mo && `lần đầu mở: đứng ${r.mo[0]} ms, dài nhất ${r.mo[1]} ms${r.moCu ? ` (cũ ${r.moCu[0]}, ${r.moCu[1]})` : ''}`, r.vat && `vật tốn nhất: ${r.vat.map((q) => `${q.ten} ${vn(q.ms)} (${q.tamGiac} tam giác)`).join('; ')}`, fail && `HỎNG ${r.loi.slice(0, 3).join(' ; ')}`].filter(Boolean).join(' | '));
}
for (const level of levels) {
  const list = names.filter((n) => shots[level]?.[n]), tiles = [];
  if (!list.length) continue;
  // ít cảnh thì ô to ra, không để trống
  const per = old ? (list.length > 2 ? 2 : 1) : Math.min(3, list.length), TW = Math.min(W, Math.floor((old ? 1280 : 1920) / per)), TH = Math.round((TW * H) / W);
  for (const [i, n] of list.entries()) for (const [j, s] of shots[level][n].entries()) {
    const left = ((i % per) * (old ? 2 : 1) + j) * TW, top = Math.floor(i / per) * TH, tag = `${old ? (j ? 'mới · ' : 'cũ · ') : ''}${n} · ${level}`;
    if (s) tiles.push({ input: await sharp(s).resize(TW, TH).toBuffer(), left, top });
    tiles.push({ input: Buffer.from(`<svg width="${TW}" height="26"><text x="6" y="18" font-family="Helvetica" font-size="16" font-weight="700" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${tag}${s ? '' : ' (không có trang hoặc mức này)'}</text></svg>`), left, top });
  }
  await sharp({ create: { width: per * (old ? 2 : 1) * TW, height: Math.ceil(list.length / per) * TH, channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 88 }).toFile(path.join(out, `${level}.jpg`));
}
fs.writeFileSync(path.join(out, 'so.json'), JSON.stringify(result, null, 1));
console.log(`${jobs.length} cảnh, ${bad ? `${bad} cảnh HỎNG` : 'không cảnh nào lỗi'}. Mở ảnh ra xem: ${levels.filter((l) => shots[l]).map((l) => path.join(out, `${l}.jpg`)).join(' ')}`);
process.exit(bad ? 1 : 0);
