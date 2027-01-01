// Đo luật quả cầu: npx tsx tools/ball.ts --runs 120 --level 1 --size 1..4 --seed 1000 --tactic both|play|none --room 'Sân Cầu' --jobs 2
// Một phòng, từng cặp cùng hạt giữa nhóm biết đánh cầu và nhóm lờ nó đi: số giây, máu mất mỗi người, phần quái chết hay choáng nhờ cầu.
// --floor: đi trọn tầng, in số giây từng phòng và lượt kẹt. --all: xoay đủ mười tướng. --putt: tìm sân cho câu đố Đưa Cầu.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rng } from '@hub/core/math.ts';
import { pitchOf, shotsOf } from '../shared/ball.ts';
import { CLASS_IDS, CLASSES, DT } from '../shared/config.ts';
import { PUTT } from '../shared/floors/ch4-fair.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { ClassId } from '../shared/types.ts';
import type { Balls } from '../server/ball.ts';
import { TACTIC } from '../server/botplay/ball.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; }, has = (name: string) => process.argv.includes(`--${name}`);
const runs = Number(arg('runs', '120')), level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number), first = Number(arg('seed', '1000'));
const LIMIT = 300, tactics = (arg('tactic', 'both') === 'both' ? ['play', 'none'] : [arg('tactic', 'both')]) as (typeof TACTIC.mode)[];
/** mười tướng đều được đo ở mọi cỡ */
const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i * (1 + Math.floor(k / CLASS_IDS.length) % 4)) % CLASS_IDS.length]);

interface RoomRun { size: number; k: number; tactic: string; won: boolean; sec: number; lost: number; downs: number; foes: number; byBall: number; hits: number; fair: number; fox: number; hurt: number; kicks: number; robbed: number; late: boolean; /** phần thời gian trận có quái choáng nhờ hố hội; đợt choáng liền dài nhất, giây */ stun: number; chain: number; hit: [ClassId, boolean][] }
function one(size: number, k: number, tactic: typeof TACTIC.mode): RoomRun {
  TACTIC.mode = tactic;
  const t = setupRun(team(size, k), first + k, level, 'c4:1:none', false, 4), g = t.g, r = g.floor.rooms.find((q) => q.name === arg('room', 'Sân Cầu'))!;
  const rule = g.parts.list.find((x) => x.constructor.name === 'Balls') as Balls, c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, near = Math.sign(g.floor.spawn[0].z - c.z), souls = g.souls;
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  g.players().forEach((p, i) => { p.m.x = c.x - 1.5 + i; p.m.z = c.z + near * 6; });
  let stun = 0, chain = 0, run = 0;
  const seen = new Set<object>(), hit = new Map(g.players().map((p) => [p.id, false]));
  while (t.clock.now < LIMIT && !g.done.has(r.id) && g.souls === souls) {
    t.tick();
    for (const e of t.events) if (e.k === 'ball' && e.id > 0) hit.set(e.id, true);
    t.events.length = 0;
    let drum = false;
    for (const f of g.foes.values()) if (f.room === r.id) { seen.add(f); drum ||= !f.dead && !!f.ai.drum; }
    if (drum) { stun += DT; run += DT; chain = Math.max(chain, run); } else run = 0;
  }
  const b = rule.tally;
  return { size, k, tactic, won: g.done.has(r.id), sec: t.clock.now, lost: t.bots.reduce((a, q) => a + q.p.stats.taken / q.p.mhp, 0) / size, downs: t.bots.reduce((a, q) => a + q.p.stats.downs, 0), foes: seen.size, byBall: [...rule.byBall].filter((f) => f.room === r.id).length, hits: b.hits, fair: b.fair, fox: b.fox, hurt: b.hurt, kicks: b.kicks, robbed: b.robbed, late: t.clock.now >= LIMIT, stun: stun / t.clock.now, chain, hit: g.players().map((p) => [p.cls, hit.get(p.id)!]) };
}
interface FloorRun { size: number; won: boolean; sec: number; wipes: number; stuck: string; rooms: Record<string, number> }
const IDLE = 90;
function whole(size: number, k: number): FloorRun {
  const t = setupRun(team(size, k), first + k, level, `c4:1:${['saved', 'slain', 'none'][k % 3]}`, false, 4), g = t.g, out: FloorRun = { size, won: false, sec: 0, wipes: 0, stuck: '', rooms: {} };
  let mark = '', at = 0, done = 0, last = 0;
  while (g.running && g.n === 1 && g.phase === 'floor' && t.clock.now < 20 * 60) {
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
  out.won = g.phase === 'draft' || g.n > 1; out.sec = t.clock.now;
  return out;
}
/** Sân của câu đố: hố nào cũng phải dội tường mới tới, đường vào đủ rộng, chỗ dội cách xa nhau. */
function search(): void {
  const rand = rng(first), span = (a: number, b: number) => Math.round((a + (b - a) * rand()) * 4) / 4;
  let best = 0;
  for (let i = 0; i < runs; i++) {
    PUTT.tee = [span(-3, 3), span(4.5, 6)];
    PUTT.goals = [[span(-9, -6), span(-7, -3)], [span(6, 9), span(-4, 3)], [span(-3, 4), span(-7, -3.5)]];
    PUTT.posts = Array.from({ length: 4 }, () => [span(-8, 8), span(-6, 4), rand() < 0.4 ? 1.5 : 0.5, 0.5, rand() < 0.5 ? 0 : 90] as [number, number, number, number, number]);
    const all: [number, number][] = [PUTT.tee, ...PUTT.goals, ...PUTT.posts.map((p) => [p[0], p[1]] as [number, number])];
    if (all.some((a, x) => all.some((b, y) => x < y && Math.hypot(a[0] - b[0], a[1] - b[1]) < 3.4))) continue;
    // chừa lối cho người: cọc cách vách và cách cửa
    if (PUTT.posts.some((p) => Math.abs(p[0]) > 11.5 - 3.6 || Math.abs(p[1]) > 9.5 - 3.2)) continue;
    const f = buildFloor(1, 1, 1, 4), r = f.rooms.find((q) => q.name === 'Đưa Cầu')!, shots = shotsOf(f, r.id, r.puzzle as never);
    void pitchOf;
    if (shots.some((s) => s.points.length !== 3)) continue;
    const gap = Math.min(...shots.flatMap((s, x) => shots.slice(x + 1).map((q) => Math.hypot(s.points[1].x - q.points[1].x, s.points[1].z - q.points[1].z))));
    const score = Math.min(...shots.map((s) => s.half)) * Math.min(1, gap / 5);
    if (score > best) { best = score; console.log(`${((score * 180) / Math.PI).toFixed(2)} độ, chỗ dội cách ${gap.toFixed(1)} m`, JSON.stringify(PUTT), shots.map((s) => `${((s.half * 180) / Math.PI).toFixed(2)}`).join(' ')); }
  }
}

if (has('putt')) { search(); process.exit(0); }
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
    console.log(`mức ${level}, ${arg('room', 'Sân Cầu')}, ${runs} lượt, hạt ${first}\ncỡ  cách    qua   giây   máu mất  gục   nhờ cầu  đánh  hội   cáo   đỏ trúng  Đô Vật đánh  bị cướp  choáng  liền nhất  kẹt`);
    for (let s = lo; s <= hi; s++) {
      const of = (t: string) => all.filter((r) => r.size === s && r.tactic === t), row: Record<string, [number, number]> = {};
      for (const t of tactics) {
        const g = of(t), sum = (k: keyof RoomRun) => g.reduce((a, r) => a + Number(r[k]), 0), m = (k: keyof RoomRun) => (sum(k) / g.length).toFixed(1);
        // lượt cả nhóm gục thì không có giờ dọn phòng: so giờ trên các cặp mà cả hai bên đều qua
        const ok = g.filter((r) => tactics.every((o) => of(o).some((q) => q.k === r.k && q.won)));
        row[t] = [avg(ok.map((r) => r.sec)), sum('lost') / g.length];
        console.log(`${s}   ${t.padEnd(5)}  ${pct(g.filter((r) => r.won).length / g.length).padStart(4)}  ${row[t][0].toFixed(1).padStart(5)}  ${pct(row[t][1]).padStart(6)}  ${(sum('downs') / g.length).toFixed(2)}  ${pct(sum('byBall') / sum('foes')).padStart(6)}   ${m('hits')}   ${m('fair')}   ${m('fox')}   ${m('hurt')}   ${m('kicks')}   ${m('robbed')}   ${pct(sum('stun') / g.length)}   ${Math.max(...g.map((r) => r.chain)).toFixed(1)}s   ${g.filter((r) => r.late).length}`);
      }
      if (!row.play || !row.none) continue;
      // khoảng tin cậy 95% của hiệu từng cặp cùng hạt, chia cho số của nhóm lờ cầu; giờ chỉ tính cặp mà cả hai bên đều qua
      const gain = (k: 'sec' | 'lost') => {
        const no = new Map(of('none').map((b) => [b.k, b])), two = of('play').map((a) => [a, no.get(a.k)!] as const).filter(([a, b]) => k === 'lost' || (a.won && b.won)), d = two.map(([a, b]) => b[k] - a[k]), m = avg(d), base = avg(two.map(([, b]) => b[k])), e = 1.96 * Math.sqrt(avg(d.map((v) => (v - m) ** 2)) / (d.length - 1));
        return `${pct(m / base)} [${pct((m - e) / base)} tới ${pct((m + e) / base)}]`;
      };
      console.log(`    nhanh hơn ${gain('sec')}, mất máu ít hơn ${gain('lost')}`);
    }
    const play = all.filter((r) => r.tactic === 'play');
    if (play.length) console.log('tướng đã đánh trúng cầu:', CLASS_IDS.map((c) => { const l = play.flatMap((r) => r.hit.filter(([q]) => q === c)); return `${CLASSES[c].name.split(' ')[0]} ${l.filter(([, h]) => h).length}/${l.length}`; }).join(', '));
  }
}
