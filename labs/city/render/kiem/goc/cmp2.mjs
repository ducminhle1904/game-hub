import { createRequire } from 'node:module';
const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const F=['/private/tmp/city/render/shots/ngay-3-con-pho.png','/tmp/cityspike/soi2/cost/d2-n3000-z0.66/high/d2-n3000-z0.66.png','/tmp/cityspike/soi2/chuan/hd-z0.66/high/hd-z0.66.png','/tmp/cityspike/soi2/wk/wk-z66/high/wk-z66.png'];
const comp=[]; for (const [i,f] of F.entries()) { const m=await sharp(f).metadata(); console.log(f,m.width,m.height); comp.push({input:await sharp(f).resize(1280,720,{fit:'fill'}).extract({left:740,top:40,width:540,height:360}).png().toBuffer(),left:(i%2)*544,top:(i>>1)*364}); }
await sharp({create:{width:1084,height:724,channels:3,background:'#111'}}).composite(comp).png().toFile('/tmp/cityspike/cmp2.png');
