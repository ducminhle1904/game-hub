// Cắt đầu từ ảnh giới thiệu của Rocketbox để chọn người. node mat-goc.mjs <ra.png> <tên...>
import { createRequire } from 'node:module'; const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const [out, ...N] = process.argv.slice(2), C = 9, W = 210, H = 230, items = [];
for (const [i, n] of N.entries()) {
  const f = `raw/rocketbox/xem/${n}.png`, { data, info } = await sharp(f).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let top = 1e9, cx = 0, k = 0; const dark = (x, y) => { const j = (y * info.width + x) * 3; return data[j] + data[j + 1] + data[j + 2] < 700; };
  for (let y = 0; y < info.height && top > 1e8; y++) { let c = 0; for (let x = 0; x < info.width; x++) if (dark(x, y)) c++; if (c > 6) top = y; } for (let y = top; y < top + 60; y++) for (let x = 0; x < info.width; x++) if (dark(x, y)) { cx += x; k++; } cx = Math.round(cx / k);
  const l = Math.max(0, cx - 58), x = i % C * W, y = Math.floor(i / C) * H; items.push({ input: await sharp(f).flatten({ background: '#fff' }).extract({ left: l, top: Math.max(0, top - 6), width: 116, height: 116 }).resize(W, 210, { kernel: 'lanczos3' }).png().toBuffer(), left: x, top: y + 18 }, { input: Buffer.from(`<svg width="${W}" height="18"><text x="3" y="13" font-size="12" font-family="Arial">${n}</text></svg>`), left: x, top: y });
}
await sharp({ create: { width: C * W, height: Math.ceil(N.length / C) * H, channels: 3, background: '#fff' } }).composite(items).png().toFile(out);
