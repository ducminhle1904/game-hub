// Thu đúng thứ người chơi nghe: chạy lớp âm thanh thật của một game qua bàn trộn của nó, ghi ra wav. Cần vite đang chạy; không đụng code game.
//   node record.mjs <địa chỉ vite> <game> <thư mục ra> [--keys a,b] [--at 0,8] [--scene <tên>=<js hoặc @file.js>] [--len giây] [--setup '<js>']
// --keys   mỗi khoá tiếng một file <khoá>.wav, phát ngay chỗ người nghe; --at 8 thì phát cách 8 m, ra <khoá>@8.wav
// --scene  một bản thu dài --len giây (mặc định 20). Giá trị là mảng [giây, 'js'], js thấy `a` là đối tượng createAudio() của game:
//          --scene "trum=[[0,'a.track(\"boss\")'],[6,'a.play(\"warn\",{x:0,y:0,z:8})']]"
//          giây 0 chạy trước khi thu và chờ nạp xong file nhạc
// --files  file mới, chưa có trong game: phát qua bàn trộn của core ở mức âm lượng mặc định (0,8; nhạc 0,6; tiếng 1), để so công bằng với tiếng cũ thu bằng --keys
//          kèm --bus music cho nhạc, --gain 0.5 là hệ số game sẽ nhân. Câu Cá có bàn trộn riêng nên số chỉ gần đúng
//          trên Git Bash viết đường dẫn kiểu C:/..., vì danh sách có dấu phẩy không được tự đổi
// --setup  js chạy trước mọi thứ, ví dụ chọn tầng: a.place('crypt')
// Số ngẫu nhiên bị khoá nên thu lại ra giống lần trước. Thoát mã 1 khi có tiếng im hẳn.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : d);
const code = (v) => (v?.startsWith('@') ? fs.readFileSync(v.slice(1), 'utf8') : v);
const keys = opt('--keys', '').split(',').filter(Boolean), at = opt('--at', '0').split(',').map(Number), LEN = +opt('--len', 20), setup = code(opt('--setup')), scene = opt('--scene'), fresh = opt('--files', '').split(',').filter(Boolean), bus = opt('--bus', 'sfx'), boost = +opt('--gain', 1);
const [base, game, out] = args;
if (!out || args.length > 3 || (!keys.length && !scene && !fresh.length)) { console.error("cách dùng: record.mjs <địa chỉ vite> <game> <thư mục ra> [--keys a,b] [--at 0,8] [--files x.mp3,y.mp3 [--bus music] [--gain 1]] [--scene tên=<js>] [--len giây] [--setup '<js>']"); process.exit(2); }
const root = path.resolve(import.meta.dirname, '../../../..'), file = [`games/${game}/client/src/audio/index.ts`, `games/${game}/src/audio/index.ts`].find((f) => fs.existsSync(path.join(root, f)));
if (!file) { console.error(`không thấy audio/index.ts của ${game}`); process.exit(2); }

const GAP = 4, jobs = [];
if (keys.length) jobs.push({ len: GAP * keys.length * at.length + 1, list: at.flatMap((d, j) => keys.map((k, i) => ({ name: d ? `${k}@${d}` : k, t: 1 + (j * keys.length + i) * GAP, k, d }))) });
if (scene) { const i = scene.indexOf('='); jobs.push({ len: LEN, name: scene.slice(0, i), steps: code(scene.slice(i + 1)) }); }

for (const f of fresh) jobs.push({ fresh: fs.readFileSync(f).toString('base64'), bus, boost, name: path.basename(f).replace(/\.\w+$/, '') });

/** chạy trong trang */
async function take({ url, job, setup, GAP }) {
  const SR = 44100, LEAD = 1; // bộ nén cần đứng yên trước: phát ngay giây 0 thì đo hụt 2 đến 3 dB
  const pack = (name, L, R, from, to) => {
    const n = to - from, pcm = new Int16Array(n * 2); let peak = 0;
    for (let i = 0; i < n; i++) for (const [j, d] of [[0, L], [1, R]]) { const v = Math.max(-1, Math.min(1, d[from + i])); peak = Math.max(peak, Math.abs(v)); pcm[2 * i + j] = v * 32767; }
    const u = new Uint8Array(pcm.buffer); let s = '';
    for (let i = 0; i < u.length; i += 32766) s += btoa(String.fromCharCode(...u.subarray(i, i + 32766)));
    return { name, peak, pcm: s };
  };
  if (job.fresh) {
    const { Mixer } = await import('/packages/core/src/audio/mixer.ts');
    const data = await new OfflineAudioContext(2, 1, SR).decodeAudioData(Uint8Array.from(atob(job.fresh), (x) => x.charCodeAt(0)).buffer);
    const c = new OfflineAudioContext(2, Math.ceil(SR * (LEAD + Math.max(3.9, data.duration))), SR), m = new Mixer(c), s = c.createBufferSource(), g = c.createGain();
    m.volumes(0.8, 0.6, 1); g.gain.value = job.boost; s.buffer = data; s.connect(g).connect(m[job.bus]); s.start(LEAD);
    const b = await c.startRendering();
    return { fail: [], cuts: [pack(job.name, b.getChannelData(0), b.getChannelData(1), Math.round((LEAD - 0.02) * SR), b.length)] };
  }
  const c = new OfflineAudioContext(2, Math.ceil(SR * job.len), SR), beats = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let seed = 1, busy = 0, seen = 0;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // game tưởng đây là context thật đang chạy
  Object.defineProperty(c, 'state', { get: () => 'running' });
  const resume = c.resume.bind(c), decode = c.decodeAudioData.bind(c), get = window.fetch;
  c.resume = async () => {};
  window.fetch = async (...a) => { busy++; seen++; try { return await get(...a); } finally { busy--; } };
  c.decodeAudioData = async (b) => { busy++; seen++; try { return await decode(b); } finally { busy--; } };
  window.AudioContext = function () { return c; };
  const every = window.setInterval; window.setInterval = (f) => { beats.push(f); return 0; };
  const quiet = async () => { for (let still = 0, last = -1; still < 5;) { await sleep(100); still = !busy && seen === last ? still + 1 : 0; last = seen; } };
  const a = (await import(url)).createAudio(c);
  a.unlock?.(); await a.ready;
  const run = (js) => new Function('a', js)(a);
  if (setup) run(setup);
  const steps = job.list ? job.list.map((s) => [s.t, () => { try { a.play(s.k, s.d ? { x: 0, y: 0, z: s.d } : null); } catch (e) { throw new Error(`khoá '${s.k}' không có trong game, hoặc phát bị lỗi: ${e.message}`); } }]) : new Function(`return (${job.steps})`)().map(([t, js]) => [t, () => run(js)]);
  for (const [t, f] of steps) if (t <= 0) f();
  await quiet();
  const fail = [], times = new Map();
  for (let t = 0.1; t < job.len - 0.05; t += 0.1) times.set(Math.round(t * 50), []);
  for (const [t, f] of steps) if (t > 0) { const k = Math.round(t * 50); if (!times.has(k)) times.set(k, []); times.get(k).push(f); }
  for (const f of beats) f();
  for (const [k, list] of times) if (k / 50 < job.len) c.suspend(k / 50).then(() => { try { for (const f of beats) f(); for (const f of list) f(); } catch (e) { fail.push(String(e)); } resume(); });
  const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1);
  window.setInterval = every;
  const cut = (name, from, to) => pack(name, L, R, from, to);
  return { fail, cuts: job.list ? job.list.map((s) => cut(s.name, Math.round((s.t - 0.02) * SR), Math.round((s.t + GAP - 0.1) * SR))) : [cut(job.name, 0, L.length)] };
}
const wav = (pcm) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
let bad = false;
try {
  for (const job of jobs) {
    const page = await browser.newPage();
    page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) console.log('  trang báo:', m.text()); });
    await page.route('**/__record', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' }));
    await page.goto(new URL('/__record', base).href);
    const { fail, cuts } = await page.evaluate(take, { url: `/${file}`, job, setup, GAP });
    for (const f of new Set(fail)) { bad = true; console.log('HỎNG', f); }
    for (const { name, peak, pcm } of cuts) {
      fs.writeFileSync(path.join(out, `${name}.wav`), wav(Buffer.from(pcm, 'base64')));
      if (peak < 0.001) bad = true;
      console.log(`${peak < 0.001 ? 'IM   ' : 'ok   '} ${name}.wav  đỉnh ${(20 * Math.log10(peak + 1e-9)).toFixed(1)} dBFS`);
    }
    await page.close();
  }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
