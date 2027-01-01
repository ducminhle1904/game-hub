// Ai giàu, ai nghèo, và tiền đi đâu. node _tools/tien.ts <lõi> <seed> <dân> <thời> <năm>
const [root = 'my', seed = '1', people = '1000', era = 'modern', years = '12'] = process.argv.slice(2);
const { town } = await import(`../${root}/check/setup.ts`), { run } = await import(`../${root}/core/sim.ts`), { YEAR, DAY } = await import(`../${root}/core/types.ts`);
const w = town(+seed, +people, era), P = (x: number, n = 0) => x.toFixed(n).replace('.', ',');
const q = () => { const M = w.hhs.filter((h: any) => h.who.length).map((h: any) => h.money).sort((a: number, b: number) => b - a), t = M.reduce((a: number, x: number) => a + Math.max(0, x), 0), k = (f: number, g: number) => (100 * M.slice(Math.floor(M.length * f), Math.ceil(M.length * g)).reduce((a: number, x: number) => a + Math.max(0, x), 0)) / t; return { top: k(0, 0.1), low: k(0.5, 1), broke: M.filter((x: number) => x <= 0).length, n: M.length, mid: M[M.length >> 1], max: M[0] }; };
const fifth = () => { const L = w.hhs.filter((h: any) => h.who.length).sort((a: any, b: any) => a.money - b.money); return new Map<number, number>(L.map((h: any, i: number) => [h.id, Math.floor((5 * i) / L.length)])); };
const line = (t: string) => { const x = q(); return `${t}: 10% giàu ${P(x.top)}%, nửa dưới ${P(x.low)}%, hết tiền ${x.broke}/${x.n}, giữa ${P(x.mid)}, giàu nhất ${P(x.max)}`; };
const o = [line('đầu')]; let a: Map<number, number> | null = null;
for (let y = 1; y <= +years; y++) { run(w, y * YEAR); if (y === +years - 10) a = fifth(); if (y === 5 || y === +years || y === 2 || y % 12 === 0) o.push(line(`năm ${y}`)); }
if (a) { const b = fifth(); let n = 0, m = 0, up = 0, down = 0; for (const [h, f] of a) { const g = b.get(h); if (g === undefined) continue; n++; if (Math.abs(g - f) >= 2) { m++; if (g > f) up++; else down++; } } o.push(`đổi ít nhất hai bậc sau 10 năm: ${P((100 * m) / n)}% (lên ${up}, xuống ${down}, trong ${n} hộ còn lại)`); }
const own = new Set(w.orgs.filter((x: any) => !x.dead && x.owner >= 0).map((x: any) => w.people[x.owner].hh)), rich = w.hhs.filter((h: any) => h.who.length).sort((x: any, y: any) => y.money - x.money).slice(0, 40); o.push(`trong 40 hộ giàu nhất: ${rich.filter((h: any) => own.has(h.id)).length} chủ hiệu (cả phố ${own.size})`);
o.push(`dân ${w.alive.length}, quỹ thành phố ${P(w.town.cash)}, quỹ hãng ${w.orgs.filter((x: any) => !x.dead).map((x: any) => P(x.cash)).slice(0, 12).join(' ')}`); void DAY;
console.log(`${root} ${seed} ${era}\n  ` + o.join('\n  '));
