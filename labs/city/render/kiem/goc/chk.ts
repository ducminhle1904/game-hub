import { generate } from '__REPO__/games/city/client/src/map/gen.ts';
import { history } from '__REPO__/games/city/client/src/map/history.ts';
import { chunk, lods, styleOf } from '__REPO__/games/city/client/src/build/chunk.ts';
import { owners } from '__REPO__/games/city/client/src/build/ground.ts';
for (const [n, m] of [['hiện đại 1000', generate('modern', 1, 1000)], ['hiện đại 2500', generate('modern', 1, 2500)], ['ba thời 1000', history(8, 4, 1000)], ['ba thời 2500', history(8, 4, 2500)]] as const) {
  const mx: any = {}; for (const b of m.buildings) { if (b.gone) continue; const l = lods(b), k = styleOf(b) + ' ' + b.kind; mx[k] = (mx[k] ?? [0, 0, 0, 0, 0]).map((v: number, i: number) => Math.max(v, l[i].tris)); }
  const O = owners(m), t = performance.now(), C = m.blocks.map((b) => chunk(m, b.id, O[b.id])), ms = performance.now() - t, sum = (f: (c: any) => number) => C.reduce((s, c) => s + f(c), 0);
  console.log(n, 'mảnh', C.length, ms.toFixed(0) + ' ms', 'tam giác', [0, 1, 2, 3, 4, 5].map((i) => sum((c) => c.parts[i].idx.length / 3)), 'MB', [0, 1, 2, 3, 4, 5].map((i) => +(sum((c) => (c.parts[i].pos.length / 3) * 28 + c.parts[i].idx.length * 4) / 1e6).toFixed(1)), 'đèn', sum((c) => c.lamps.length), 'NaN', sum((c) => c.parts.reduce((s: number, p: any) => s + p.pos.filter((v: number) => !Number.isFinite(v)).length, 0))); console.log(Object.entries(mx).map(([k, v]) => `${k}: ${v}`).join(' | '));
}
