// Ghép ngang/lưới ảnh cùng cỡ: node ghep.mjs <ra.png> <số cột> <ảnh...>
import { createRequire } from 'node:module'; const req = createRequire('__REPO__/packages/assets/package.json'), sharp = (await import(req.resolve('sharp'))).default; const [out, n, ...f] = process.argv.slice(2), m = await sharp(f[0]).metadata(), c = +n, r = Math.ceil(f.length / c);
await sharp({ create: { width: m.width * c, height: m.height * r, channels: 3, background: '#888' } }).composite(f.map((input, i) => ({ input, left: (i % c) * m.width, top: Math.floor(i / c) * m.height }))).png().toFile(out);
