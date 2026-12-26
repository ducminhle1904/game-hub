// Sinh icon cài ra màn hình chính: cắt hải đăng trong ảnh tĩnh của sảnh (images/sea-day.webp).
// Chụp lại ảnh tĩnh (scene/capture.mjs) thì chạy lại ở gốc repo: node apps/hub/icons.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire(new URL('../../packages/assets/package.json', import.meta.url))('sharp');
const src = fileURLToPath(new URL('images/sea-day.webp', import.meta.url)), out = fileURLToPath(new URL('../../packages/assets/public/icons/', import.meta.url));

const near = { left: 1598, top: 130, width: 900, height: 900 };
// maskable: Android cắt còn vòng tròn 80% ở giữa, nên lấy rộng hơn cho cả ngọn hải đăng lọt vào trong
const far = { left: 1480, top: 60, width: 1080, height: 1080 };
for (const [name, crop, size] of [['icon-192', near, 192], ['icon-512', near, 512], ['maskable-192', far, 192], ['maskable-512', far, 512], ['apple-touch-icon', near, 180]]) {
  const info = await sharp(src).extract(crop).resize(size).png({ palette: true, quality: 90, effort: 10 }).toFile(`${out}${name}.png`);
  console.log(name, `${size}x${size}`, (info.size / 1024).toFixed(0), 'KB');
}
