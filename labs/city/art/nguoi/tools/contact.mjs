// Ghép nhiều ảnh thành một tấm, có tên. node contact.mjs <ra.png> <cột> <rộng ô> <cao ô> <ảnh...>
import { createRequire } from 'node:module'; import path from 'node:path'; const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const [out, cols, w, h, ...files] = process.argv.slice(2), C = +cols, W = +w, H = +h, items = [];
for (const [i, f] of files.entries()) { const x = (i % C) * W, y = Math.floor(i / C) * (H + 16); items.push({ input: await sharp(f).resize(W, H, { fit: 'contain', background: '#ddd' }).png().toBuffer(), left: x, top: y + 16 }, { input: Buffer.from(`<svg width="${W}" height="16"><text x="3" y="12" font-size="11" font-family="Arial">${path.basename(f, '.png')}</text></svg>`), left: x, top: y }); }
await sharp({ create: { width: C * W, height: Math.ceil(files.length / C) * (H + 16), channels: 3, background: '#fff' } }).composite(items).png().toFile(out);
