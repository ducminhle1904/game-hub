// Chụp lại tấm ảnh giao diện: mở dev-pics.html bằng Chrome rồi ghi public/icons/dungeon.webp và dungeon-faces.webp.
// Cần Vite đang chạy. Dùng: node tools/pics.mjs [địa chỉ, mặc định http://localhost:5180]
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright-core';

const sharp = createRequire(path.resolve(import.meta.dirname, '../../../packages/assets/package.json'))('sharp');
const file = path.resolve(import.meta.dirname, '../../../packages/assets/public/icons/dungeon.webp');
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`${process.argv[2] ?? 'http://localhost:5180'}/games/dungeon/dev-pics.html`);
  await page.waitForFunction(() => window.__pics, null, { timeout: 60000 });
  const write = async (name, to) => {
    const url = await page.evaluate((k) => window[k].toDataURL('image/png'), name);
    const { size, width, height } = await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality: 85, alphaQuality: 90 }).toFile(to);
    console.log(`${path.basename(to)} ${width}×${height}, ${(size / 1024).toFixed(0)} KB`);
  };
  await write('__pics', file);
  await write('__faces', file.replace('.webp', '-faces.webp'));
} finally {
  await browser.close();
}
