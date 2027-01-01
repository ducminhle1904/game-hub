// Đo riêng trận tre ở Sân Đình: npx tsx tools/bamboo.ts --runs 40 --level 1 --size 1..4 --tactic play|none|spam|hide
// --floor: đi trọn tầng từ Cổng Làng tới Đường Về thay vì chỉ một trận; in số giây từng phòng.
// In phần quái chết vì bị kẹp, số giây, máu mất mỗi người (phần trăm), số lượt kẹt. Bot cầm 5 phép, gần bằng lúc tới phòng đó.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLASS_IDS } from '../shared/config.ts';
import { TACTIC } from '../server/botplay/bamboo.ts';
import { giveRandomBoon } from '../server/draft.ts';
import { setupRun } from './run.ts';

const arg = (name: string, def: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
const runs = Number(arg('runs', '40')), level = Number(arg('level', '1')) as 0 | 1 | 2, [lo, hi = lo] = arg('size', '1..4').split('..').map(Number);
const tactic = arg('tactic', 'play') as typeof TACTIC.mode, LIMIT = 240;

export interface YardRun { size: number; kills: number; pinned: number; sec: number; lost: number; downs: number; won: boolean; knocks: number; far: number; spawns: number }
function one(size: number, k: number): YardRun {
  TACTIC.mode = tactic;
  const t = setupRun(Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % 4]), 1000 + k, level, undefined, false, 3), g = t.g;
  g.enterFloor(3);
  const r = g.floor.rooms.find((q) => q.name === 'Sân Đình')!, c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, near = Math.sign(g.floor.spawn[0].z - c.z);
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  for (const f of g.foes.values()) f.dead = true;
  g.players().forEach((p, i) => { p.m.x = c.x - 1.5 + i; p.m.z = c.z + near * 9; for (let n = 0; n < 5; n++) giveRandomBoon(g, p); p.hp = p.mhp; });
  const out: YardRun = { size, kills: 0, pinned: 0, sec: 0, lost: 0, downs: 0, won: false, knocks: 0, far: 0, spawns: 0 };
  const all = new Map<number, { dead: boolean; ai: Record<string, any> }>();
  const souls = g.souls;
  while (t.clock.now < LIMIT && !g.done.has(r.id) && g.souls === souls) {
    t.tick();
    for (const e of t.events) {
      if (e.k === 'bamboo') out.knocks++;
      if (e.k === 'spawn') { out.spawns++; const mean = g.alive().reduce((a, p) => a + p.m.z, 0) / Math.max(1, g.alive().length); if ((e.z - c.z) * (mean - c.z) < 0) out.far++; }
    }
    t.events.length = 0;
    for (const f of g.foes.values()) all.set(f.id, f);
  }
  if (t.clock.now >= LIMIT) console.error(`kẹt: cỡ ${size} lượt ${k}, người ${t.bots.map((b) => `${b.p.cls} ${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}, quái ${[...g.foes.values()].map((f) => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)} ${Math.round(f.hp)}`).join(' ')}, tre ${g.objs.size ? g.floor.bamboo!.walls.filter((w) => w.room === r.id).map((w) => g.obj(w.obj).st) : ''}`);
  out.sec = t.clock.now; out.won = g.done.has(r.id);
  for (const f of all.values()) if (f.dead) { out.kills++; if (f.ai.pinned) out.pinned++; }
  out.lost = t.bots.reduce((a, b) => a + b.p.stats.taken / b.p.mhp, 0) / size;
  out.downs = t.bots.reduce((a, b) => a + b.p.stats.downs, 0);
  return out;
}
export interface FloorRun { size: number; won: boolean; sec: number; wipes: number; stuck: string; rooms: Record<string, number> }
/** không có phòng nào xong, không con quái nào mất máu trong ngần này giây là kẹt; câu đố dài nhất 160 giây gợi ý cộng lời giải chậm */
const IDLE = 90;
function whole(size: number, k: number): FloorRun {
  const t = setupRun(Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % 4]), 1000 + k, level, 'c3:3', false, 3), g = t.g;
  // tới đây nhóm đã qua hai tầng
  for (const p of g.players()) { for (let n = 0; n < 4; n++) giveRandomBoon(g, p); p.hp = p.mhp; }
  const out: FloorRun = { size, won: false, sec: 0, wipes: 0, stuck: '', rooms: {} };
  let mark = '', at = 0, done = 0, last = 0;
  while (g.running && t.clock.now < 20 * 60) {
    t.tick();
    for (const e of t.events) if (e.k === 'wipe') out.wipes++;
    t.events.length = 0;
    if (g.done.size > done) { done = g.done.size; out.rooms[g.room([...g.done].at(-1)!).name] = t.clock.now - last; last = t.clock.now; }
    let hp = 0;
    for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const now = `${g.done.size}/${g.active?.id}/${g.active?.puzzle ? 0 : hp}/${g.souls}`;
    if (now !== mark) { mark = now; at = t.clock.now; }
    else if (t.clock.now - at > IDLE) { out.stuck = `${g.active?.name ?? 'đường đi'} hạt ${1000 + k}: người ${t.bots.map((b) => `${b.p.cls}:${b.p.life} ${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}, quái ${[...g.foes.values()].map((f) => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}`; break; }
  }
  out.won = g.won; out.sec = t.clock.now;
  return out;
}
const floor = process.argv.includes('--floor');
const jobs: [number, number][] = [];
for (let s = lo; s <= hi; s++) for (let k = 0; k < runs; k++) jobs.push([s, k]);
if (process.argv.includes('--worker')) {
  const [i, n] = arg('worker', '0/1').split('/').map(Number);
  for (let j = i; j < jobs.length; j += n) process.stdout.write(`${JSON.stringify((floor ? whole : one)(...jobs[j]))}\n`);
} else {
  const n = 3, all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise<(YardRun & FloorRun)[]>((done, fail) => {
    const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2), '--worker', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => (code ? fail(new Error(`lỗi ${code}`)) : done(out.trim().split('\n').map((l) => JSON.parse(l)))));
  })))).flat();
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  if (floor) {
    const names = [...new Set(all.flatMap((r) => Object.keys(r.rooms)))];
    console.log(`mức ${level}, trọn tầng, ${runs} lượt\ncỡ  thắng  giây  wipe  ${names.join('  ')}  kẹt`);
    for (let s = lo; s <= hi; s++) { const g = all.filter((r) => r.size === s); console.log(`${s}   ${Math.round((g.filter((r) => r.won).length / g.length) * 100)}%   ${avg(g.map((r) => r.sec)).toFixed(0)}   ${avg(g.map((r) => r.wipes)).toFixed(2)}   ${names.map((n) => avg(g.filter((r) => r.rooms[n]).map((r) => r.rooms[n])).toFixed(0)).join('   ')}   ${g.filter((r) => r.stuck).length}`); }
    for (const r of all.filter((q) => q.stuck)) console.log('kẹt:', r.size, r.stuck);
    process.exit(0);
  }
  console.log(`mức ${level}, ${tactic}, ${runs} lượt\ncỡ  thắng  kẹp chết  giây (sai số)  mất máu  gục  gõ  xa  kẹt`);
  for (let s = lo; s <= hi; s++) {
    const g = all.filter((r) => r.size === s), sum = (k: keyof YardRun) => g.reduce((a, r) => a + Number(r[k]), 0), won = g.filter((r) => r.won);
    console.log(`${s}   ${Math.round((won.length / g.length) * 100)}%   ${((sum('pinned') / sum('kills')) * 100).toFixed(1)}%   ${avg(won.map((r) => r.sec)).toFixed(1)} (${Math.sqrt(avg(won.map((r) => (r.sec - avg(won.map((q) => q.sec))) ** 2)) / won.length).toFixed(1)})   ${Math.round((sum('lost') / g.length) * 100)}%   ${(sum('downs') / g.length).toFixed(2)}   ${(sum('knocks') / g.length).toFixed(1)}   ${Math.round((sum('far') / sum('spawns')) * 100)}%   ${g.filter((r) => r.sec >= LIMIT).length}`);
  }
}
