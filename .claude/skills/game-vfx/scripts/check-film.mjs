// Tự kiểm film.mjs bằng một trang mẫu cài sẵn từng lỗi: phải báo đúng lỗi đó, và không báo nhầm bản lành.
//   node .claude/skills/game-vfx/scripts/check-film.mjs      (không cần vite, khoảng 15 giây)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), page = path.join(dir, 'trang.html');
// ô vuông cạnh s (0..1 màn hình), màu c, bật ở T = 0; mỗi lỗi một nhánh
fs.writeFileSync(page, `<!doctype html><body style="margin:0"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas><script>
const f = new URLSearchParams(location.search).get('f'), c = document.getElementById('c'); c.width = innerWidth; c.height = innerHeight;
const g = c.getContext('webgl2'); let T = -1, last = 0, pos = 0, size = 0;
const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; };
const link = () => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, 'void main(){gl_Position=vec4(0.);}')); g.attachShader(p, sh(g.FRAGMENT_SHADER, 'void main(){gl_FragColor=vec4(1.);}')); g.linkProgram(p); };
const box = (s, r, gr = r, b = r) => { const w = c.width * s, h = c.height * s; g.enable(g.SCISSOR_TEST); g.scissor((c.width - w) / 2, (c.height - h) / 2, w, h); g.clearColor(r, gr, b, 1); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.SCISSOR_TEST); };
function go() { T = 0; if (f === 'shader') link(); if (f === 'ro') for (let i = 0; i < 5; i++) g.createTexture(); }
function loop(now) {
  const dt = last ? (now - last) / 1000 : 0; last = now; if (T >= 0) T += dt;
  g.clearColor(.1, .1, .12, 1); g.clear(g.COLOR_BUFFER_BIT);
  const blink = (hz) => (T * hz) % 1 < .5;
  if (T >= 0) {
    const fade = Math.max(0, 1 - T / .4);
    if (['lanh', 'shader', 'ro', 'giat', 'troi'].includes(f)) { if (fade) box(.3, .1 + .8 * fade * Math.min(1, T * 30)); }
    if (f === 'phut' && T < .3) box(.3, .9);
    if (f === 'nhay3' && T < 1 && blink(3)) box(.8, .9); if (f === 'nhay6' && blink(6)) box(.8, .9); if (f === 'nhaynho' && blink(6)) box(.1, .9);
    if (['mot', 'vach'].includes(f) && T < 1.2) { const n = f === 'mot' ? 3 : 9, w = c.width / 12; g.enable(g.SCISSOR_TEST); g.clearColor(.9, .9, .9, 1); for (let i = 0; i < n; i++) { g.scissor((T * (f === 'mot' ? 1.6 : 3) - i * .35) * c.width, 0, w, c.height); g.clear(g.COLOR_BUFFER_BIT); } g.disable(g.SCISSOR_TEST); }
    if (f === 'lap') { g.enable(g.SCISSOR_TEST); g.clearColor(.9, .9, .9, 1); for (let i = 0; i < 960; i++) if ((T * 5 + i * .618034) % 1 < .5) { g.scissor((i % 40) * c.width / 40, ((i / 40) | 0) * c.height / 24, c.width / 40, c.height / 24); g.clear(g.COLOR_BUFFER_BIT); } g.disable(g.SCISSOR_TEST); }
    if (f === 'mem') for (let i = 0; i < 40; i++) box(1 - i / 40, .1 + (.2 + .7 * i / 40) * (.5 - .5 * Math.cos(T * 6 * 6.2832)));
    if (f === 'do6' && blink(6)) box(.8, .45, 0, 0);
    if (f === 'khung') { size = size ? size * .93 : .5; if (size > .03) box(size, .9); }
    if (f === 'giat') pos = T + (T > .3 ? .6 : 0); else if (f === 'troi') pos += (1 - pos) * .1; else pos = 1 - Math.exp(-6 * T);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop); document.title = 'ready';
</script>`);

/** [lỗi cài, câu phải có trong kết quả; null: phải sạch hẳn; false: không được có mục HỎNG; tuỳ chọn thêm] */
const CASES = [
  ['lanh', null, ['--rates', '30,144', '--track', '({x: pos})']], ['nhay3', false], ['nhaynho', false], ['mot', false], ['vach', 'nháy sáng'], ['lap', false], ['nhay6', 'nháy sáng'], ['mem', 'nháy sáng'], ['do6', 'nháy đỏ'], ['phut', 'tắt phụt'], ['shader', 'shader giữa lúc diễn'], ['ro', 'chưa trả lại'],
  ['khong', 'không thấy gì đổi'], ['khung', 'tính theo khung', ['--rates', '30']], ['giat', 'nhảy một khung', ['--track', '({x: pos})']], ['troi', 'đi khác', ['--rates', '30', '--track', '({x: pos})']],
];
const film = path.join(import.meta.dirname, 'film.mjs'), todo = [...CASES];
let wrong = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let c; (c = todo.shift()); ) {
    const [f, want, extra = []] = c;
    const text = await new Promise((done) => execFile('node', [film, `${pathToFileURL(page)}?f=${f}`, path.join(dir, f), '--do', 'go()', ...extra], (e, o, err) => done(o + err)));
    const flags = text.split('\n').filter((l) => /LƯU Ý|HỎNG|Error/.test(l)), ok = want ? flags.some((l) => l.includes(want)) : !flags.some((l) => want === null || !l.includes('LƯU Ý'));
    if (!ok) wrong++;
    console.log(`${ok ? 'đúng' : 'SAI '} ${f.padEnd(8)} ${want ? `chờ "${want}"` : want === null ? 'chờ sạch' : 'chờ không HỎNG'}${ok ? '' : `\n${text}`}`);
  }
}));
fs.rmSync(dir, { recursive: true });
process.exit(wrong ? 1 : 0);
