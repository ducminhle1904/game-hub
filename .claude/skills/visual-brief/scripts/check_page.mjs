// Mở trang bằng Chrome chạy nền, báo chỗ hỏng và chụp ảnh để xem.
//   node .claude/skills/visual-brief/scripts/check_page.mjs <trang.html> [--out thư-mục] [--widths 1280,390] [--schemes light,dark]
// Thoát mã 1 khi có chỗ hỏng. Dòng "cuộn" không phải lỗi: hình đó phải vuốt ngang mới thấy hết, tự xem có chấp nhận được không.
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const out = path.resolve(opt('--out', path.join(tmpdir(), 'visual-brief')));
const widths = opt('--widths', '1280,390').split(',').map(Number), schemes = opt('--schemes', 'light,dark').split(',');
const file = args[0] && path.resolve(args[0]);
if (!file || !existsSync(file)) { console.error('Dùng: node check_page.mjs <trang.html> [--out thư-mục] [--widths 1280,390] [--schemes light,dark]'); process.exit(2); }

// Chạy bên trong trang.
function inspect() {
  const found = [], clip = (s) => s.trim().replace(/\s+/g, ' ').slice(0, 50);
  const over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) found.push(`trang rộng hơn màn hình ${over}px`);
  for (const i of document.images) if (!i.naturalWidth) found.push(`ảnh không hiện: ${i.alt || i.src.slice(0, 60)}`);
  for (const u of document.querySelectorAll('use')) if (!document.querySelector(u.getAttribute('href'))) found.push(`thiếu hình mẫu ${u.getAttribute('href')}`);
  for (const s of document.querySelectorAll('svg[viewBox]')) {
    const box = s.getBoundingClientRect();
    if (!box.width) continue;
    const name = clip(s.getAttribute('aria-label') || 'hình chưa đặt tên'), scale = box.width / s.viewBox.baseVal.width;
    const texts = [...s.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => ({ s: clip(t.textContent), b: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * scale }));
    for (const { s: t, b } of texts) if (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1) found.push(`chữ "${t}" bị cắt ở hình: ${name}`);
    const small = texts.filter((t) => t.px < (innerWidth > 800 ? 9 : 6));
    if (small.length) found.push(`${small.length} chữ quá nhỏ, ví dụ "${small[0].s}" ở hình: ${name}`);
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i].b, b = texts[j].b, w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 0 && h > Math.min(a.height, b.height) * 0.35) found.push(`chữ "${texts[i].s}" đè chữ "${texts[j].s}" ở hình: ${name}`);
    }
  }
  const wide = [...document.querySelectorAll('figure')].filter((f) => f.scrollWidth > f.clientWidth + 1).map((f) => `${clip(f.querySelector('svg, img')?.getAttribute('aria-label') || f.textContent)}: thấy ${Math.round(f.clientWidth / f.scrollWidth * 100)}%`);
  return { found: [...new Set(found)], wide };
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
let bad = 0;
for (const width of widths) for (const scheme of schemes) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' }), errors = [];
  page.on('pageerror', (e) => errors.push(`lỗi script: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await page.waitForTimeout(300);
  const { found, wide } = await page.evaluate(inspect), height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = width > 800 ? 1500 : 2200, name = `${path.basename(file, '.html')}-${width}-${scheme}`;
  found.unshift(...errors);
  let n = 0;
  for (let y = 0; y < height; y += step) await page.screenshot({ path: path.join(out, `${name}-${++n}.png`), fullPage: true, clip: { x: 0, y, width, height: Math.min(step, height - y) } });
  bad += found.length;
  console.log(`${width}px ${scheme}: ${found.length ? `HỎNG ${found.length} chỗ` : 'sạch'}, cao ${height}px, ${n} ảnh ${name}-1.png ...`);
  for (const f of found) console.log('  !', f);
  for (const f of wide) console.log('  cuộn', f);
  await page.close();
}
await browser.close();
console.log(`Ảnh ở ${out}`);
process.exit(bad ? 1 : 0);
