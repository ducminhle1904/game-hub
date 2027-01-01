import { createRequire } from 'node:module'; import fs from 'node:fs';
const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const S='/private/tmp/city/render/shots', R='/tmp/cityspike/soi2/rs', comp=[]; let y=0;
for (const z of ['1-thanh-pho','2-khu-pho','3-con-pho','4-via-he']) { for (const [x,t] of ['ngay','dem'].entries()) { const n=`${t}-${z}`, f=`${R}/${n}/high/${n}.png`, a=await sharp(f).resize(640,360).removeAlpha().raw().toBuffer(), b=await sharp(`${S}/${n}.png`).resize(640,360).removeAlpha().raw().toBuffer(); let d=0; for(let i=0;i<a.length;i++) d+=Math.abs(a[i]-b[i]); console.log(n,'lệch trung bình với ảnh cũ',(d/a.length).toFixed(2)); fs.copyFileSync(f,`${S}/${n}.png`); comp.push({input:await sharp(f).resize(960,540).png().toBuffer(),left:x*960,top:y}); } y+=540; }
await sharp({create:{width:1920,height:2160,channels:3,background:'#111'}}).composite(comp).jpeg({quality:88}).toFile(`${S}/bon-muc-zoom.jpg`);
