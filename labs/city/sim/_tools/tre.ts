// Trẻ dưới 15 tuổi qua đời: bao nhiêu trên 1.000 trẻ-năm, vì gì, sáu năm tệ nhất. node _tools/tre.ts <lõi> <thời> <dân> <năm> <seed,seed,...>
const [root = 'my', era = 'future', people = '1000', years = '12', seeds = '1'] = process.argv.slice(2);
const { town } = await import(`../${root}/check/setup.ts`), { run } = await import(`../${root}/core/sim.ts`), { YEAR } = await import(`../${root}/core/types.ts`), f = (x: number, d = 2) => x.toFixed(d);
for (const s of seeds.split(',')) {
  const w = town(+s, +people, era); let py = 0, inf = 0; const why: Record<string, number> = {}, yr: number[] = []; let sick = 0, grave = 0;
  for (let y = 0; y < +years; y++) for (let k = 0; k < 4; k++) { for (const i of w.alive) { const a = (w.t - w.people[i].born) / YEAR; if (a < 15) py += 0.25; } run(w, (y + (k + 1) / 4) * YEAR); }
  for (const e of w.log) { if (!e || e.t < 0) continue; const p = e.who.length ? w.people[e.who[0]] : null, a = p ? (e.t - p.born) / YEAR : 99; if (e.k === 'ill' && a < 15) sick++; if (e.k !== 'die' || a >= 15) continue; if (a < 1) inf++; yr[Math.floor(e.t / YEAR)] = (yr[Math.floor(e.t / YEAR)] ?? 0) + 1;
    let c = e.by.map((i: number) => w.log[i]).find((b: any) => b), d = 0; while (c && d++ < 6 && ['admit', 'late', 'reach'].includes(c.k)) c = c.by.map((i: number) => w.log[i]).find((b: any) => b); const key = c ? (c.k === 'ill' ? 'bệnh ' + c.n : c.k) : 'tuổi, mệnh'; why[key] = (why[key] ?? 0) + 1; if (e.why.some((x: any) => x[0] === 'nobed' || x[0] === 'untreated')) grave++; }
  const n = Object.values(why).reduce((x, y) => x + y, 0), six = Math.max(0, ...Array.from({ length: Math.max(1, +years - 5) }, (_, i) => [0, 1, 2, 3, 4, 5].reduce((t, j) => t + (yr[i + j] ?? 0), 0)));
  console.log(`${root} ${era} ${people} seed ${s}: ${n} trẻ / ${f(py, 0)} trẻ-năm = ${f((1000 * n) / py)}/1.000; sơ sinh ${f((1000 * inf) / (w.stat.born || 1), 1)}/1.000 ca sinh; 6 năm tệ nhất ${six}; lượt trẻ mắc bệnh ${sick}; ${JSON.stringify(why)} dân ${w.alive.length}`);
}
