const { town } = await import('../my/check/setup.ts'), { run } = await import('../my/core/sim.ts'), { DAY } = await import('../my/core/types.ts'), { taps } = await import('../my/core/world.ts'), { metres } = await import('../my/core/city.ts');
const w = town(+(process.argv[2] ?? 1), 1000, 'modern'), h = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], k: Record<string, [number, number]> = {}; let n = 0;
taps.set(w, (m: any) => {
  if (m.k === 'go') { const t = w.trips.get(m.trip); if (t.who[0] !== m.p || t.mode !== 'walk') return; n++; h[Math.min(9, Math.floor(t.route.len / 50))]++; }
  if (m.k === 'car' && m.trip >= 0) { const c = w.cars[m.p]; }
});
for (let t = w.t; t < 12 * DAY; t += 600) { run(w, t); for (const x of w.trips.values()) if (x.mode === 'ride' && x.tb > t - 600) { const a = (k[w.places[x.to].kind] ??= [0, 0]); a[0]++; if (w.cars[x.car].bay >= 0) a[1]++; } }
console.log('đi bộ theo từng 50 m:', h.map((x) => ((100 * x) / n).toFixed(1) + '%').join(' ')); console.log('xe tới / có ô', k);
const H = w.byTag.home.map((i: number) => w.places[i]); console.log('nhà ở phố có ô', H.filter((p: any) => w.map.bayOn[p.road].length).length, '/', H.length, 'nơi khác', w.places.filter((p: any) => p.org >= 0 && w.map.bayOn[p.road].length).length, '/', w.places.filter((p: any) => p.org >= 0).length);
let D: number[] = []; for (const s of w.byTag.stop) D.push(Math.min(...w.byTag.stop.filter((x: number) => x !== s).map((x: number) => metres(w.map, w.places[s], w.places[x])))); console.log('trạm kế, mét', D.map(Math.round).join(' '));
let near = H.map((p: any) => Math.min(...w.byTag.stop.map((s: number) => metres(w.map, p, w.places[s])))).sort((a: number, b: number) => a - b); console.log('nhà tới trạm gần nhất, mét: giữa', Math.round(near[near.length >> 1]), '90%', Math.round(near[Math.floor(near.length * 0.9)]));
