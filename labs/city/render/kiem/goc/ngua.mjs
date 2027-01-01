import { read, box, mid, lum, faceN } from '__REPO__/games/city/tools/xe-luoi.mjs';
const ts = await read('objaverse/482710cb9b0b4020a852ee709abd6cb9/m.glb'); console.log(ts.length, box(ts)); const b = box(ts);
for (const ax of [0,1,2]) for (let i=0;i<8;i++) { const lo=b.lo[ax]+b.d[ax]*i/8, hi=lo+b.d[ax]/8, L=ts.filter(t=>{const m=mid(t)[ax];return m>=lo&&m<hi}); if(!L.length) continue; const q=box(L); console.log('xyz'[ax], i, L.length, 'rộng', q.lo.map((v,k)=>`${v.toFixed(0)}..${q.hi[k].toFixed(0)}`).join(' '), 'sáng', (L.reduce((a,t)=>a+lum(t[0].c),0)/L.length).toFixed(3)); }
