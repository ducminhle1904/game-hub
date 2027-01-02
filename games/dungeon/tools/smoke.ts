// Đo luật khói hoá gà: npx tsx tools/smoke.ts --runs 120 --level 1 --size 1..4 --seed 1000 --tactic both|play|none --room 'Tiệc Cưới Cáo' --jobs 2
// Một phòng, từng cặp cùng hạt giữa nhóm biết dùng lư hương và nhóm lờ nó đi: số giây, máu mất mỗi người, phần thời gian quái và người là gà.
// --floor: đi trọn tầng, in số giây từng phòng và lượt kẹt.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS, CLASSES, DT } from '../shared/config.ts';
import { isHen } from '../shared/smoke.ts';
import type { ClassId } from '../shared/types.ts';
import type { Singer } from '../server/singer.ts';
import type { Smoke } from '../server/smoke.ts';
import { TACTIC } from '../server/botplay/smoke.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; }, has = (name: string) => process.argv.includes(`--${name}`);
const runs = Number(arg('runs', '120')), level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number), first = Number(arg('seed', '1000'));
const LIMIT = 300, tactics = (arg('tactic', 'both') === 'both' ? ['play', 'none'] : [arg('tactic', 'both')]) as (typeof TACTIC.mode)[];
/** mười tướng đều được đo ở mọi cỡ */
const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i * (1 + Math.floor(k / CLASS_IDS.length) % 4)) % CLASS_IDS.length]);

interface RoomRun { size: number; k: number; tactic: string; won: boolean; sec: number; lost: number; downs: number; lit: number; /** lượt quái hoá gà, phần thời gian sống là gà */ foes: number; foeHen: number; /** phần thời gian người là gà, lần hoá gà mỗi người mỗi phút */ henShare: number; hens: number; /** hai lần hoá gà gần nhau nhất của một người, giây */ gap: number; /** cả nhóm cùng là gà lâu nhất, giây; máu mất trong lúc đó */ all: number; allHurt: number; sung: number; cut: number; late: boolean; lits: [ClassId, boolean][] }
function one(size: number, k: number, tactic: typeof TACTIC.mode): RoomRun {
  TACTIC.mode = tactic;
  const t = setupRun(team(size, k), first + k, level, 'c4:3:none', false, 4), g = t.g, r = g.floor.rooms.find((q) => q.name === arg('room', 'Tiệc Cưới Cáo'))!;
  const rule = g.parts.list.find((x) => x.constructor.name === 'Smoke') as Smoke, song = g.parts.list.find((x) => x.constructor.name === 'Singer') as Singer, c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, near = Math.sign(g.floor.spawn[0].z - c.z), souls = g.souls;
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  g.players().forEach((p, i) => { p.m.x = c.x - 1.5 + i; p.m.z = near > 0 ? r.z1 - 2.5 : r.z0 + 2.5; });
  let life = 0, hen = 0, mine = 0, gap = Infinity, all = 0, run = 0, allHurt = 0;
  const lastHen = new Map<number, number>();
  while (t.clock.now < LIMIT && !g.done.has(r.id) && g.souls === souls) {
    const before = t.bots.reduce((a, q) => a + q.p.stats.taken, 0);
    t.tick();
    for (const e of t.events) if (e.k === 'hen' && e.id > 0 && e.until) { const was = lastHen.get(e.id); if (was !== undefined) gap = Math.min(gap, t.clock.now - was); lastHen.set(e.id, t.clock.now); }
    t.events.length = 0;
    for (const f of g.foes.values()) if (f.room === r.id && !f.dead && f.spawn <= g.now) { life += DT; if ((f.hen ?? 0) > g.now) hen += DT; }
    const up = g.alive();
    for (const p of up) if (isHen(p.m)) mine += DT;
    if (up.length && up.every((p) => isHen(p.m))) { run += DT; all = Math.max(all, run); allHurt += t.bots.reduce((a, q) => a + q.p.stats.taken, 0) - before; } else run = 0;
  }
  const b = rule.tally;
  return { size, k, tactic, won: g.done.has(r.id), sec: t.clock.now, lost: t.bots.reduce((a, q) => a + q.p.stats.taken / q.p.mhp, 0) / size, downs: t.bots.reduce((a, q) => a + q.p.stats.downs, 0), lit: b.lit, foes: b.foes, foeHen: hen / Math.max(DT, life), henShare: mine / (t.clock.now * size), hens: b.heroes, gap: Number.isFinite(gap) ? gap : 99, all, allHurt, sung: song.tally.sung, cut: song.tally.cut, late: t.clock.now >= LIMIT, lits: g.players().map((p) => [p.cls, rule.by.has(p.id)]) };
}
interface FloorRun { size: number; won: boolean; sec: number; wipes: number; stuck: string; rooms: Record<string, number> }
const IDLE = 90;
function whole(size: number, k: number): FloorRun {
  const t = setupRun(team(size, k), first + k, level, `c4:3:${['saved', 'slain', 'none'][k % 3]}`, false, 4), g = t.g, out: FloorRun = { size, won: false, sec: 0, wipes: 0, stuck: '', rooms: {} };
  let mark = '', at = 0, done = 0, last = 0;
  while (g.running && g.n === 3 && g.phase === 'floor' && t.clock.now < 20 * 60) {
    t.tick();
    for (const e of t.events) if (e.k === 'wipe') out.wipes++;
    t.events.length = 0;
    if (g.done.size > done) { done = g.done.size; out.rooms[g.room([...g.done].at(-1)!).name] = t.clock.now - last; last = t.clock.now; }
    let hp = 0;
    for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const now = `${g.done.size}/${g.active?.id}/${g.active?.puzzle ? 0 : hp}/${g.souls}`;
    if (now !== mark) { mark = now; at = t.clock.now; }
    else if (t.clock.now - at > IDLE) { out.stuck = `${g.active?.name ?? 'đường đi'} hạt ${first + k}: người ${t.bots.map((b) => `${b.p.cls}:${b.p.life} ${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}, quái ${[...g.foes.values()].map((f) => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}`; break; }
  }
  out.won = g.won; out.sec = t.clock.now;
  return out;
}
const jobs: [number, number, typeof TACTIC.mode][] = [];
for (let s = lo; s <= hi; s++) for (let k = 0; k < runs; k++) for (const t of has('floor') ? (['play'] as const) : tactics) jobs.push([s, k, t]);
if (has('worker')) {
  const [i, n] = arg('worker', '0/1').split('/').map(Number);
  for (let j = i; j < jobs.length; j += n) process.stdout.write(`${JSON.stringify(has('floor') ? whole(jobs[j][0], jobs[j][1]) : one(...jobs[j]))}\n`);
} else {
  const n = Number(arg('jobs', '2')), all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<(RoomRun & FloorRun)[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`lỗi ${code}`)) : done(out.trim().split('\n').map((l) => JSON.parse(l)))));
  })))).flat();
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (v: number) => `${(v * 100).toFixed(0)}%`;
  if (has('floor')) {
    const names = [...new Set(all.flatMap((r) => Object.keys(r.rooms)))];
    console.log(`mức ${level}, trọn tầng, ${runs} lượt, hạt ${first}\ncỡ  qua  giây  wipe  ${names.join('  ')}  kẹt`);
    for (let s = lo; s <= hi; s++) { const g = all.filter((r) => r.size === s); console.log(`${s}   ${pct(g.filter((r) => r.won).length / g.length)}   ${avg(g.map((r) => r.sec)).toFixed(0)}   ${avg(g.map((r) => r.wipes)).toFixed(2)}   ${names.map((m) => avg(g.filter((r) => r.rooms[m]).map((r) => r.rooms[m])).toFixed(0)).join('   ')}   ${g.filter((r) => r.stuck).length}`); }
    for (const r of all.filter((q) => q.stuck)) console.log('kẹt:', r.size, r.stuck);
  } else {
    console.log(`mức ${level}, ${arg('room', 'Tiệc Cưới Cáo')}, ${runs} lượt, hạt ${first}\ncỡ  cách    qua   giây   máu mất  gục   đánh lư  quái hoá  quái là gà  người là gà  gần nhất  cả nhóm gà  mất máu lúc đó  hát  bị ngắt  kẹt`);
    for (let s = lo; s <= hi; s++) {
      const of = (t: string) => all.filter((r) => r.size === s && r.tactic === t), row: Record<string, true> = {};
      for (const t of tactics) {
        const g = of(t), sum = (k: keyof RoomRun) => g.reduce((a, r) => a + Number(r[k]), 0), m = (k: keyof RoomRun, d = 1) => (sum(k) / g.length).toFixed(d);
        // lượt cả nhóm gục thì không có giờ dọn phòng: so giờ trên các cặp mà cả hai bên đều qua
        const ok = g.filter((r) => tactics.every((o) => of(o).some((q) => q.k === r.k && q.won)));
        row[t] = true;
        console.log(`${s}   ${t.padEnd(5)}  ${pct(g.filter((r) => r.won).length / g.length).padStart(4)}  ${avg(ok.map((r) => r.sec)).toFixed(1).padStart(5)}  ${pct(sum('lost') / g.length).padStart(6)}  ${m('downs', 2)}   ${m('lit')}   ${m('foes')}   ${(sum('foeHen') / g.length * 100).toFixed(1)}%   ${(sum('henShare') / g.length * 100).toFixed(1)}%   ${Math.min(...g.map((r) => r.gap)).toFixed(2)}s   ${Math.max(...g.map((r) => r.all)).toFixed(2)}s   ${m('allHurt', 2)}   ${m('sung')}   ${m('cut')}   ${g.filter((r) => r.late).length}`);
      }
      if (!row.play || !row.none) continue;
      // khoảng tin cậy 95% của hiệu từng cặp cùng hạt, chia cho số của nhóm lờ lư hương; giờ chỉ tính cặp mà cả hai bên đều qua
      const gain = (k: 'sec' | 'lost') => {
        const no = new Map(of('none').map((b) => [b.k, b])), two = of('play').map((a) => [a, no.get(a.k)!] as const).filter(([a, b]) => k === 'lost' || (a.won && b.won)), d = two.map(([a, b]) => b[k] - a[k]), m = avg(d), base = avg(two.map(([, b]) => b[k])), e = 1.96 * Math.sqrt(avg(d.map((v) => (v - m) ** 2)) / (d.length - 1));
        return `${pct(m / base)} [${pct((m - e) / base)} tới ${pct((m + e) / base)}]`;
      };
      console.log(`    nhanh hơn ${gain('sec')}, mất máu ít hơn ${gain('lost')}`);
    }
    const play = all.filter((r) => r.tactic === 'play');
    if (play.length) console.log('tướng đã đánh lư:', CLASS_IDS.map((c) => { const l = play.flatMap((r) => r.lits.filter(([q]) => q === c)); return `${CLASSES[c].name.split(' ')[0]} ${l.filter(([, h]) => h).length}/${l.length}`; }).join(', '));
  }
}
