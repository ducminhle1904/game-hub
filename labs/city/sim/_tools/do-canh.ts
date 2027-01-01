// Đo nhịp từng loại đời thường rồi chỉnh hệ số `k` trong core/daily.ts cho khớp nhịp của danh mục. Chỉ dùng seed của bộ chỉnh.
// node _tools/do-canh.ts [ghi] : in bảng; có `ghi` thì sửa k. Loại nhỏ (co 0) lấy nửa nhịp danh mục cho sổ khỏi ngập, tâm sự lấy một phần tư.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { CATALOG } from '../r2/core/catalog.ts';
import { run } from '../r2/core/sim.ts';
import { YEAR } from '../r2/core/types.ts';
import { eraOf } from '../r2/core/world.ts';
import { town } from '../r2/check/setup.ts';
const J = process.argv.indexOf('--job');
if (J > 0) {
  const [seed, era, years] = process.argv.slice(J + 1), w = town(+seed, 600, era); let py = 0; run(w, 2 * YEAR); const from = w.log.length; for (let y = 3; y <= +years; y++) { run(w, y * YEAR); py += w.alive.length; }
  const n: Record<string, number> = {}; for (const e of w.log.slice(from)) n[e.k] = (n[e.k] ?? 0) + 1; console.log(JSON.stringify({ era, py, n, has: eraOf(w).has, size: (w.log.length - from) / py }));
} else {
  const jobs = [1, 2, 3].flatMap((s) => ['modern', 'medieval'].map((e) => [String(s), e, '9'])), out: { era: string; py: number; n: Record<string, number>; has: string[]; size: number }[] = []; let i = 0;
  await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) { const j = jobs[i++]; out.push(JSON.parse(await new Promise<string>((ok, no) => execFile('nice', ['-n', '10', process.execPath, import.meta.filename, '--job', ...j], { maxBuffer: 1e8 }, (e, s) => (e ? no(e) : ok(s)))))); } }));
  const F = new URL('../r2/core/daily.ts', import.meta.url); let src = readFileSync(F, 'utf8');
  for (const r of CATALOG) {
    const R = (e: string) => { const o = out.filter((x) => x.era === e); return r.khi && !r.khi.every((k) => o[0].has.includes(k.replace('!', '')) !== (k[0] === '!')) ? NaN : (1000 * o.reduce((s, x) => s + (x.n[r.id] ?? 0), 0)) / o.reduce((s, x) => s + x.py, 0); }, a = R('modern'), b = R('medieval'), v = [a, b].filter((x) => !Number.isNaN(x)), m = v.reduce((s, x) => s + x, 0) / v.length, want = r.nhip * (r.id === 'tam-su' ? 0.25 : r.co ? 1 : 0.5), f = Math.min(6, Math.max(0.05, want / Math.max(m, want / 6)));
    console.log(`${r.id.padEnd(20)} hiện đại ${a.toFixed(1).padStart(6)}  thời đầu ${b.toFixed(1).padStart(6)}  muốn ${want.toFixed(1)}`);
    if (process.argv.includes('ghi') && Math.abs(f - 1) > 0.15) src = src.replace(new RegExp(`(id: '${r.id}', k: )([\\d.]+)`, 'g'), (_, h, k) => h + Number(Math.min(0.6, k * f).toPrecision(2)));
  }
  console.log('sổ mỗi 1.000 dân mỗi năm', out.map((x) => `${x.era} ${Math.round(1000 * x.size)}`).join(', ')); if (process.argv.includes('ghi')) writeFileSync(F, src);
}
