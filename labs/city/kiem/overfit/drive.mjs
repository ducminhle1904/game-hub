import { fork } from 'node:child_process';
const [name, era, from, n, people, years, risk = '1', width = '3'] = process.argv.slice(2);
const todo = Array.from({ length: +n }, (_, i) => +from + i), R = [], t0 = Date.now();
await Promise.all(Array.from({ length: +width }, async () => { for (let s = todo.shift(); s !== undefined; s = todo.shift()) R.push(await new Promise((ok, no) => { let g; const c = fork('r2/check/2-balance.ts', ['--job', String(s), people, years, era], { env: { ...process.env, RISK: risk } }); c.on('message', (m) => { g = m; }); c.on('exit', (k) => (k === 0 ? ok(g) : no(new Error('hỏng ' + s)))); })); }));
const P = +people, L = { pop: [P * .6, P * 1.7], age: [18, 50], work: [.6, 1], broke: [0, .45], top: [.1, .75], single: [.1, .8] }, all = R.flatMap((r) => r.rows.filter((x) => x.y >= 5));
const f = (x) => Math.round(x * 100) / 100, st = {}; for (const r of R) for (const k in r.stat) st[k] = (st[k] ?? 0) + r.stat[k];
const per = 10000 / (all.reduce((s, x) => s + x.pop, 0) / all.length) / R.length / +years;
console.log(`\n## ${name}: ${era}, seed ${from}..${+from + +n - 1}, ${people} người, ${years} năm, xác suất nền x${risk}, ${Math.round((Date.now() - t0) / 1000)} giây`);
for (const k in L) { const v = all.map((x) => x[k]), a = Math.min(...v), b = Math.max(...v), out = v.filter((x) => x < L[k][0] || x > L[k][1]).length; console.log(`${out ? 'HỎNG' : 'ĐẠT '} ${k} ${f(a)}..${f(b)} giới hạn ${L[k].map(f).join('..')}${out ? `, ngoài giới hạn ${out}/${v.length} năm` : ''}`); }
console.log('mỗi 10.000 dân mỗi năm:', ['marry', 'wed', 'born', 'die', 'crash', 'divorce', 'fire', 'brawl', 'kill', 'drink'].filter((k) => st[k] !== undefined).map((k) => `${k} ${Math.round(st[k] * per * 10) / 10}`).join(', '));
