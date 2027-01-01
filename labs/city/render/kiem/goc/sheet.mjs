import { createRequire } from 'node:module';
const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp'), O = '/private/tmp/city/render/shots/';
const n = ['1-thanh-pho', '2-khu-pho', '3-con-pho', '4-via-he'], t = []; for (const [i, k] of n.entries()) for (const [j, d] of ['ngay', 'dem'].entries()) t.push({ input: await sharp(`${O}${d}-${k}.png`).resize(960, 540).toBuffer(), left: j * 960, top: i * 540 });
await sharp({ create: { width: 1920, height: 2160, channels: 3, background: '#000' } }).composite(t).jpeg({ quality: 88 }).toFile(O + 'bon-muc-zoom.jpg');
