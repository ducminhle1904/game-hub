// npx tsx tools/sim.ts [--human] [--seeds 6] [--sizes 1,2,4] [--set SHIP.sec=120 ...] : bot chơi trọn hành trình, in bảng cân bằng.
// --set ghi đè tạm để thử, không sửa file: NHÓM.khoá của config.ts, hoặc SITES.id.món, UPGRADES.id.món, NODES.id.sec của data.ts.
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import * as config from '../shared/config.ts';
import * as data from '../shared/data.ts';
import { play } from './bots.ts';
import type { Result } from './bots.ts';

const args = process.argv.slice(2), human = args.includes('--human');
const opt = (k: string) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const sets = opt('--set');
for (const s of sets) {
  const [path, v] = s.split('='), [group, key, item] = path.split('.');
  let to = ({ ...config, ...data } as unknown as Record<string, Record<string, number>>)[group];
  let k = key;
  if (Array.isArray(to)) {
    const row = (to as unknown as { id: string; cost?: Record<string, number> }[]).find((r) => r.id === key);
    to = (row?.cost && item !== 'sec' ? row.cost : row) as unknown as Record<string, number>;
    k = item;
  }
  if (!to || !(k in to)) throw new Error(`không có ${path}`);
  to[k] = Number(v);
}

if (args.includes('--one')) {
  const [size, seed] = opt('--one')[0].split(':').map(Number);
  console.log(JSON.stringify(play(size, seed, 90, human)));
} else {
  const seeds = Number(opt('--seeds')[0] ?? 6), sizes = (opt('--sizes')[0] ?? '1,2,4').split(',').map(Number);
  const jobs = sizes.flatMap((size) => Array.from({ length: seeds }, (_, k) => `${size}:${k + 1}`)), out: Result[] = [];
  const run = promisify(execFile), t0 = Date.now();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const { stdout } = await run(process.execPath, [...process.execArgv, process.argv[1], '--one', job, ...(human ? ['--human'] : []), ...sets.flatMap((s) => ['--set', s])], { maxBuffer: 1 << 24 });
      out.push(JSON.parse(stdout.trim().split('\n').at(-1)!) as Result);
    }
  }));
  out.sort((a, b) => a.size - b.size || a.seed - b.seed);
  const MARKS = ['rơi', 'bàn', 'lõi', 'vườn', 'khoan', 'buồng lái', 'động cơ', 'pin', 'khung', 'nhiên liệu', 'bay'];
  console.log(`nhóm hạt xong phút ngày gục(quái/oxy/lửa) thùng hạ chờ đợt-cuối đào% bão/đêm-quái | ${MARKS.join(' · ')}`);
  for (const r of out) console.log(`${r.size} ${r.seed} ${r.done ? 'xong' : 'KẸT '} ${r.minutes.toFixed(1)} ${r.days} ${r.downs.foe}/${r.downs.o2}/${r.downs.fire} ${r.crates} ${r.kills} ${r.idle.toFixed(1)} ${r.final.toFixed(0)}s ${(r.dig * 100).toFixed(0)}% ${r.storms}/${r.raids} | ${MARKS.map((k) => r.marks[k]?.toFixed(1) ?? '-').join(' · ')}`);
  for (const size of sizes) {
    const all = out.filter((r) => r.size === size), mid = (f: (r: Result) => number) => all.map(f).sort((a, b) => a - b)[all.length >> 1];
    console.log(`${size} người: xong ${all.filter((r) => r.done).length}/${all.length}, trung vị ${mid((r) => r.minutes).toFixed(1)} phút, thùng ${mid((r) => r.crates)}, gục ${mid((r) => r.downs.foe + r.downs.o2 + r.downs.fire)}, ngày ${mid((r) => r.days)}, đào ${mid((r) => Math.round(r.dig * 100))}%`);
  }
  for (const r of out) if (!r.done) console.log(`kẹt ${r.size}:${r.seed} ${r.stuck}`);
  console.log(`chạy ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
