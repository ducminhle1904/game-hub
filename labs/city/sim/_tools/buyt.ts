// Buýt và ô đậu có được dùng thật không. node _tools/buyt.ts <lõi> <seed> <dân> <thời> <ngày>
const [root = 'my', seed = '1', people = '1000', era = 'modern', days = '24'] = process.argv.slice(2);
const { town } = await import(`../${root}/check/setup.ts`), { run } = await import(`../${root}/core/sim.ts`), { DAY } = await import(`../${root}/core/types.ts`), { taps } = await import(`../${root}/core/world.ts`), { audit } = await import(`../${root}/check/audit.ts`), { digest } = await import(`../${root}/core/sim.ts`);
const w = town(+seed, +people, era), L = w.map.lines;
console.log('tuyến', L.map((l: any) => ({ dài: Math.round(l.len), trạm: l.at.length, xe: l.n, 'vòng, giây thật': Math.round(l.loop / w.S) })), 'ô đậu', w.map.bays.size);
const n: Record<string, number> = {}, add = (k: string, x = 1) => (n[k] = (n[k] ?? 0) + x), load = new Map<number, number>(); let top = 0, met = 0, waits: number[] = [], on = new Map<number, number>();
taps.set(w, (m: any) => {
  if (m.k === 'go') { const t = w.trips.get(m.trip); if (t.who[0] !== m.p) return; add(`chuyến ${t.mode}`); if (t.mode === 'bus') { const s = on.get(m.p); if (s !== undefined) waits.push((w.t - s) / w.S); add('khách buýt', t.who.length); let k = 0; for (const x of w.trips.values()) if (x.mode === 'bus' && (x.bus & 255) === (t.bus & 255)) k += x.who.length; top = Math.max(top, k); } }
  if (m.k === 'in' && w.places[m.at].kind === 'stop') on.set(m.p, w.t);
  if (m.k === 'car') add(m.at >= 0 ? 'xe có ô' : 'xe không ô');
  if (m.k === 'line') add(m.trip >= 0 ? 'tuyến ngừng' : 'tuyến chạy lại');
  if (m.k === 'ev') { const e = w.log[m.p]; if (e.at >= 0 && w.places[e.at].kind === 'stop') add(`ở trạm: ${e.k}`); }
});
const bad: string[] = []; let road = 0, all = 0; const t0 = performance.now();
for (let t = w.t; t < +days * DAY; t += 1800) { run(w, t); bad.push(...audit(w)); for (const i of w.alive) { all++; if (w.people[i].trip >= 0) road++; } }
waits.sort((a, b) => a - b);
console.log(n, 'đợi (giây thật) giữa', waits[waits.length >> 1]?.toFixed(0), 'lâu nhất', waits.at(-1)?.toFixed(0), 'xe đông nhất', top, 'đi đường', ((100 * road) / all).toFixed(1) + '%', 'xe đang đậu có ô', w.cars.filter((c: any) => c.cond > 0 && c.at >= 0 && c.bay >= 0).length, '/', w.cars.filter((c: any) => c.cond > 0 && c.at >= 0).length);
console.log('lỗi', bad.length, bad.slice(0, 8), digest(w), ((performance.now() - t0) / 1000).toFixed(1) + 's');
