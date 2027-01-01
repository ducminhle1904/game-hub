// Phép kiểm 1: cùng seed ra cùng lịch sử, khác seed ra khác. Kèm: chia nhỏ bước chạy, có người xem hay không, lưu rồi nạp giữa chừng đều không đổi lịch sử.
import { Feed } from '../core/feed.ts';
import { pack, unpack } from '../core/save.ts';
import { digest, run } from '../core/sim.ts';
import { generate } from '../citygen/gen.ts';
import { plan } from '../core/plan.ts';
import { DAY, YEAR } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';
const years = flag('years', 4);
if (isJob) {
  const [how, seed, era, ys] = jobArgs(), end = +ys * YEAR; let w = town(+seed, 1000, era), note = '';
  if (how === 'vụn') { for (let t = w.t, i = 0; t < end; i++) { t = Math.min(end, t + 60 * (1 + ((i * 7919) % 977))); run(w, t); } }
  else if (how === 'xem') { const f = new Feed(w); for (let t = w.t; t < end; ) { t = Math.min(end, t + DAY / 4); run(w, t); f.take(); } }
  else if (how === 'lưu') { for (let y = 1; y <= +ys; y++) { run(w, y * YEAR - 7.37 * DAY); const s = pack(w); w = unpack(s, plan(generate(era as 'modern', +seed, 1000))); note = `${num(s.length / 1e6, 1)} MB`; run(w, y * YEAR); } }
  else if (how === 'chép') { run(w, end * 0.37); w = structuredClone(w); run(w, end); } else run(w, end);
  reply({ d: digest(w), n: w.log.length, note });
} else {
  const ways = ['liền', 'liền', 'vụn', 'xem', 'lưu', 'chép'], bases: [string, string][] = [['1', 'modern'], ['2', 'modern'], ['1', 'medieval']], jobs = bases.flatMap(([s, e]) => ways.map((h) => [h, s, e, String(years)])).concat(['3', '4', '5'].map((s) => ['liền', s, 'modern', String(years)]));
  const R = await pool<{ d: string; n: number; note: string }>(jobs); let ok = true; const heads = new Set<string>();
  jobs.forEach((j, i) => { const base = i < bases.length * ways.length ? R[Math.floor(i / ways.length) * ways.length] : R[i], same = R[i].d === base.d; ok &&= same; heads.add(base.d); console.log(`${same ? 'ĐẠT ' : 'HỎNG'} seed ${j[1]} ${j[2].padEnd(8)} chạy ${j[0].padEnd(5)} băm ${R[i].d} ${num(R[i].n)} sự kiện ${R[i].note}`); });
  const diff = heads.size === bases.length + 3; ok &&= diff; console.log(`${diff ? 'ĐẠT ' : 'HỎNG'} ${heads.size} ván khác seed hay khác thời kỳ ra ${heads.size} mã băm khác nhau (${years} năm)`); process.exit(ok ? 0 : 1);
}
