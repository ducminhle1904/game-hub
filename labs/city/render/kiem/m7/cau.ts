import { history } from '/private/tmp/city/render/wt/games/city/client/src/cang/history.ts';
for (const p of [2,3,4]) { const m = history(8, p as 3, 2000), k = m.marks.find((q) => q.sub === 'bridge'), e = k && m.edges[k.edge]; console.log(p, k?.built, e?.len, e?.path, e?.cls, e?.road, e?.walk); }
