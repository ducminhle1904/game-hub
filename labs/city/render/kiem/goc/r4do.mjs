import { read, box, parts, lum, mid, frame, THREE } from '/private/tmp/city/render/wt/games/city/tools/xe-luoi.mjs';
const O='objaverse/',P1=O+'8ff2a13f30914932a70c7950cfa58465/m.glb',P2=O+'20f9af9b8a404d5cb022ac6fe87f21f5/m.glb';
const [name,len]=process.argv.slice(2), ts=await read(/Body/.test(name)?P2:P1,new RegExp('/'+name+'/'));
export function straight(ts,front){ const p=ts.flatMap(t=>t.map(q=>q.p)); let best=[1e9,0]; const area=(a)=>{const c=Math.cos(a),s=Math.sin(a);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,,z] of p){const u=c*x+s*z,w=c*z-s*x;x0=Math.min(x0,u);x1=Math.max(x1,u);z0=Math.min(z0,w);z1=Math.max(z1,w);}return [(x1-x0)*(z1-z0),z1-z0>x1-x0];};
 for(let a=0;a<180;a+=.5){const [A,k]=area(a*Math.PI/180);if(k&&A<best[0])best=[A,a];} const m=best[1];for(let a=m-.5;a<=m+.5;a+=.02){const [A,k]=area(a*Math.PI/180);if(k&&A<best[0])best=[A,a];} return best; }
const b0=straight(ts); const a=b0[1]*Math.PI/180,c=Math.cos(a),s=Math.sin(a); for(const t of ts)for(const q of t){const [x,y,z]=q.p;q.p=[c*x+s*z,y,c*z-s*x];}
const g=ts.filter(t=>/glass/i.test(t[0].mat)); let bb=box(ts); const zc=(bb.lo[2]+bb.hi[2])/2, gz=box(g); console.log(name,'góc',b0[1].toFixed(2),'cỡ',bb.d.map(v=>v.toFixed(2)).join(' x '),'kính',gz.lo[2]-zc,gz.hi[2]-zc);
const f=(v)=>v.map(x=>x.toFixed(2)).join(','); frame(ts,+len||bb.d[2],0); console.log('sau khung',f(box(ts).lo),f(box(ts).hi));
for(const p of parts(ts).sort((a,b)=>b.length-a.length)){ const b=box(p); if(Math.hypot(...b.d)<.25&&p.length<30) continue; const c=new Map(); for(const t of p){const q=t[0].c.map(v=>Math.round(v**(1/2.2)*12)*21).join('/');c.set(q,(c.get(q)??0)+1);} console.log(p.length,p[0][0].mat,f(b.lo),'|',f(b.hi),[...c].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([q,n])=>q+'×'+n).join(' ')); }
