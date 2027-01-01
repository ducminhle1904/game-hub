import { history } from '/private/tmp/city/render/wt/games/city/client/src/cang/history.ts';
for (const ph of [3,0]) { const m = history(8, ph as 3, [600,1000,1500,2000,2500][ph]); console.log('chặng', ph, 'half', m.half, 'quảng trường', m.walkNodes[m.plaza].at, 'khu', m.blocks.filter(b=>b.open).length, 'nhà', m.buildings.filter(b=>!b.gone).length);
 console.log(m.marks.map((k)=>JSON.stringify(k)).join('\n').slice(0,3500)); const Z: Record<string, number> = {}; for (const b of m.blocks) if (b.open) Z[b.zone]=(Z[b.zone]??0)+1; console.log(Z); }
