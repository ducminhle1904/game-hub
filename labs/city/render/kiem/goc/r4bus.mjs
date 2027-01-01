import { read, box, parts, mid, frame, each, lum } from '/private/tmp/city/render/wt/games/city/tools/xe-luoi.mjs';
const O='objaverse/',P1=O+'8ff2a13f30914932a70c7950cfa58465/m.glb',P2=O+'20f9af9b8a404d5cb022ac6fe87f21f5/m.glb',f=(v)=>v.map(x=>x.toFixed(2)).join(',');
const bus=frame(await read(P1,/\/citybus\//),10.7,2,0); each(bus,q=>{q.p[1]*=1.08;}); console.log('BUS',f(box(bus).lo),f(box(bus).hi));
for(const p of parts(bus)){const b=box(p); if(p.length===720||p.length===432||p.length===5055||p.length===84||p.length===56) console.log(p.length,f(b.lo),f(b.hi));}
for(const m of ['glass','glass_0','optics','decals']){ for(const p of parts(bus.filter(t=>t[0].mat.toLowerCase().endsWith(m)))){const b=box(p);if(p.length>1)console.log(m,p.length,f(b.lo),'|',f(b.hi),p[0][0].c.map(v=>v.toFixed(2)).join('/'));} }
// sườn: ở từng độ cao và quãng z, màu gì
const side=bus.filter(t=>t[0].mat==='citybus'&&mid(t)[0]>.9), g=new Map(); for(const t of side){const y=Math.round(mid(t)[1]*5)/5,l=t[0].c; const k=y.toFixed(1); const e=g.get(k)??g.set(k,[]).get(k); e.push(l);} for(const [k,L] of [...g].sort()) console.log('y',k,L.length,[0,1,2].map(i=>(L.reduce((a,c)=>a+c[i],0)/L.length).toFixed(2)).join('/'));
const pk=frame(await read(P2,/Pickup Body/),5.6,0,0.0); const b=box(pk); console.log('PICKUP',f(b.lo),f(b.hi)); // hốc bánh: chỗ thấp nhất của sườn theo z
const low=new Map(); each(pk,q=>{ if(Math.abs(q.p[0])>.86*1.08*.95){const z=Math.round(q.p[2]*5)/5; low.set(z,Math.min(low.get(z)??9,q.p[1]));}}); console.log([...low].sort((a,b)=>a[0]-b[0]).map(([z,y])=>z.toFixed(1)+':'+y.toFixed(2)).join(' '));
for(const p of parts(pk.filter(t=>t[0].mat.startsWith('Optics')))){const b=box(p);if(p.length>1)console.log('optics',p.length,f(b.lo),'|',f(b.hi),p[0][0].c.map(v=>v.toFixed(2)).join('/'));}
