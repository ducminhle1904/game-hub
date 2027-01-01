// Đo riêng trận Mộc Tinh: npx tsx tools/treant.ts --runs 40 --level 1 --size 1..4 --tactic play|trunk [--fate saved|slain] [--cls warrior] [--seed 1000] [--procs 2]
// In tỉ lệ thắng ngay lần đầu, số giây hạ, giây từng đoạn, phần lượt mỗi đoạn có tim hở, phần thời gian tim hở, máu mất. Bot cầm 7 phép, gần bằng lúc tới phòng đó.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS } from '../shared/config.ts';
import { yardOf } from '../shared/treant.ts';
import type { ClassId } from '../shared/types.ts';
import { TACTIC } from '../server/botplay/treant.ts';
import { giveRandomBoon } from '../server/draft.ts';
import { BY } from '../server/treant.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
const runs = Number(arg('runs', '40')), seed = Number(arg('seed', '1000')), level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number);
/** giây thì coi là kẹt: một người còn sống đánh trùm mang máu 4 người ở mức Khó cần hơn 420 giây */ const LIMIT = 600;

interface BossRun { size: number; cls: ClassId; won: boolean; stuck: boolean; sec: number; phases: number[]; opens: number[]; open: number; waves: number; staked: number; lost: number; downs: number }
function one(size: number, k: number): BossRun {
  TACTIC.mode = arg('tactic', 'play') as typeof TACTIC.mode;
  const first = arg('cls', '') as ClassId | '', N = CLASS_IDS.length, lead = first ? CLASS_IDS.indexOf(first) : k % N;
  const t = setupRun(Array.from({ length: size }, (_, i) => CLASS_IDS[(lead + i) % N]), seed + k, level, undefined, false, 3), g = t.g;
  g.fate = arg('fate', 'saved') as 'saved' | 'slain';
  g.enterFloor(3);
  const y = yardOf(g.floor)!, r = y.room;
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  for (const f of g.foes.values()) f.dead = true;
  g.players().forEach((p, i) => { p.m.x = y.cx - 1.5 + i; p.m.z = y.cz + y.f * 8; for (let n = 0; n < 7; n++) giveRandomBoon(g, p); p.hp = p.mhp; });
  const out: BossRun = { size, cls: t.bots[0].p.cls, won: false, stuck: false, sec: 0, phases: [0, 0, 0], opens: [0, 0, 0], open: 0, waves: 0, staked: 0, lost: 0, downs: 0 }, souls = g.souls;
  let phase = 1, from = 0, begun = 0;
  while (t.clock.now < LIMIT && !g.done.has(r.id) && g.souls === souls) {
    t.tick();
    for (const e of t.events) {
      if (e.k === 'boss' && e.what === 'intro') begun = from = t.clock.now;
      if (e.k === 'boss' && e.what === 'phase') { out.phases[phase - 1] = t.clock.now - from; from = t.clock.now; phase = e.n; }
      if (e.k === 'treant' && e.what === 'open') { out.opens[phase - 1]++; out.open += e.dur; if (e.n === BY.stake) { out.waves++; out.staked++; } }
      if (e.k === 'treant' && e.what === 'rake') out.waves++;
    }
    t.events.length = 0;
  }
  // tin trùm gục chưa kịp ra khỏi hàng chờ lúc vòng lặp dừng
  out.phases[phase - 1] = t.clock.now - from;
  out.stuck = t.clock.now >= LIMIT; out.sec = t.clock.now - begun; out.won = g.done.has(r.id);
  out.lost = t.bots.reduce((a, b) => a + b.p.stats.taken / b.p.mhp, 0) / size;
  out.downs = t.bots.reduce((a, b) => a + b.p.stats.downs, 0);
  return out;
}
const jobs: [number, number][] = [];
for (let s = lo; s <= hi; s++) for (let k = 0; k < runs; k++) jobs.push([s, k]);
if (process.argv.includes('--worker')) {
  const [i, n] = arg('worker', '0/1').split('/').map(Number);
  for (let j = i; j < jobs.length; j += n) process.stdout.write(`${JSON.stringify(one(...jobs[j]))}\n`);
} else {
  const n = Number(arg('procs', '2')), all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<BossRun[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`lỗi ${code}`)) : done(out.trim().split('\n').map((l) => JSON.parse(l)))));
  })))).flat();
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (a: number) => `${Math.round(a * 100)}%`;
  console.log(`mức ${level}, ${arg('tactic', 'play')}, ${arg('fate', 'saved')}, ${runs} lượt\ncỡ  thắng  giây (sai số)  từng đoạn  dài nhất  có hở tim  cọc trúng/con nước  hở/thời gian  mất máu  gục  kẹt`);
  for (let s = lo; s <= hi; s++) {
    const g = all.filter((r) => r.size === s), won = g.filter((r) => r.won), m = avg(won.map((r) => r.sec));
    console.log([s, pct(won.length / g.length), `${m.toFixed(1)} (${Math.sqrt(avg(won.map((r) => (r.sec - m) ** 2)) / Math.max(1, won.length)).toFixed(1)})`, [0, 1, 2].map((i) => avg(won.map((r) => r.phases[i])).toFixed(0)).join('/'),
      [0, 1, 2].map((i) => Math.max(...won.map((r) => r.phases[i])).toFixed(0)).join('/'), [0, 1, 2].map((i) => pct(avg(won.map((r) => Number(r.opens[i] > 0))))).join('/'), `${pct(g.reduce((a, r) => a + r.staked, 0) / Math.max(1, g.reduce((a, r) => a + r.waves, 0)))} của ${g.reduce((a, r) => a + r.waves, 0)}`, pct(avg(won.map((r) => r.open / r.sec))), pct(avg(g.map((r) => r.lost))), avg(g.map((r) => r.downs)).toFixed(2), g.filter((r) => r.stuck).length].join('   '));
    if (s === 1) for (const c of CLASS_IDS) { const q = g.filter((r) => r.cls === c); if (q.length) console.log(`   ${c}: ${pct(q.filter((r) => r.won).length / q.length)} trong ${q.length} lượt`); }
  }
}
