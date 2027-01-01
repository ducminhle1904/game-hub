// thống kê màu, cụm của từng gốc để viết bảng tô
import { read, box, frame, parts, lum, mid } from '__REPO__/games/city/tools/bake-xe.mjs';
const O='objaverse/'; const S={sedan:[O+'20f9af9b8a404d5cb022ac6fe87f21f5/m.glb',/Sedan Body/,4.62,2],amb:[O+'fcc1aed5629849e6bc6d01bd1ca3c7e6/m.glb',/./,6.4,0],bus:[O+'a959ee8ce17d434f9fdbc93cad199a21/m.glb',/./,10.6,0]};
const [f,re,len,turn]=S[process.argv[2]]; const ts=frame(await read(f,re),len,turn); const b=box(ts); console.log('hộp',b.lo.map(v=>v.toFixed(2)),b.hi.map(v=>v.toFixed(2)),ts.length);
const by=new Map(); for(const t of ts){ const k=t[0].c.map(v=>Math.round(Math.sqrt(v)*15)).join(','); by.set(k,(by.get(k)??0)+1); } console.log('màu',[...by].sort((a,b)=>b[1]-a[1]).slice(0,26).map(([k,n])=>`${k}:${n}`).join('  '));
const ps=parts(ts).sort((a,b)=>b.length-a.length); console.log('cụm',ps.length); for(const p of ps.slice(0,+(process.argv[3]??40))){ const q=box(p); console.log(p.length+'△',q.lo.map((v,i)=>v.toFixed(2)+'..'+q.hi[i].toFixed(2)).join(' '),'màu',p[0][0].c.map(v=>Math.round(Math.sqrt(v)*15)).join(),p[0][0].mat.slice(0,8), p[0][0].glow.toFixed(2)); }
