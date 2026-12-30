// Quay một hiệu ứng hay chuyển động thành tấm phim và số đo. Cần vite đang chạy; không đụng code game.
//   node film.mjs <địa chỉ trang> <tiền tố ảnh ra> --do '<js bật hiệu ứng>' [tuỳ chọn]
// Đồng hồ, requestAnimationFrame và Math.random của trang bị thay bằng bản tất định, nên chạy lại ra đúng hình cũ.
// Có --do thì quay hai lượt, có và không có hiệu ứng: hiệu số chính là hiệu ứng. Không có --do thì so với khung đầu.
//   --len 1.2      quay bao nhiêu giây sau khi bật         --warm 0.5   chạy trước bao nhiêu giây rồi mới bật
//   --fps 60       nhịp khung                              --rates 30,144  quay thêm ở các nhịp này rồi so
//   --track '<js>' đo mỗi khung: số, [x,y,z] hoặc {tên: số | [x,y,z]}
//   --setup '<js>' dựng cảnh, đặt máy quay: chạy ở cả hai lượt, trước --warm. Mã dài thì để trong file: --do @file.js
//   --ready '<js>' biểu thức báo trang nạp xong            --size 1280x720   --shots 12   --full (không cắt sát hiệu ứng)
//   --calm         giả lập prefers-reduced-motion           --cost       đo thời gian mỗi khung (chỉ tin khi máy rảnh)
// Ra: <tiền tố>-1.png tấm phim, <tiền tố>-2.png khung đỉnh đúng cỡ người chơi thấy và bản xám, <tiền tố>.json số liệu.
// Thoát mã 1 khi có mục HỎNG.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const sharp = createRequire(path.resolve(import.meta.dirname, '../../../../packages/assets/package.json'))('sharp');
const args = process.argv.slice(2), flag = (k) => args.includes(k) && !!args.splice(args.indexOf(k), 1);
const opt = (k, d) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : d);
const code = (k) => { const v = opt(k); return v?.startsWith('@') ? fs.readFileSync(v.slice(1), 'utf8') : v; };
const act = code('--do'), setup = code('--setup'), LEN = +opt('--len', 1.2), WARM = +opt('--warm', 0.5), FPS = +opt('--fps', 60), SHOTS = +opt('--shots', 12), track = code('--track'), full = flag('--full'), calm = flag('--calm'), timed = flag('--cost');
const rates = (opt('--rates', '') || '').split(',').filter(Boolean).map(Number), [W, H] = opt('--size', '1280x720').split('x').map(Number);
const ready = opt('--ready', "window.__ready || window.__game || window.dev || window.__actors || document.title === 'ready'"), [url, out] = args;
if (!out || args.length > 2) { console.error("cách dùng: film.mjs <địa chỉ> <tiền tố ảnh ra> --do '<js>' [--setup '<js>'] [--len giây] [--warm giây] [--fps 60] [--rates 30,144] [--track '<js>'] [--calm] [--cost]"); process.exit(2); }

/** chạy trong trang, trước mọi script khác */
function inject() {
  const real = performance.now.bind(performance), queue = new Map(), late = [], base = Date.UTC(2026, 0, 1), gl = { link: 0, draw: 0, tex: 0, buf: 0 };
  let now = 0, id = 1e6, seed = 1, live = false;
  const seeded = (s) => { seed = s; };
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => now;
  Date.now = () => base + now;
  window.requestAnimationFrame = (fn) => { queue.set(++id, fn); return id; };
  window.cancelAnimationFrame = (n) => { queue.delete(n); };
  // hẹn giờ đặt sau khi bắt đầu quay thì chạy theo đồng hồ giả, đặt lúc nạp trang thì để yên
  const later = window.setTimeout.bind(window), drop = window.clearTimeout.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => { if (!live || typeof fn !== 'function') return later(fn, ms, ...a); late.push({ id: ++id, at: now + ms, fn: () => fn(...a) }); return id; };
  window.clearTimeout = (n) => { const i = late.findIndex((l) => l.id === n); if (i >= 0) late.splice(i, 1); else drop(n); };
  const P = WebGL2RenderingContext.prototype;
  const count = (name, key, by) => { const f = P[name]; P[name] = function (...a) { gl[key] += by; return f.apply(this, a); }; };
  count('linkProgram', 'link', 1); count('createTexture', 'tex', 1); count('deleteTexture', 'tex', -1); count('createBuffer', 'buf', 1); count('deleteBuffer', 'buf', -1);
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) count(n, 'draw', 1);
  const sheet = document.createElement('canvas'), tiny = document.createElement('canvas'), px = new Uint8Array(4);
  const tick = (ms) => {
    now += ms;
    for (const l of late.filter((x) => x.at <= now).sort((a, b) => a.at - b.at)) { late.splice(late.indexOf(l), 1); l.fn(); }
    const due = [...queue.values()]; queue.clear();
    for (const fn of due) fn(now);
  };
  window.__film = {
    seeded, tick, gl, pending: () => queue.size, start: () => { live = true; now = Math.max(now, 1e5); },
    /** Core nạp shader ngầm theo giờ thật, vật chưa có shader thì chưa vẽ: đứng đồng hồ giả lại chờ cho đủ, kẻo mỗi lượt quay thiếu một kiểu */
    async settle() { const was = live; live = false; await Promise.all([...document.querySelectorAll('canvas')].map((c) => c.pipe?.settle({ all: true }))); live = was; },
    /** chạy một khung, chờ GPU xong; có w, h thì trả ảnh thu nhỏ ghép mọi canvas đang hiện, keep thì kèm ảnh đủ cỡ */
    shoot(ms, w, h, keep) {
      const list = [...document.querySelectorAll('canvas')].filter((c) => c.isConnected && c.clientWidth > 0 && getComputedStyle(c).visibility !== 'hidden'), d0 = gl.draw, t0 = real();
      tick(ms);
      for (const c of list) { const g = c.getContext('webgl2'); if (g) { g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } }
      const o = { cost: real() - t0, draw: gl.draw - d0, link: gl.link, tex: gl.tex, buf: gl.buf };
      if (!w) return o;
      sheet.width = innerWidth; sheet.height = innerHeight; tiny.width = w; tiny.height = h;
      const x = sheet.getContext('2d'), y = tiny.getContext('2d');
      for (const c of list) { const r = c.getBoundingClientRect(); if (c.width && c.height) x.drawImage(c, r.left, r.top, r.width, r.height); }
      y.imageSmoothingQuality = 'high'; y.drawImage(sheet, 0, 0, w, h);
      let bin = ''; const d = y.getImageData(0, 0, w, h).data;
      for (let i = 0; i < d.length; i += 4) bin += String.fromCharCode(d[i], d[i + 1], d[i + 2]);
      o.px = btoa(bin); if (keep) o.png = sheet.toDataURL('image/png').slice(22);
      return o;
    },
  };
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const SW = 320, SH = Math.round((SW * H) / W), N = SW * SH;

/** một lượt quay ở nhịp fps; on: có bật hiệu ứng không; mode: 'phim' giữ ảnh đủ cỡ, 'số' chỉ ảnh thu nhỏ, 'giờ' chỉ đo thời gian */
async function take(fps, on, mode = 'số') {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: calm ? 'reduce' : 'no-preference' }), log = [];
  page.on('pageerror', (e) => log.push(e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) log.push(m.text().slice(0, 200)); });
  await page.addInitScript(inject);
  await page.goto(url);
  // lúc nạp chỉ bơm khung khi trang chưa sẵn sàng, để số khung đã chạy luôn giống nhau
  const until = Date.now() + 60000;
  while (!(await page.evaluate(`(${ready}) ? true : (window.__film?.tick(1000 / 60), false)`).catch(() => false))) {
    if (Date.now() > until) throw new Error(`trang không báo sẵn sàng sau 60 giây${log.length ? `: ${log.join(' ; ')}` : ', thử đặt --ready'}`);
    await new Promise((r) => setTimeout(r, 30));
  }
  const ms = 1000 / fps, frames = [], tracks = [];
  const settle = () => Promise.race([page.evaluate(() => window.__film.settle()), new Promise((_, no) => { setTimeout(no, 60000, new Error('chờ shader quá 60 giây')).unref(); })]);
  if (setup) await page.evaluate(`{ ${setup} }`);
  await settle();
  await page.evaluate(([n, step]) => { const f = window.__film; f.start(); f.seeded(7); for (let i = 0; i < n; i++) f.tick(step); f.seeded(11); }, [Math.max(2, Math.round(WARM * fps)), ms]);
  if (!(await page.evaluate(() => window.__film.pending()))) throw new Error('trang không chạy vòng khung hình (requestAnimationFrame), không quay được');
  const probe = async () => { if (track) tracks.push(await page.evaluate(track)); };
  const shoot = async (step) => {
    const r = await page.evaluate((a) => window.__film.shoot(...a), [step, mode === 'giờ' ? 0 : SW, SH, mode === 'phim']);
    frames.push({ ...r, png: r.png && Buffer.from(r.png, 'base64'), px: r.px && new Uint8Array(Buffer.from(r.px, 'base64')) });
  };
  await shoot(0.001); await probe();
  if (on && act) { await page.evaluate(`{ ${act} }`); await settle(); }
  for (let i = 0; i < Math.round(LEN * fps); i++) { await shoot(ms); await probe(); }
  await page.close();
  return { fps, frames, tracks, log };
}

const chan = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, LIN = Float64Array.from({ length: 256 }, (_, i) => chan(i));

/** so từng khung với lượt đối chứng: diện tích, độ mạnh, chỗ cháy trắng, khung bao */
function effect(run, plain) {
  const rows = [], box = [SW, SH, 0, 0];
  run.frames.forEach((f, i) => {
    const a = f.px, b = plain ? plain.frames[i].px : run.frames[0].px;
    let area = 0, sum = 0, hot = 0;
    for (let k = 0; k < N; k++) {
      const j = k * 3, d = Math.max(Math.abs(a[j] - b[j]), Math.abs(a[j + 1] - b[j + 1]), Math.abs(a[j + 2] - b[j + 2])) / 255;
      if (d < 0.08) continue;
      area++; sum += d;
      if (Math.min(a[j], a[j + 1], a[j + 2]) > 245) hot++;
      if (d > 0.14) { const x = k % SW, y = (k / SW) | 0; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); }
    }
    rows.push({ t: (i * 1000) / run.fps, area: area / N, power: sum / N, hot: area ? hot / area : 0 });
  });
  const peak = rows.reduce((m, r, i) => (r.power > rows[m].power ? i : m), 0), top = rows[peak].power, at = (i) => (i < 0 ? null : Math.round(rows[i].t));
  const past = (k) => rows.findLastIndex((r) => r.power > top * k);
  const cut = rows.findIndex((r, i) => i > peak && rows[i - 1].power > top * 0.15 && rows.slice(i).every((q) => q.power < top * 0.03));
  return {
    rows, peak, box, start: at(rows.findIndex((r) => r.power > top * 0.05)), top: at(peak), half: at(past(0.5)), end: at(past(0.05)), area: Math.max(...rows.map((r) => r.area)), hot: rows[peak].hot,
    total: rows.reduce((s, r) => s + r.power, 0) / run.fps, left: top ? rows.at(-1).power / top : 0, most: (() => { let sum = 0; const all = rows.reduce((s, r) => s + r.power, 0); return at(rows.findIndex((r) => (sum += r.power) >= all * 0.9)); })(), cut: at(cut), none: top < 0.0004,
  };
}

/**
 * Nhấp nháy theo WCAG 2.3.1. Một lượt đổi: sáng lên hay tối đi từ 10% (bên tối dưới 0,8), hoặc đổi qua đỏ gắt. Hai lượt là một lần nháy.
 * Lượt đổi chỉ tính khi hơn 25% của một ô 341x256 cùng đổi một chiều trong hai khung liền nhau: lấp lánh lệch pha thì bỏ.
 * Rồi lấy số lần mà hơn 25% của ô đó đạt tại chính các điểm ảnh ấy trong một giây: vệt sáng chạy ngang chỉ tính một lần.
 * WCAG không nói "cùng lúc" rộng bao nhiêu, nên đếm thêm một lượt với ba khung (rộng): chỉ nhắc, không báo hỏng.
 * Đây là ước lượng, không thay công cụ Harding.
 */
function flashes(run) {
  const BW = Math.max(1, Math.round((341 / W) * SW)), BH = Math.max(1, Math.round((256 / H) * SH)), need = BW * BH * 0.25, F = run.frames.length, two = Math.max(1, Math.round(run.fps * 0.017)), three = Math.max(2, Math.round(run.fps * 0.034));
  const hi = new Float32Array(N), lo = new Float32Array(N), dir = new Int8Array(N), ref = new Float32Array(N * 2), redAt = new Uint8Array(N), blank = () => Array.from({ length: F }, () => new Uint8Array(N)), up = blank(), down = blank(), red = blank();
  run.frames.forEach((f, i) => {
    for (let k = 0; k < N; k++) {
      const r = LIN[f.px[k * 3]], g = LIN[f.px[k * 3 + 1]], b = LIN[f.px[k * 3 + 2]], L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b, Z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b, D = X + 15 * L + 3 * Z || 1, u = (4 * X) / D, v = (9 * L) / D, sat = r + g + b > 0.02 && r / (r + g + b) >= 0.8 ? 1 : 0;
      if (!i) { hi[k] = lo[k] = L; ref[k * 2] = u; ref[k * 2 + 1] = v; redAt[k] = sat; continue; }
      // bám đỉnh và đáy: đổi đủ 0,1 so với đỉnh hay đáy gần nhất mới là một lượt
      hi[k] = Math.max(hi[k], L); lo[k] = Math.min(lo[k], L);
      if (dir[k] <= 0 && L - lo[k] >= 0.1 && lo[k] < 0.8) { up[i][k] = 1; dir[k] = 1; hi[k] = L; } else if (dir[k] >= 0 && hi[k] - L >= 0.1 && L < 0.8) { down[i][k] = 1; dir[k] = -1; lo[k] = L; }
      if ((sat || redAt[k]) && Math.hypot(u - ref[k * 2], v - ref[k * 2 + 1]) > 0.2) { red[i][k] = 1; ref[k * 2] = u; ref[k * 2 + 1] = v; redAt[k] = sat; }
    }
  });
  const most = (maps, near) => {
    let found = 0; const cnt = new Uint8Array(BW * BH), step = (n, size) => { const m = Math.ceil((n - size) / (size >> 2)); return Array.from({ length: m + 1 }, (_, i) => Math.round((i * (n - size)) / Math.max(1, m))); };
    for (const y0 of step(SH, BH)) for (const x0 of step(SW, BW)) {
      const each = (m, fn) => { for (let y = 0; y < BH; y++) for (let x = 0, k = (y0 + y) * SW + x0; x < BW; x++, k++) if (m[k]) fn(y * BW + x); };
      const real = maps.map((map) => { const area = map.map((m) => { let n = 0; each(m, () => n++); return n; }); const sum = (i) => area.slice(Math.max(0, i), Math.max(0, i + near + 1)).reduce((p, q) => p + q, 0); return area.map((_, i) => Math.max(sum(i - near), sum(i)) > need); });
      cnt.fill(0);
      for (let i = 1; i < F; i++) {
        maps.forEach((map, d) => { if (real[d][i]) each(map[i], (q) => cnt[q]++); const o = i - Math.round(run.fps); if (o > 0 && real[d][o]) each(map[o], (q) => cnt[q]--); });
        if (!real.some((r) => r[i])) continue;
        for (;;) { let n = 0; for (const c of cnt) if (c >= (found + 1) * 2) n++; if (n <= need) break; found++; }
      }
    }
    return found;
  };
  return { sáng: most([up, down], two), đỏ: most([red], two), rộng: most([up, down], three) };
}

/** số đo chuyển động của từng tên trong --track */
function motion(run) {
  const wrap = (v) => (typeof v === 'number' || Array.isArray(v) ? { track: v } : v ?? {}), res = {};
  const series = run.tracks.map(wrap);
  for (const name of Object.keys(series[0] ?? {})) {
    const p = series.map((s) => [s[name]].flat().map(Number)), step = p.map((v, i) => (i ? Math.hypot(...v.map((x, k) => x - p[i - 1][k])) : 0)), ms = 1000 / run.fps;
    const far = Math.max(...p.map((v) => Math.hypot(...v.map((x, k) => x - p[0][k])))), fast = step.indexOf(Math.max(...step));
    // giật: một khung nhảy xa gấp ba cả khung trước lẫn khung sau
    const pop = step.findIndex((s, i) => i > 1 && i < step.length - 1 && s > far * 0.1 && s > 3 * Math.max(step[i - 1], step[i + 1]));
    const last = p.at(-1), away = p.map((v) => Math.hypot(...v.map((x, k) => x - last[k]))), rest = away.findLastIndex((d) => d > far * 0.02);
    const o = { far, speed: step[fast] * run.fps, speedAt: Math.round(fast * ms), rest: Math.round((rest + 1) * ms), pop: pop < 0 ? null : Math.round(pop * ms), step, p };
    if (last.length === 1) { const go = last[0] - p[0][0], ex = Math.max(...p.map((v) => (v[0] - last[0]) * Math.sign(go || 1))); o.min = Math.min(...p.flat()); o.max = Math.max(...p.flat()); o.over = Math.abs(go) > far * 0.05 ? ex / Math.abs(go) : null; }
    res[name] = o;
  }
  return res;
}

const vn = (x, d = 1) => x.toFixed(d).replace('.', ','), pct = (x) => `${vn(x * 100)}%`, bad = [], note = [];
// các lượt quay không phụ thuộc nhau nên chạy cùng lúc; đo thời gian thì phải chạy một mình, sau cùng
const jobs = [take(FPS, true, 'phim'), act ? take(FPS, false) : null, ...rates.flatMap((r) => [take(r, true), act ? take(r, false) : null])], [main, plain, ...more] = await Promise.all(jobs);
const fx = effect(main, plain), fl = flashes(main), mo = motion(main), gain = (k) => main.frames.at(-1)[k] - main.frames[0][k] - (plain ? plain.frames.at(-1)[k] - plain.frames[0][k] : 0);
if (main.log.length) bad.push(`trang báo lỗi: ${[...new Set(main.log)].slice(0, 3).join(' ; ')}`);
if (fx.none && !track) bad.push('không thấy gì đổi trên hình: --do không chạy, hiệu ứng ngoài khung nhìn, hoặc quá mờ');
for (const k of ['sáng', 'đỏ']) if (fl[k] > 3) bad.push(`nháy ${k} ${fl[k]} lần trong một giây (WCAG 2.3.1 cho tối đa 3)`);
if (fl.sáng <= 3 && fl.rộng > 3) note.push(`sát ngưỡng nháy: ${fl.sáng} lần, nhưng thành ${fl.rộng} nếu tính cả chỗ lệch nhau ba khung. Nên giảm`);
if (gain('link')) bad.push(`biên dịch ${gain('link')} shader giữa lúc diễn: đưa vật liệu vào cảnh từ lúc nạp`);
if (!fx.none && gain('buf') + gain('tex') > 0) note.push(`thêm ${gain('buf')} buffer, ${gain('tex')} texture chưa trả lại khi hết phim: rò nếu hiệu ứng đã tắt`);
if (!fx.none && fx.cut !== null) note.push(`tắt phụt ở ${fx.cut} ms: từ trên 15% xuống gần 0 trong một khung`);
if (!fx.none && fx.left > 0.05) note.push(`hết phim vẫn còn ${pct(fx.left)} độ mạnh lúc đỉnh: chưa tắt, hoặc cảnh đã đổi thật`);
for (const [n, m] of Object.entries(mo)) if (m.pop !== null) note.push(`${n} nhảy một khung ở ${m.pop} ms`);

console.log(path.basename(out));
if (!fx.none) console.log(`  hiện ${fx.start} ms | đỉnh ${fx.top} ms | trên nửa đỉnh tới ${fx.half} ms | hết ${fx.end} ms | phủ ${pct(fx.area)} màn hình | cháy trắng ${pct(fx.hot)} của phần sáng lúc đỉnh`);
const draws = (r) => Math.max(...r.frames.slice(1).map((f) => f.draw));
console.log(`  lệnh vẽ ${draws(main)}${plain ? ` (không hiệu ứng: ${draws(plain)})` : ''} | nháy trong một giây: sáng ${fl.sáng}, đỏ ${fl.đỏ}`);
for (const [n, m] of Object.entries(mo)) console.log(`  ${n}: đi xa ${vn(m.far, 3)} | nhanh nhất ${vn(m.speed, 2)}/giây ở ${m.speedAt} ms | đứng yên từ ${m.rest} ms${m.min === undefined ? '' : ` | ${vn(m.min, 3)} tới ${vn(m.max, 3)}${m.over === null ? '' : `, vọt quá ${pct(Math.max(0, m.over))}`}`}`);

if (timed) {
  const cost = async (on) => { const l = (await take(FPS, on, 'giờ')).frames.slice(1).map((f) => f.cost).sort((a, b) => a - b); return `${vn(l[l.length >> 1])} ms, lâu nhất ${vn(l.at(-1))} ms`; };
  console.log(`  mỗi khung (luồng chính và GPU, chờ xong): ${await cost(true)}${act ? ` | không hiệu ứng: ${await cost(false)}` : ''}`);
}
const other = {};
for (const [n, r] of rates.entries()) {
  const b = more[n * 2], c = more[n * 2 + 1], e = effect(b, c), k = motion(b), slack = 1000 / Math.min(r, FPS) + 1;
  other[r] = { top: e.top, half: e.half, end: e.end, total: e.total };
  if (b.log.length) bad.push(`${r} khung/giây: ${b.log[0]}`);
  if (!fx.none) {
    const drift = e.total / fx.total - 1;
    console.log(`  ở ${r} khung/giây: đỉnh ${e.top} ms, hết ${e.end} ms, tổng độ mạnh ${drift < 0 ? '' : '+'}${pct(drift)}`);
    if (Math.abs(drift) > 0.25 || Math.abs(e.most - fx.most) > Math.max(slack * 2, fx.most * 0.15)) bad.push(`${r} khung/giây ra hình khác ${FPS}: thứ gì đó tính theo khung chứ không theo giây`);
  }
  for (const [n, m] of Object.entries(mo)) {
    // so với đường gốc trong khoảng cộng trừ một khung của nhịp chậm: lệch pha một khung thì bỏ qua, đi sai đường thì lộ
    let worst = 0; const allow = m.far * 0.05, at = (t) => { const x = Math.min(m.p.length - 1, Math.max(0, (t / 1000) * FPS)), i = Math.floor(x), q = m.p[Math.min(i + 1, m.p.length - 1)]; return m.p[i].map((v, z) => v + (q[z] - v) * (x - i)); };
    for (const [i, v] of k[n].p.entries()) { let near = Infinity; for (let j = -8; j <= 8; j++) near = Math.min(near, Math.hypot(...at((i * 1000) / r + (j / 8) * slack).map((x, z) => x - v[z]))); worst = Math.max(worst, near); }
    console.log(`  ở ${r} khung/giây: ${n} lệch nhiều nhất ${vn(worst, 3)} (cho phép ${vn(allow, 3)})`);
    if (worst > allow) bad.push(`${n} ở ${r} khung/giây đi khác ${FPS}`);
  }
}
await browser.close();

// ── tấm phim ──
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
// dày ở đầu: chỗ đáng xem của một hiệu ứng nằm trong mấy phần mười giây đầu
const last = main.frames.length - 1;
const list = [...new Set(Array.from({ length: SHOTS }, (_, i) => Math.min(last, Math.max(i, Math.round(last * (i / (SHOTS - 1)) ** 1.7)))))];
if (!fx.none && !list.includes(fx.peak)) list[list.reduce((m, v, i) => (i && i < list.length - 1 && Math.abs(v - fx.peak) < Math.abs(list[m] - fx.peak) ? i : m), 1)] = fx.peak;
let [x0, y0, x1, y1] = full || fx.none ? [0, 0, SW, SH] : fx.box;
{ // cắt sát hiệu ứng, chừa lề, giữ tỉ lệ khung, không nhỏ hơn một phần tư màn hình
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, h = Math.min(SH, Math.max(SH / 4, (y1 - y0) * 1.35, ((x1 - x0) * 1.35 * SH) / SW)), w = (h * SW) / SH;
  x0 = Math.min(SW - w, Math.max(0, cx - w / 2)); y0 = Math.min(SH - h, Math.max(0, cy - h / 2)); x1 = x0 + w; y1 = y0 + h;
}
const s = W / SW, crop = { left: Math.round(x0 * s), top: Math.round(y0 * s), width: Math.min(W, Math.floor((x1 - x0) * s)), height: Math.min(H, Math.floor((y1 - y0) * s)) };
crop.width = Math.min(crop.width, W - crop.left); crop.height = Math.min(crop.height, H - crop.top);
const TW = 480, TH = Math.round((TW * H) / W), COL = 4, rowsN = Math.ceil(list.length / COL), CH = 170, label = (text, hot) => Buffer.from(`<svg width="${TW - 4}" height="26"><rect width="${text.length * 10 + 16}" height="26" fill="${hot ? '#d6451f' : '#000a'}"/><text x="8" y="19" font-family="Menlo, monospace" font-size="16" fill="#fff">${text}</text></svg>`);
const tiles = await Promise.all(list.map(async (i, n) => ({ input: await sharp(main.frames[i].png).extract(crop).resize(TW - 4, TH - 4).composite([{ input: label(`${Math.round((i * 1000) / FPS)} ms${i === fx.peak && !fx.none ? ' đỉnh' : ''}`, i === fx.peak && !fx.none), left: 0, top: 0 }]).png().toBuffer(), left: (n % COL) * TW + 2, top: ((n / COL) | 0) * TH + 2 })));
// đường cong: cam = độ mạnh, xanh = diện tích, trắng = tốc độ của --track
const FW = TW * COL, line = (v, color) => { const m = Math.max(...v) || 1; return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${v.map((y, i) => `${((i / (v.length - 1)) * (FW - 20) + 10).toFixed(1)},${(CH - 24 - (y / m) * (CH - 44)).toFixed(1)}`).join(' ')}"/>`; };
const marks = Array.from({ length: Math.floor(LEN * 10) + 1 }, (_, i) => { const x = ((i * 0.1) / LEN) * (FW - 20) + 10; return `<line x1="${x}" x2="${x}" y1="6" y2="${CH - 22}" stroke="#fff2"/><text x="${x}" y="${CH - 6}" font-family="Menlo, monospace" font-size="13" fill="#aaa" text-anchor="middle">${i * 100}</text>`; }).join('');
const names = Object.keys(mo), chart = Buffer.from(`<svg width="${FW}" height="${CH}"><rect width="${FW}" height="${CH}" fill="#16161c"/>${marks}${fx.none ? '' : line(fx.rows.map((r) => r.area), '#4aa3ff') + line(fx.rows.map((r) => r.power), '#ff8a3a')}${names.map((n, i) => line(mo[n].step, ['#ffffff', '#7dff9a', '#ff7ad0', '#ffe14a'][i % 4])).join('')}<text x="${FW - 14}" y="20" text-anchor="end" xml:space="preserve" font-family="Menlo, monospace" font-size="14"><tspan fill="#ff8a3a">độ mạnh  </tspan><tspan fill="#4aa3ff">diện tích</tspan>${names.map((n, i) => `<tspan fill="${['#ffffff', '#7dff9a', '#ff7ad0', '#ffe14a'][i % 4]}">  tốc độ ${n.replace(/[<&]/g, '')}</tspan>`).join('')}</text></svg>`);
await sharp({ create: { width: FW, height: rowsN * TH + CH, channels: 3, background: '#16161c' } }).composite([...tiles, { input: chart, left: 0, top: rowsN * TH }]).png().toFile(`${out}-1.png`);
const top = main.frames[fx.none ? last : fx.peak].png;
await sharp({ create: { width: W, height: H * 2, channels: 3, background: '#000' } }).composite([{ input: top, left: 0, top: 0 }, { input: await sharp(top).grayscale().png().toBuffer(), left: 0, top: H }]).png().toFile(`${out}-2.png`);
fs.writeFileSync(`${out}.json`, JSON.stringify({ url, do: act, fps: FPS, len: LEN, start: fx.start, top: fx.top, half: fx.half, end: fx.end, area: fx.area, hot: fx.hot, left: fx.left, flashes: fl, rates: other, rows: fx.rows, track: Object.fromEntries(Object.entries(mo).map(([n, m]) => [n, m.p])), bad, note }));
for (const n of note) console.log(`  LƯU Ý ${n}`);
for (const b of bad) console.log(`  HỎNG ${b}`);
process.exit(bad.length ? 1 : 0);
