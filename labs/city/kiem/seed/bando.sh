cd /private/tmp/city/art/citygen-my
node -e '
import("/private/tmp/city/art/citygen-my/gen.ts").then(async g=>{const bad=[];let n=0,t=Date.now();for(const era of ["medieval","modern","future"])for(const s of [70001,81234,99991,123457]){try{const m=g.generate(era,s,1000);n++;const b=m.buildings.length,l=m.lots.length;console.log(era,s,"nha",b,"duong",m.edges.length,"bieu tuong",(m.marks||[]).length,"ben",(m.piers||[]).length)}catch(e){bad.push([era,s,e.message])}}console.log("sinh duoc",n,"loi",JSON.stringify(bad),(Date.now()-t)+"ms")})'
