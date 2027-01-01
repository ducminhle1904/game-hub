import { read, box, mid } from '__REPO__/games/city/tools/xe-luoi.mjs';
const h0=await read('objaverse/482710cb9b0b4020a852ee709abd6cb9/m.glb'), K=1.5/455; for (const t of h0) for (const q of t) { const [x,y,z]=q.p; q.p=[(y-53-z*0.112)*K,(388-x)*K,(z+560)*K]; }
const at=(f)=>{const L=h0.filter(t=>f(mid(t))); return L.length? box(L):null;}, s=(b)=>b?b.lo.map((v,k)=>`${v.toFixed(2)}..${b.hi[k].toFixed(2)}`).join('  '):'-';
for (let z=0.1; z<2.1; z+=0.1) console.log('z',z.toFixed(1), 'trên bụng', s(at(m=>Math.abs(m[2]-z)<0.05&&m[1]>0.75)));
for (let y=0.05;y<1.1;y+=0.1) console.log('y',y.toFixed(2),'chân trước trái',s(at(m=>Math.abs(m[1]-y)<0.05&&m[2]>0.9&&m[0]>0)),'| sau trái',s(at(m=>Math.abs(m[1]-y)<0.05&&m[2]<0.9&&m[0]>0)),'| trước phải',s(at(m=>Math.abs(m[1]-y)<0.05&&m[2]>0.9&&m[0]<0)));
