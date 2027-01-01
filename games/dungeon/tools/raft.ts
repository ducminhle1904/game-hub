// Đo riêng tầng bè của chương 3: nhóm biết lái so với nhóm không lái, cùng hạt, cùng đội hình.
// npx tsx tools/raft.ts --runs 280 --size 1..4 --level 1 [--steer 1|0] [--seed 1000] [--jobs 2] [--out số thô.jsonl]
// ± sau dấu → là sai số chuẩn của hiệu từng cặp cùng hạt. 280 lượt = mỗi tướng đứng đầu đội 40 lần; ít hơn thì số nhảy quá lớn để so.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS, RAFT } from '../shared/config.ts';
import { rockDmg } from '../shared/raft.ts';
import { Game } from '../server/game.ts';
import { giveRandomBoon } from '../server/draft.ts';
import type { ClassId } from '../shared/types.ts';
import { STUCK, setupRun } from './run.ts';

export interface Leg { name: string; time: number; /** % máu tối đa mỗi người mất */ lost: number; /** như lost, trừ phần đã hồi */ net: number; /** phần của lost do đá */ byRock: number; foes: number; rock: number; near: number; caught: number }
export interface RaftRun { size: number; steer: boolean; seed: number; legs: Leg[]; wipes: number; downs: number; time: number; done: boolean; stuck: string }

/** Một lượt từ đầu tầng bè tới lúc xuống cầu thang. Nhóm cầm sẵn ba phép như vừa qua tầng 1. */
export function playRaft(size: number, k: number, seed: number, level: 0 | 1 | 2, steer: boolean, limit = 900): RaftRun {
  const classes = Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % CLASS_IDS.length]) as ClassId[];
  const t = setupRun(classes, seed, level, 'c3:2', false, 3), g = t.g, out: RaftRun = { size, steer, seed, legs: [], wipes: 0, downs: 0, time: 0, done: false, stuck: '' };
  for (const b of t.bots) { b.steer = steer; for (let i = 0; i < 3; i++) giveRandomBoon(g, b.p); b.p.hp = b.p.mhp; }
  let leg: Leg | null = null, room = -1, mark = '', since = 0, near = 0, ticks = 0, taken = 0, healed = 0, passed = 0;
  const sum = (key: 'taken') => t.bots.reduce((n, b) => n + b.p.stats[key] / b.p.mhp, 0);
  const hurt = g.hurtFoe, lanes = new Set<string>();
  g.hurtFoe = function (this: Game, f, h) {
    const was = f.dead, n = hurt.call(g, f, h);
    if (leg && !was && f.dead && !h.by && h.dmg === rockDmg(size)) leg.rock++;
    return n;
  };
  while (g.phase === 'floor' && g.n === 2 && t.clock.now < limit) {
    t.tick();
    for (const e of t.events) {
      if (e.k === 'wipe') out.wipes++;
      else if (e.k === 'rock') lanes.add(`${e.x}/${e.z}`);
      else if (e.k === 'hurt' && leg && lanes.has(`${e.fx}/${e.fz}`)) leg.byRock += (e.dmg / (t.bots.find((b) => b.p.id === e.id)?.p.mhp ?? 100) / size) * 100;
      else if (e.k === 'down') out.downs++;
      else if (e.k === 'hit' && e.kill && leg) leg.foes++;
      else if (e.k === 'heal') healed += e.n / (t.bots.find((b) => b.p.id === e.id)?.p.mhp ?? 100);
      else if (e.k === 'raft' && e.what === 'catch' && leg) leg.caught++;
      else if (e.k === 'raft' && e.what === 'pass') passed++;
    }
    t.events.length = 0;
    const r = g.active?.waves ? g.active : null;
    if (r && r.id !== room) { leg = { name: r.name, time: 0, lost: 0, net: 0, byRock: 0, foes: 0, rock: 0, near: 0, caught: 0 }; room = r.id; near = ticks = 0; taken = sum('taken'); healed = 0; }
    if (r && leg) { ticks++; leg.time += 1 / 60; if (g.raft && RAFT.half - Math.abs(g.raft.off) < RAFT.near) near++; }
    if (!r && leg) { leg.lost = ((sum('taken') - taken) / size) * 100; leg.net = leg.lost - (healed / size) * 100; leg.near = (near / ticks) * 100; out.legs.push(leg); leg = null; room = -1; }
    let hp = 0;
    for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const now = `${g.done.size}/${g.active?.id}/${hp}/${g.souls}/${passed}`;
    if (now !== mark) { mark = now; since = t.clock.now; }
    else if (t.clock.now - since > STUCK) { out.stuck = `${g.active?.name ?? 'đường đi'} raft ${JSON.stringify(g.raft)} người ${t.bots.map((b) => `${b.p.cls}:${b.p.life}@${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')} quái ${[...g.foes.values()].map((f) => `${f.kind}@${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}`; break; }
  }
  out.done = (g.phase as string) === 'draft' || g.n === 3; out.time = t.clock.now;
  if (!out.done && !out.stuck && t.clock.now >= limit) out.stuck = 'hết giờ';
  return out;
}

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [lo, hi = lo] = arg('size', '1..4').split('..').map(Number), runs = Number(arg('runs', '80')), level = Number(arg('level', '1')) as 0 | 1 | 2, only = arg('steer', '');
  const pool = Number(arg('jobs', '2')), jobs: [number, number, boolean][] = [];
  for (let s = lo; s <= hi; s++) for (let k = 0; k < runs; k++) for (const st of [false, true]) if (!only || Number(only) === Number(st)) jobs.push([s, k, st]);
  if (process.argv.includes('--worker')) {
    const [part, of] = arg('worker', '0/1').split('/').map(Number);
    for (let i = part; i < jobs.length; i += of) process.stdout.write(`${JSON.stringify(playRaft(jobs[i][0], jobs[i][1], Number(arg('seed', '1000')) + jobs[i][1], level, jobs[i][2]))}\n`);
  } else {
    const all = (await Promise.all(Array.from({ length: pool }, (_, i) => new Promise<RaftRun[]>((ok, fail) => {
      const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${pool}`], { stdio: ['ignore', 'pipe', 'inherit'] });
      let s = '';
      c.stdout.on('data', (d) => { s += d; });
      c.on('close', (code) => (code ? fail(new Error(`tiến trình con lỗi ${code}`)) : ok(s.trim().split('\n').map((l) => JSON.parse(l)))));
    })))).flat();
    if (arg('out', '')) writeFileSync(arg('out', ''), all.map((r) => JSON.stringify(r)).join('\n'));
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), legs = (l: RaftRun[], f: (g: Leg) => number) => l.reduce((n, r) => n + r.legs.reduce((m, g) => m + f(g), 0), 0);
    console.log(`mức ${level}, ${runs} lượt mỗi ô, hai khúc đánh cộng lại\ncỡ lái   qua  kẹt  gục  mất máu%  (trừ hồi)  do đá  quái chết vì đá%  đá/lượt  sát bờ%  giây  vớt`);
    for (let size = lo; size <= hi; size++) {
      const row = (st: boolean) => {
        const l = all.filter((r) => r.size === size && r.steer === st), n = l.length || 1;
        const each = l.map((r) => legs([r], (g) => g.lost)), m = avg(each), se = Math.sqrt(avg(each.map((x) => (x - m) ** 2)) / n);
        const v = { lost: m, rock: legs(l, (g) => g.rock) / n, of: (f: (g: Leg) => number) => new Map(l.map((r) => [r.seed, legs([r], f)])) };
        if (l.length) console.log(`${size}  ${st ? 'có   ' : 'không'}  ${Math.round(avg(l.map((r) => (r.done ? 100 : 0))))}%  ${l.filter((r) => r.stuck).length}  ${avg(l.map((r) => r.downs)).toFixed(2)}  ${v.lost.toFixed(0).padStart(4)}±${se.toFixed(0)}  ${(legs(l, (g) => g.net) / n).toFixed(0).padStart(6)}  ${(legs(l, (g) => g.byRock) / n).toFixed(0).padStart(5)}      ${((legs(l, (g) => g.rock) / Math.max(1, legs(l, (g) => g.foes))) * 100).toFixed(1).padStart(6)}    ${v.rock.toFixed(2).padStart(6)}   ${(legs(l, (g) => g.near * g.time) / Math.max(1, legs(l, (g) => g.time))).toFixed(0).padStart(4)}   ${(legs(l, (g) => g.time) / n).toFixed(0)}  ${(legs(l, (g) => g.caught) / n).toFixed(1)}`);
        return v;
      };
      const a = row(false), b = row(true);
      // sai số của hiệu, tính theo phần trăm của nhóm không lái
      const gap = (f: (g: Leg) => number, base: number) => { const x = a.of(f), d = [...b.of(f)].map(([k, n]) => n - x.get(k)!), m = avg(d); return `${((m / base) * 100).toFixed(1)}±${((Math.sqrt(avg(d.map((q) => (q - m) ** 2)) / d.length) / base) * 100).toFixed(1)}%`; };
      if (!only) console.log(`   → mất máu ${gap((g) => g.lost, a.lost)}, quái chết vì đá ${gap((g) => g.rock, a.rock)}`);
    }
    for (const r of all.filter((r) => r.stuck).slice(0, 6)) console.log('kẹt:', r.size, r.steer, r.seed, r.stuck);
  }
}
