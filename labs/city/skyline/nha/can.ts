// node can.ts <thời|chặng>: MB từng bậc của cả thành phố, và cỡ ngăn
import { generate } from '__REPO__/games/city-nha/client/src/map/gen.ts';
import { apply, finish } from '__REPO__/games/city-nha/client/src/map/grow.ts';
import { history } from '__REPO__/games/city-nha/client/src/map/history.ts';
import { house, GLB } from '__REPO__/games/city-nha/client/src/build/house.ts';
import { codesOf } from '__REPO__/games/city-nha/client/src/build/nha.ts';
const a = process.argv[2]; const g = /^\d$/.test(a) ? history(8, +a as 2, 2500) : generate(a as 'modern', 8, a === 'medieval' ? 600 : 2500), m = finish(apply(g, [...g.marks.filter((k) => k.phase <= g.phase && !k.built).map((k) => ({ op: 'mark' as const, mark: k.id }))]));
const codes = codesOf(m.buildings), L = m.buildings.filter((b) => !b.gone && !GLB.has(b.sub)), out: string[] = [];
for (const lv of [0, 1, 2, 3] as const) { const z = L.map((b) => { const p = house(m, b, lv, codes[b.id]).mesh; return { v: p.pos.length / 3, i: p.idx.length, k: `${b.kind}/${b.sub} ${b.floors}t`, o: 0 }; }), mb = z.reduce((s, e) => s + e.v * 28 + e.i * 4, 0) / 1e6, big = [...z].sort((x, y) => y.v - x.v); out.push(`bậc ${lv}: ${mb.toFixed(1)} MB, giữa ${big[big.length >> 1].v} đỉnh, lớn ${big.slice(0, 5).map((e) => `${e.v}/${e.i} ${e.k}`).join('; ')}`); }
console.log(a, L.length, 'nhà\n' + out.join('\n'));
