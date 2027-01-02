// Đo luật kiệu: npx tsx tools/kieu.ts --runs 400 --level 1 --size 1..4 --seed 1000 --tactic both|share|near --room 'Dốc Thông' --fate none --jobs 2
// Một phòng, từng cặp cùng hạt giữa nhóm biết chia việc và nhóm chỉ đánh con gần nhất: số giây tới nơi, máu mất mỗi người, phần thời gian kiệu bị bám, quãng lùi, lúc rảnh tay lâu nhất.
// --floor: đi trọn tầng với số phận --fate (hay all), in tỉ lệ qua, số giây từng phòng và lượt kẹt.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS, DT, ENEMIES, KIEU } from '../shared/config.ts';
import type { ClassId, EnemyKind } from '../shared/types.ts';
import type { Kieu } from '../server/kieu.ts';
import { TACTIC } from '../server/botplay/kieu.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; }, has = (name: string) => process.argv.includes(`--${name}`);
const level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number), first = Number(arg('seed', '1000')), fate = arg('fate', 'none');
/** không ghi --runs thì cỡ 1, 2 chạy 400 lượt, cỡ 3, 4 chạy 240 */
const runsOf = (size: number) => Number(arg('runs', size < 3 ? '400' : '240'));
const LIMIT = 300, tactics = (arg('tactic', 'both') === 'both' ? ['share', 'near'] : [arg('tactic', 'both')]) as (typeof TACTIC.mode)[];
/** mười tướng đều được đo ở mọi cỡ */
const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i * (1 + Math.floor(k / CLASS_IDS.length) % 4)) % CLASS_IDS.length]);

interface RoomRun { size: number; k: number; tactic: string; won: boolean; late: boolean; sec: number; lost: number; /** máu mất sau khi trừ phần quầng kiệu hồi lại */ net: number; downs: number; heal: number; held: number; alone: number; back: number; ropes: number; /** lâu nhất mà không còn quái, kiệu không đi, người cũng đứng yên; như vậy nhưng kể cả lúc đang chạy về kiệu; lâu nhất không có quái */ idle: number; walk: number; quiet: number; /** ai đang ở đâu khi hết giờ */ where: string }
function one(size: number, k: number, tactic: typeof TACTIC.mode): RoomRun {
  TACTIC.mode = tactic;
  const t = setupRun(team(size, k), first + k, level, `c4:2:${fate}`, false, 4), g = t.g, r = g.floor.rooms.find((q) => q.name === arg('room', 'Dốc Thông'))!;
  if (has('waves')) r.waves = JSON.parse(arg('waves', ''));
  if (has('early')) r.early = JSON.parse(arg('early', ''));
  const rule = g.parts.list.find((x) => x.constructor.name === 'Kieu') as Kieu, souls = g.souls;
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  rule.enter(g.floor.kieu!.legs.findIndex((l) => l.room === r.id));
  const c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, in1 = Math.sign(c.z - rule.o.z);
  g.players().forEach((p, i) => { p.m.x = rule.o.x - 1.5 + i; p.m.z = rule.o.z + in1 * 2; });
  let idle = 0, walk = 0, quiet = 0, still = 0, stop = 0, calm = 0, started = 0;
  while (t.clock.now < LIMIT && !g.done.has(r.id) && g.souls === souls) {
    t.tick(); t.events.length = 0;
    if (g.active !== r) continue;
    started ||= t.clock.now;
    if (g.foes.size) { still = stop = calm = 0; continue; }
    calm += DT; quiet = Math.max(quiet, calm);
    if (rule.v > 0) { still = stop = 0; continue; }
    stop += DT; walk = Math.max(walk, stop);
    if (g.alive().some((p) => Math.hypot(p.m.vx, p.m.vz) > 1)) still = 0; else { still += DT; idle = Math.max(idle, still); }
  }
  const b = rule.tally, sum = (f: (q: (typeof t.bots)[number]) => number) => t.bots.reduce((a, q) => a + f(q), 0);
  return { size, k, tactic, won: g.done.has(r.id), late: t.clock.now >= LIMIT, sec: t.clock.now - started, lost: sum((q) => q.p.stats.taken / q.p.mhp) / size, net: (sum((q) => q.p.stats.taken / q.p.mhp) - b.healed) / size, downs: sum((q) => q.p.stats.downs), heal: sum((q) => q.p.stats.heal) / size, held: b.held / b.time, alone: b.alone / b.time, back: b.back / rule.len, ropes: b.ropes, idle, walk, quiet, where: t.clock.now < LIMIT ? '' : `kiệu ${rule.dist.toFixed(1)}/${rule.len.toFixed(1)} ${rule.o.x.toFixed(1)},${rule.o.z.toFixed(1)} người ${t.bots.map((q) => `${q.p.cls}:${q.p.life} ${q.p.m.x.toFixed(1)},${q.p.m.z.toFixed(1)}`).join(' ')} quái ${[...g.foes.values()].map((f) => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}` };
}

interface FloorRun { size: number; k: number; fate: string; won: boolean; sec: number; lost: number; wipes: number; stuck: string; foes: number; most: number; roars: number; crushed: number; hurt: number; rooms: Record<string, number> }
const IDLE = 90, FATES = ['saved', 'slain', 'none'];
function whole(size: number, k: number, fate: string): FloorRun {
  const t = setupRun(team(size, k), first + k, level, `c4:2:${fate}`, false, 4), g = t.g, rule = g.parts.list.find((x) => x.constructor.name === 'Kieu') as Kieu, out: FloorRun = { size, k, fate, won: false, sec: 0, lost: 0, wipes: 0, stuck: '', foes: 0, most: 0, roars: 0, crushed: 0, hurt: 0, rooms: {} };
  let mark = '', at = 0, done = 0, last = 0, wave = 0;
  while (g.running && g.n === 2 && g.phase === 'floor' && t.clock.now < 20 * 60) {
    t.tick();
    for (const e of t.events) { if (e.k === 'wipe') out.wipes++; if (e.k === 'room' && e.what === 'wave') wave = 0; if (e.k === 'spawn') { out.foes++; out.most = Math.max(out.most, ++wave); } }
    t.events.length = 0;
    if (g.done.size > done) { done = g.done.size; out.rooms[g.room([...g.done].at(-1)!).name] = t.clock.now - last; last = t.clock.now; }
    let hp = 0;
    for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const now = `${g.done.size}/${g.active?.id}/${hp}/${g.souls}/${rule.leg}/${Math.floor(rule.dist)}/${Math.floor(rule.open * 20)}`;
    if (now !== mark) { mark = now; at = t.clock.now; }
    else if (t.clock.now - at > IDLE) { out.stuck = `${g.active?.name ?? 'đường đi'} hạt ${first + k}: kiệu chặng ${rule.leg} mét ${rule.dist.toFixed(1)}/${rule.len.toFixed(1)} tuyến ${rule.route} ${rule.o.x.toFixed(1)},${rule.o.z.toFixed(1)}, người ${t.bots.map((b) => `${b.p.cls}:${b.p.life} ${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}, quái ${[...g.foes.values()].map((f) => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}`; break; }
  }
  Object.assign(out, { won: g.phase === 'draft' || g.n > 2, sec: t.clock.now, lost: t.bots.reduce((a, q) => a + q.p.stats.taken / q.p.mhp, 0) / size, roars: rule.tally.roars, crushed: rule.tally.crushed, hurt: rule.tally.hurt });
  return out;
}

// thử số mới mà không sửa code: --waves '<json>' --set '{"rope.pull":0.3,"foe":4}' --hp '{"snatcher":150}'
const dig = (o: object, path: string, v: unknown) => { const k = path.split('.'), last = k.pop()!; (k.reduce((a, q) => (a as Record<string, object>)[q], o) as Record<string, unknown>)[last] = v; };
for (const [k, v] of Object.entries(JSON.parse(arg('set', '{}')) as Record<string, unknown>)) dig(KIEU, k, v);
for (const [k, v] of Object.entries(JSON.parse(arg('hp', '{}')) as Record<string, number>)) ENEMIES[k as EnemyKind].hp = v;

const floor = has('floor'), jobs: [number, number, string][] = [];
for (let s = lo; s <= hi; s++) for (let k = 0; k < runsOf(s); k++) for (const t of floor ? (fate === 'all' ? FATES : [fate]) : tactics) jobs.push([s, k, t]);
if (has('worker')) {
  const [i, n] = arg('worker', '0/1').split('/').map(Number);
  for (let j = i; j < jobs.length; j += n) process.stdout.write(`${JSON.stringify(floor ? whole(...jobs[j]) : one(...(jobs[j] as [number, number, typeof TACTIC.mode])))}\n`);
} else {
  const n = Number(arg('jobs', '2')), got = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<unknown[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`lỗi ${code}`)) : done(out.trim().split('\n').map((l) => JSON.parse(l)))));
  })))).flat();
  const all = got as RoomRun[], avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (v: number) => `${(v * 100).toFixed(0)}%`;
  if (floor) {
    console.log('mức cỡ số phận  lượt  qua   giây  máu mất  gục cả nhóm  quái  đợt đông nhất  gầm  đá đè quái/người  kẹt   giây từng phòng');
    for (let s = lo; s <= hi; s++) for (const f of fate === 'all' ? FATES : [fate]) {
      const g = (got as FloorRun[]).filter((r) => r.size === s && r.fate === f), m = (k: keyof FloorRun) => avg(g.map((r) => Number(r[k]))), names = [...new Set(g.flatMap((r) => Object.keys(r.rooms)))];
      console.log(`${level}   ${s}   ${f.padEnd(6)}  ${g.length}   ${pct(m('won'))}  ${m('sec').toFixed(0)}  ${pct(m('lost'))}  ${m('wipes').toFixed(2)}  ${m('foes').toFixed(1)}  ${Math.max(...g.map((r) => r.most))}  ${m('roars').toFixed(1)}  ${m('crushed').toFixed(1)}/${m('hurt').toFixed(1)}  ${g.filter((r) => r.stuck).length}   ${names.map((n) => `${n} ${avg(g.filter((r) => r.rooms[n]).map((r) => r.rooms[n])).toFixed(0)}`).join(', ')}`);
      for (const r of g.filter((q) => q.stuck)) console.log(`    kẹt: ${r.stuck}`);
    }
    process.exit(0);
  }
  console.log(`mức ${level}, ${arg('room', 'Dốc Thông')}, số phận ${fate}, hạt ${first}\ncỡ  cách   lượt  qua   giây   máu mất  ròng  gục   bị bám  bỏ mặc  lùi   dây   đứng chờ   kiệu đứng không   vắng quái (giây lâu nhất: tb, tệ nhất)  kẹt`);
  for (let s = lo; s <= hi; s++) {
    const of = (t: string) => all.filter((r) => r.size === s && r.tactic === t);
    for (const t of tactics) {
      const g = of(t), m = (k: keyof RoomRun) => avg(g.map((r) => Number(r[k]))), worst = (k: 'idle' | 'walk' | 'quiet') => Math.max(...g.map((r) => r[k])).toFixed(1);
      // lượt cả nhóm gục thì không có giờ tới nơi: so giờ trên các cặp mà cả hai bên đều qua
      const ok = g.filter((r) => tactics.every((o) => of(o).some((q) => q.k === r.k && q.won)));
      console.log(`${s}   ${t.padEnd(5)}  ${g.length}  ${pct(m('won')).padStart(4)}  ${avg(ok.map((r) => r.sec)).toFixed(1).padStart(5)}  ${pct(m('lost')).padStart(6)}  ${pct(m('net')).padStart(4)}  ${m('downs').toFixed(2)}  ${pct(m('held')).padStart(5)}  ${pct(m('alone')).padStart(5)}  ${pct(m('back')).padStart(4)}  ${m('ropes').toFixed(1)}   ${m('idle').toFixed(1)} ${worst('idle')}   ${m('walk').toFixed(1)} ${worst('walk')}   ${m('quiet').toFixed(1)} ${worst('quiet')}   ${g.filter((r) => r.late).length}`);
    }
    for (const r of of('share').concat(of('near')).filter((q) => q.late)) console.log(`    kẹt: ${r.tactic} hạt ${first + r.k} ${r.where}`);
    if (tactics.length < 2) continue;
    // khoảng tin cậy 95% của hiệu từng cặp cùng hạt, chia cho số của nhóm chỉ đánh con gần nhất; giờ chỉ tính cặp mà cả hai bên đều qua
    const gain = (k: 'sec' | 'lost' | 'net') => {
      const no = new Map(of('near').map((b) => [b.k, b])), two = of('share').map((a) => [a, no.get(a.k)!] as const).filter(([a, b]) => k !== 'sec' || (a.won && b.won)), d = two.map(([a, b]) => b[k] - a[k]), m = avg(d), base = avg(two.map(([, b]) => b[k])), e = 1.96 * Math.sqrt(avg(d.map((v) => (v - m) ** 2)) / (d.length - 1));
      return `${pct(m / base)} [${pct((m - e) / base)} tới ${pct((m + e) / base)}]`;
    };
    console.log(`    nhanh hơn ${gain('sec')}, mất máu ít hơn ${gain('lost')}, ròng ${gain('net')}; mất máu gấp ${(avg(of('share').map((r) => r.lost)) / avg(of('near').map((r) => r.lost))).toFixed(2)}, ròng gấp ${(avg(of('share').map((r) => r.net)) / avg(of('near').map((r) => r.net))).toFixed(2)}`);
  }
}
