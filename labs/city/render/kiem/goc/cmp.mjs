import { createRequire } from 'node:module';
const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const W='/tmp/cityspike/soi2/wk', S='/private/tmp/city/render/shots';
const T=[[`${S}/dem-1-thanh-pho.png`,`${W}/wk-dem-z0/high/wk-dem-z0.png`],[`${S}/dem-3-con-pho.png`,`${W}/wk-dem-z66/high/wk-dem-z66.png`],[`${S}/ngay-3-con-pho.png`,`${W}/wk-z66/high/wk-z66.png`]];
const comp=[]; for (const [y,r] of T.entries()) for (const [x,f] of r.entries()) comp.push({input:await sharp(f).resize(760,428,{fit:'fill'}).png().toBuffer(),left:x*764,top:y*432});
await sharp({create:{width:1524,height:1292,channels:3,background:'#111'}}).composite(comp).jpeg({quality:88}).toFile('/tmp/cityspike/cmp.jpg');
