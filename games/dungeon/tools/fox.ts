// Đo riêng trận Hồ Tinh: npx tsx tools/fox.ts --runs 40 --level 1 --size 1..4 --tactic play|body --fate saved|slain|none|all [--cls warrior] [--seed 1000] [--jobs 2] [--set '{"hp":[1,1,1,1]}']
// Mỗi dòng là một cỡ nhóm và một số phận: tỉ lệ thắng ngay lần đầu, số giây hạ, giây từng đoạn, phần lượt mỗi đoạn có hở, máu mất, phần sát thương của cọp, mét nó trượt khỏi đường. Cùng hạt thì cùng đội hình, nên so được từng cặp.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS, FOX } from '../shared/config.ts';
import { hallOf, spot } from '../shared/fox.ts';
import type { ClassId } from '../shared/types.ts';
import { TACTIC } from '../server/botplay/fox.ts';
import { giveRandomBoon } from '../server/draft.ts';
import type { Fox } from '../server/fox.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
const runs = Number(arg('runs', '40')), seed = Number(arg('seed', '1000')), level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number);
const fates = arg('fate', 'all') === 'all' ? ['saved', 'slain', 'none'] : [arg('fate', 'all')];
/** thử số mà không sửa config */
const dig = (o: Record<string, unknown>, v: Record<string, unknown>): void => { for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object' && !Array.isArray(x)) dig(o[k] as Record<string, unknown>, x as Record<string, unknown>); else o[k] = x; };
dig(FOX as unknown as Record<string, unknown>, JSON.parse(arg('set', '{}')));
/** giây thì coi là kẹt */ const LIMIT = 600;

interface BossRun { size: number; fate: string; k: number; cls: ClassId; won: boolean; stuck: boolean; sec: number; phases: number[]; opens: number[]; open: number; lost: number; downs: number; cat: number; jump: number }
function one(size: number, fate: string, k: number): BossRun {
  TACTIC.mode = arg('tactic', 'play') as typeof TACTIC.mode;
  const first = arg('cls', '') as ClassId | '', N = CLASS_IDS.length, lead = first ? CLASS_IDS.indexOf(first) : k % N;
  const t = setupRun(Array.from({ length: size }, (_, i) => CLASS_IDS[(lead + i) % N]), seed + k, level, `c4:3:${fate}`, false, 4), g = t.g, h = hallOf(g.floor)!, r = h.room;
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  for (const f of g.foes.values()) f.dead = true;
  g.players().forEach((p, i) => { const a = spot(h, i - 1.5, 11); p.m.x = a.x; p.m.z = a.z; for (let n = 0; n < 5; n++) giveRandomBoon(g, p); p.hp = p.mhp; });
  const out: BossRun = { size, fate, k, cls: t.bots[0].p.cls, won: false, stuck: false, sec: 0, phases: [0, 0, 0], opens: [0, 0, 0], open: 0, lost: 0, downs: 0, cat: 0, jump: 0 }, souls = g.souls;
  const boss = g.parts.list.find((x) => x.constructor.name === 'Fox') as Fox, was = { x: 0, z: 0, id: 0 };
  let phase = 1, from = 0, begun = 0, dead = false, top = 0;
  const hurt = g.hurtFoe.bind(g);
  // cọp đồng minh đánh không mang tên ai
  g.hurtFoe = (f, o) => { const n = hurt(f, o); if (f === boss.king && !o.by && boss.debt.cat) out.cat += n; return n; };
  while (t.clock.now < LIMIT && !dead && g.souls === souls) {
    t.tick();
    for (const e of t.events) {
      if (e.k === 'boss' && e.what === 'intro') begun = from = t.clock.now;
      if (e.k === 'boss' && e.what === 'phase') { out.phases[phase - 1] = t.clock.now - from; from = t.clock.now; phase = e.n; }
      if (e.k === 'boss' && e.what === 'dead') dead = true;
      if (e.k === 'fox' && e.what === 'open') { out.opens[phase - 1]++; out.open += e.dur; }
    }
    t.events.length = 0;
    const b = boss.king;
    if (b) { top = b.mhp; if (was.id === b.id) out.jump = Math.max(out.jump, Math.hypot(b.x - was.x, b.z - was.z)); was.x = b.x; was.z = b.z; was.id = b.id; }
  }
  out.phases[phase - 1] = t.clock.now - from;
  out.stuck = t.clock.now >= LIMIT; out.sec = t.clock.now - begun; out.won = dead; out.cat /= top || 1;
  out.lost = t.bots.reduce((a, b) => a + b.p.stats.taken / b.p.mhp, 0) / size;
  out.downs = t.bots.reduce((a, b) => a + b.p.stats.downs, 0);
  return out;
}
const jobs: [number, string, number][] = [];
for (let s = lo; s <= hi; s++) for (const f of fates) for (let k = 0; k < runs; k++) jobs.push([s, f, k]);
if (process.argv.includes('--worker')) {
  const [i, n] = arg('worker', '0/1').split('/').map(Number);
  for (let j = i; j < jobs.length; j += n) process.stdout.write(`${JSON.stringify(one(...jobs[j]))}\n`);
} else {
  const n = Number(arg('jobs', '2')), all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<BossRun[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`lỗi ${code}`)) : done(out.trim().split('\n').map((l) => JSON.parse(l)))));
  })))).flat();
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (a: number) => `${Math.round(a * 100)}%`;
  console.log(`mức ${level}, ${arg('tactic', 'play')}, ${runs} lượt mỗi ô\ncỡ số phận  thắng  giây (sai số)  dài nhất  từng đoạn  đoạn>50s  có hở  hở/thời gian  mất máu  gục  cọp  nhảy  kẹt`);
  for (let s = lo; s <= hi; s++) for (const f of fates) {
    const g = all.filter((r) => r.size === s && r.fate === f), won = g.filter((r) => r.won), m = avg(won.map((r) => r.sec));
    console.log([s, f.padEnd(5), pct(won.length / g.length), `${m.toFixed(1)} (${Math.sqrt(avg(won.map((r) => (r.sec - m) ** 2)) / Math.max(1, won.length)).toFixed(1)})`, Math.max(0, ...won.map((r) => r.sec)).toFixed(0), [0, 1, 2].map((i) => avg(won.map((r) => r.phases[i])).toFixed(0)).join('/'),
      pct(avg(won.map((r) => Number(r.phases.some((x) => x > 50))))), [0, 1, 2].map((i) => pct(avg(won.map((r) => Number(r.opens[i] > 0))))).join('/'), pct(avg(won.map((r) => r.open / r.sec))), pct(avg(g.map((r) => r.lost))), avg(g.map((r) => r.downs)).toFixed(2), pct(avg(won.map((r) => r.cat))), Math.max(...g.map((r) => r.jump)).toFixed(2), g.filter((r) => r.stuck).length].join('   '));
  }
  if (lo === 1) for (const c of CLASS_IDS) { const q = all.filter((r) => r.size === 1 && r.cls === c); if (q.length) console.log(`   ${c}: ${pct(q.filter((r) => r.won).length / q.length)} trong ${q.length} lượt`); }
}
