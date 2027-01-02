// Cho bot chơi nhanh hơn thời gian thật rồi in số đo cân bằng.
// npx tsx tools/balance.ts --runs 40 --size 1..4 --level 1 --chapter 1
// --all: xoay đều đủ mọi tướng thay vì bốn tướng đợt 1; --seed 500000: hạt đầu; --vote saved|slain: ép số phận con cọp, chương 4 thêm none (chưa từng gặp) và each (xoay đều cả ba theo hạt); --out a.jsonl: ghi từng lượt ra file
// --couch: bật luật chơi chung màn hình; --pad: như --couch nhưng bot bấm qua tay cầm (couch-run.ts)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { rng } from '@hub/core/math.ts';
import { lastFloor } from '../shared/chapters.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { CLASS_IDS } from '../shared/config.ts';
import type { ClassId, Fate } from '../shared/types.ts';
import { play } from './run.ts';
import type { RunResult } from './run.ts';
import { playCouch } from './couch-run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
/** đội hình xoay vòng để class nào cũng được đo ở mọi cỡ */
/** `--with <id>`: đội nào cũng có tướng đó; chỗ còn lại xoay trong bốn tướng đợt 1, để không cờ thì so được với mốc cũ */
const FIRST = CLASS_IDS.slice(0, 4);
const WITH = arg('with', '') as ClassId | '';
/** ghế đầu xoay đều, bạn đi cùng bốc theo số thứ tự lượt: cặp tướng nào cũng có lúc đi chung (xoay theo bước nhảy thì hai tướng cách nhau năm ô, như Asclepius và Perseus, không bao giờ gặp) */
const mixed = (size: number, k: number): ClassId[] => {
  const at = k % CLASS_IDS.length, rest = CLASS_IDS.filter((_, i) => i !== at), rand = rng((k + 1) * 2654435761);
  return [CLASS_IDS[at], ...Array.from({ length: size - 1 }, () => rest.splice(Math.floor(rand() * rest.length), 1)[0])];
};
const team = (size: number, k: number): ClassId[] => process.argv.includes('--all') ? mixed(size, k) : WITH
  ? [WITH, ...Array.from({ length: size - 1 }, (_, i) => FIRST.filter((c) => c !== WITH)[(k + i) % (FIRST.includes(WITH) ? 3 : 4)])]
  : Array.from({ length: size }, (_, i) => FIRST[(k + i) % 4]);

const [lo, hi = lo] = arg('size', '1..4').split('..').map(Number);
const runs = Number(arg('runs', '40')), level = Number(arg('level', '1')) as 0 | 1 | 2;
const chapter = Number(arg('chapter', '1')) as ChapterId;
const first = Number(arg('seed', '1000')), vote = (arg('vote', '') || undefined) as Fate | 'none' | 'each' | undefined;
const FATES = ['saved', 'slain', 'none'] as const;
const floors = Array.from({ length: lastFloor(chapter) }, (_, i) => i);
const jobs: [size: number, k: number][] = [];
for (let s = lo; s <= hi; s++) for (let k = 0; k < runs; k++) jobs.push([s, k]);

if (process.argv.includes('--worker')) {
  const [part, of] = arg('worker', '0/1').split('/').map(Number);
  for (let i = part; i < jobs.length; i += of) {
    const [t, seed] = [team(...jobs[i]), first + jobs[i][1]];
    const r = process.argv.includes('--pad') ? playCouch(t, seed, level, 25 * 60, chapter) : play(t, seed, level, 30 * 60, process.argv.includes('--couch'), chapter, vote === 'each' ? FATES[jobs[i][1] % 3] : vote);
    process.stdout.write(`${JSON.stringify(r)}\n`);
  }
} else {
  const n = Math.min(Number(arg('jobs', '4')), availableParallelism()), start = Date.now();
  const all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<RunResult[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`tiến trình con lỗi ${code}`)) : done(out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)))));
  })))).flat();
  if (arg('out', '')) writeFileSync(arg('out', ''), all.map((r) => JSON.stringify(r)).join('\n'));
  report(all);
  console.log(`\n${all.length} lượt trong ${((Date.now() - start) / 1000).toFixed(0)} s`);
}

/** khoảng tin cậy Wilson của tỉ lệ thắng, in theo phần trăm */
function margin(won: number, n: number): string {
  const z = 1.96, p = won / n, d = 1 + z * z / n, mid = (p + z * z / (2 * n)) / d, half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return `${Math.round((mid - half) * 100)}..${Math.round((mid + half) * 100)}`;
}

function report(all: RunResult[]): void {
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  console.log(`mức ${level}\ncỡ  thắng  lượt thắng  ${floors.map((i) => `tầng${i + 1}`).join('  ')}  boss  wipe  kẹt  sai số 95%`);
  for (let size = lo; size <= hi; size++) {
    const g = all.filter((r) => r.size === size), won = g.filter((r) => r.win);
    const floor = (i: number) => mmss(avg(g.filter((r) => r.floors[i] !== undefined).map((r) => r.floors[i])));
    console.log(`${size}   ${String(Math.round((won.length / g.length) * 100)).padStart(3)}%   ${mmss(avg(won.map((r) => r.time))).padStart(6)}    ${floors.map(floor).join('   ')}   ${Math.round(avg(g.filter((r) => r.boss > 0).map((r) => r.boss)))}s  ${avg(g.map((r) => r.wipes)).toFixed(1)}   ${g.filter((r) => r.stuck).length}    ${margin(won.length, g.length)}`);
  }
  console.log(`\nlửa hồn mất mỗi lượt theo tầng | phần lượt có mất: ${floors.map((i) => `tầng${i + 1}`).join('  ')}`);
  for (let size = lo; size <= hi; size++) {
    const g = all.filter((r) => r.size === size), at = (r: RunResult, i: number) => r.lost.filter((l) => l.startsWith(`T${i + 1} `)).length;
    console.log(`${size}   ${floors.map((i) => `${avg(g.map((r) => at(r, i))).toFixed(2)} | ${Math.round(avg(g.map((r) => +(at(r, i) > 0))) * 100)}%`).join('   ')}`);
  }
  if (vote === 'each') console.log('\nthắng theo số phận:', FATES.map((f) => { const g = all.filter((r) => (r.fate ?? 'none') === f), won = g.filter((r) => r.win).length; return `${f} ${won}/${g.length} (${margin(won, g.length)})`; }).join(', '));
  const solo = all.filter((r) => r.size === 1);
  if (solo.length && process.argv.includes('--all')) console.log('\nđi một mình:', CLASS_IDS.map((c) => { const g = solo.filter((r) => r.stats[0].cls === c); return `${c} ${g.filter((r) => r.win).length}/${g.length}`; }).join(', '));
  if (process.argv.includes('--all')) for (let size = Math.max(lo, 2); size <= hi; size++) {
    const g = all.filter((r) => r.size === size), rate = (l: RunResult[]) => `${l.filter((r) => r.win).length}/${l.length}`, has = (r: RunResult, c: ClassId) => r.stats.some((s) => s.cls === c);
    console.log(`\nnhóm ${size} người, thắng khi có | không có:`, CLASS_IDS.map((c) => `${c} ${rate(g.filter((r) => has(r, c)))} | ${rate(g.filter((r) => !has(r, c)))}`).join(', '));
  }
  console.log('\nclass      sát thương  hồi máu  đóng góp  bị đánh  gục');
  for (const cls of CLASS_IDS) {
    const l = all.flatMap((r) => r.stats.filter((s) => s.cls === cls && r.size > 1));
    if (!l.length) continue;
    const dmg = avg(l.map((s) => s.dmg)), heal = avg(l.map((s) => s.heal));
    console.log(`${cls.padEnd(9)}  ${String(Math.round(dmg)).padStart(8)}  ${String(Math.round(heal)).padStart(7)}  ${String(Math.round(dmg + heal)).padStart(8)}  ${String(Math.round(avg(l.map((s) => s.taken)))).padStart(7)}  ${avg(l.map((s) => s.downs)).toFixed(1)}`);
  }
  const where = new Map<string, number>();
  for (const r of all) for (const d of r.deaths) where.set(d, (where.get(d) ?? 0) + 1);
  console.log('\ngục nhiều nhất ở:', [...where].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} (${v})`).join(', '));
  for (const r of all.filter((r) => r.stuck).slice(0, 8)) console.log('kẹt:', r.size, r.seed, r.stuck);
}
