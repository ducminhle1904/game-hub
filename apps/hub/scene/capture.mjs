// Chụp ảnh tĩnh của sảnh (hiện trước khi 3D nạp xong, hoặc thay 3D trên máy yếu) từ chính cảnh này.
// Chạy vite trước, rồi ở gốc repo: node apps/hub/scene/capture.mjs http://localhost:5180
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const from = (pkg) => createRequire(new URL(`../../../${pkg}/package.json`, import.meta.url));
const { chromium } = from('games/fishing')('playwright-core');
const sharp = from('packages/assets')('sharp');
const base = process.argv[2] ?? 'http://localhost:5180', out = fileURLToPath(new URL('../images/', import.meta.url));

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const night of [0, 1]) for (const [suffix, width, height] of [['', 2560, 1600], ['-tall', 1080, 1920]]) {
  // giảm chuyển động: cảnh đứng yên ở t = 0, đúng khung đầu tiên người xem thấy
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', colorScheme: night ? 'dark' : 'light' });
  await page.goto(`${base}/apps/hub/dev-sea.html?shot=1&night=${night}`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const png = await page.screenshot(), file = `${out}sea-${night ? 'night' : 'day'}${suffix}.webp`;
  let quality = 90, info;
  do info = await sharp(png).webp({ quality, effort: 6 }).toFile(file); while (info.size > 255 * 1024 && (quality -= 5) > 30);
  console.log(file, `${width}x${height}`, (info.size / 1024).toFixed(0), 'KB, chất lượng', quality);
  await page.close();
}
await browser.close();
