// Chuyến dọn đi mà trên xe không còn ai: in năm, chuyến, và chuyện gì đã xảy ra với từng người trong nhà. node _tools/chuyen-rong.ts <lõi> <seed> <dân> <thời> <năm>
const [root = 'cang', seed = '1', people = '1000', era = 'modern', years = '20'] = process.argv.slice(2);
const { town } = await import(`../${root}/check/setup.ts`), { run } = await import(`../${root}/core/sim.ts`), { YEAR, DAY } = await import(`../${root}/core/types.ts`);
const w = town(+seed, +people, era), log = new Map<number, unknown>();
for (let t = 0; t < +years * YEAR; t += 600) {
  for (const [id, x] of w.trips) if (x.act === 'leave' && !log.has(id)) log.set(id, { t, who: [...x.who], car: x.car });
  const bad = [...w.trips].filter(([id, x]: any) => x.act === 'leave' && !x.who.some((i: number) => w.people[i].trip === id));
  for (const [id, x] of bad as any) {
    console.log('năm', (t / YEAR).toFixed(2), 'chuyến', id, x, log.get(id));
    for (const i of x.who) { const p = w.people[i]; console.log(i, { at: p.at, act: p.act, trip: p.trip, died: p.died, gone: p.gone, hurt: p.hurt, unit: p.unit, scene: p.scene, sick: p.sick }); console.log(w.log.filter((e: any) => e && e.who.includes(i)).slice(-6).map((e: any) => `${((e.t - t) / 3600).toFixed(1)}h ${e.k} ${e.who} @${e.at}`).join('\n')); }
    process.exit(0);
  }
  run(w, t + 600);
}
console.log('không gặp');
