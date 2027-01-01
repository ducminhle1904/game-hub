import { read, box, frame, parts, mid, faceN, lum, areaOf } from '__REPO__/games/city/tools/xe-luoi.mjs';
const O='objaverse/', f=(v)=>v.map(x=>x.toFixed(2)).join(',');
let ts=frame(await read(O+'fcc1aed5629849e6bc6d01bd1ca3c7e6/m.glb'),6.4,2,0);
const big=parts(ts).filter(p=>{const b=box(p); return p.length>2000 && b.hi[2]<1});
for(const p of big){ const m=new Map(); for(const t of p){ const x=mid(t); if(x[1]<1.1||x[1]>2.1) continue; if(!(x[2]<-2.9||Math.abs(x[0])>1.1)) continue; const k=t[0].c.map(v=>Math.round(Math.sqrt(v)*15)).join(); (m.get(k)??m.set(k,[]).get(k)).push(t);} for(const [k,v] of [...m].sort((a,b)=>b[1].length-a[1].length).slice(0,16)){ const b=box(v); console.log('thân',k,v.length,'S',v.reduce((a,t)=>a+areaOf(t),0).toFixed(3),f(b.lo),f(b.hi),'lum',lum(v[0][0].c).toFixed(3)); } }
for(const p of parts(ts)){ const b=box(p); if(p.length<2000&&b.hi[2]<.7&&Math.hypot(...b.d)>.6) console.log('cụm',p.length,f(b.lo),f(b.hi),p[0][0].c.map(v=>Math.round(Math.sqrt(v)*15)).join()); }
ts=frame(await read(O+'a959ee8ce17d434f9fdbc93cad199a21/m.glb'),10.6,0,0);
for(const p of parts(ts)){ const b=box(p); if((b.lo[0]>1&&b.lo[2]>3&&b.lo[1]>.9&&b.hi[1]<1.8)||(b.lo[1]>2.3&&Math.abs(b.lo[2])>3.7&&b.d[0]>.3)) console.log('buýt',p.length,f(b.lo),f(b.hi),p[0][0].c.map(v=>Math.round(Math.sqrt(v)*15)).join()); }
const pan=ts.filter(t=>Math.abs(faceN(t).z)>.7&&mid(t)[1]>2.4&&Math.abs(mid(t)[0])<.45&&lum(t[0].c)<.03&&Math.abs(mid(t)[2])>3.8); for(const s of [1,-1]){ const v=pan.filter(t=>mid(t)[2]*s>0&&areaOf(t)>.005); if(v.length){const b=box(v); console.log('bảng',s,v.length,f(b.lo),f(b.hi));} }
