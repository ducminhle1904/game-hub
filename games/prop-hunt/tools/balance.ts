// Đấu bot với bot (không mạng, nhanh hơn thời gian thực, nhiều tiến trình) để đo cân bằng.
// Chạy: npx tsx tools/balance.ts [--rounds 240] [--level 0,1,2]
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { DT } from '../shared/config.ts';
import { MAPS, buildMap } from '../shared/maps/index.ts';
import { Room } from '../server/room.ts';
import type { MapProvider } from '../server/game.ts';
import { LEVEL, MAP_PACE } from '../server/bots.ts';

// Thử tham số mà không sửa mã: LEVEL_SET='{"1":{"probe":8}}'
for (const [l, v] of Object.entries(JSON.parse(process.env.LEVEL_SET ?? '{}') as Record<string, object>)) Object.assign(LEVEL[+l], v);

// Tương tự cho hệ số từng map: PACE_SET='{"city":0.8}'
Object.assign(MAP_PACE, JSON.parse(process.env.PACE_SET ?? '{}'));

interface Result { map: string; level: number; prop: boolean; first: number; alive: number; props: number; pen: number; shots: number }
const maps: MapProvider = { ids: MAPS.map((m) => m.id), build: buildMap };

function match(map: string, level: 0 | 1 | 2, fill: number): Result {
  const clock = { now: 0 };
  const room = new Room('BAL', maps, clock, { map, fill, botLevel: level, rounds: 1, hideTime: 25, huntTime: 180, whistle: 25 });
  room.start();
  const g = room.game, res: Result = { map, level, prop: false, first: 180, alive: 0, props: 0, pen: 0, shots: 0 };
  let huntAt = 0;
  const emit = g.emit.bind(g);
  g.emit = (e) => {
    if (e.e === 'hit' && g.phase === 'hunt' && res.first === 180 && room.players.get(e.by)?.team === 'hunter') res.first = clock.now - huntAt;
    if (e.e === 'penalty') res.pen++;
    if (e.e === 'shot') res.shots++;
    emit(e);
  };
  res.props = [...room.players.values()].filter((p) => p.team === 'prop').length;
  while (g.phase === 'hide' || g.phase === 'hunt') {
    clock.now += DT; room.tick();
    if (!huntAt && (g.phase as string) === 'hunt') huntAt = clock.now;
  }
  res.prop = g.last!.winner === 'prop';
  res.alive = [...room.players.values()].filter((p) => p.team === 'prop' && p.alive).length;
  return res;
}

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
if (process.argv.includes('--worker')) {
  process.on('message', (jobs: [string, 0 | 1 | 2, number][]) => { process.send!(jobs.map((j) => match(...j)), () => process.exit(0)); });
} else {
  const rounds = +arg('rounds', '240'), levels = arg('level', '0,1,2').split(',').map(Number) as (0 | 1 | 2)[];
  const n = Math.max(1, availableParallelism() - 1), jobs: [string, 0 | 1 | 2, number][][] = Array.from({ length: n }, () => []);
  let k = 0;
  for (const l of levels) for (let i = 0; i < rounds; i++) jobs[k++ % n].push([maps.ids[i % maps.ids.length], l, 6 + (Math.floor(i / maps.ids.length) % 3)]);
  const t0 = Date.now();
  const all = (await Promise.all(jobs.map((j) => new Promise<Result[]>((ok, fail) => {
    const c = fork(fileURLToPath(import.meta.url), ['--worker'], { execArgv: process.execArgv });
    c.once('message', (m) => ok(m as Result[])); c.once('exit', (code) => code && fail(new Error('worker ' + code))); c.send(j);
  })))).flat();
  const row = (name: string, r: Result[]) => {
    const avg = (f: (x: Result) => number) => r.reduce((s, x) => s + f(x), 0) / r.length;
    console.log(`${name.padEnd(14)} n=${String(r.length).padStart(4)}  prop thắng ${(avg((x) => +x.prop) * 100).toFixed(1).padStart(5)}%  bị phát hiện đầu ${avg((x) => x.first).toFixed(0).padStart(3)}s  prop còn ${avg((x) => x.alive).toFixed(2)}/${avg((x) => x.props).toFixed(2)}  bắn ${avg((x) => x.shots).toFixed(0)}  phạt ${avg((x) => x.pen).toFixed(1)}`);
  };
  for (const l of levels) row('level ' + l, all.filter((r) => r.level === l));
  for (const m of maps.ids) for (const l of levels) row(`${m} L${l}`, all.filter((r) => r.map === m && r.level === l));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s, ${n} tiến trình`);
}
