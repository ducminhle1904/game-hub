// Vẽ tấm ảnh dán của xe cho `looks=c`: chữ, biển số, vân đèn, ghế sau kính, bụi. Dùng (ở gốc repo): node games/city/tools/xe-anh.mjs -> assets/xe/c.webp
// Tự vẽ bằng SVG, không lấy ảnh của ai. Ô chữ ở nửa trên trùng với CELL trong bake-xe.mjs; bốn ô vuông 256 ở nửa dưới lặp theo vị trí, xem render/fleet.ts.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const ROOT = path.resolve(import.meta.dirname, '../../..'), sharp = createRequire(path.join(ROOT, 'packages/assets/package.json'))('sharp'), OUT = path.join(ROOT, 'games/city/assets/xe/c.webp');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const text = (x, y, w, h, s, fill, size, more = '') => `<text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" font-size="${size}" font-family="Arial, Helvetica" font-weight="800" text-anchor="middle" fill="${fill}" ${more}>${s}</text>`, box = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
let svg = ''; // nền chữ để trong suốt, xe hiện màu sơn của nó
// biển số: nền trắng, viền và dải màu, hai bu lông. Số do shader ghép từ hàng ký tự bên dưới, mỗi xe một biển
svg += box(0, 0, 256, 128, '#eef1f4') + box(4, 4, 248, 120, 'none', 'rx="12" stroke="#24406b" stroke-width="5"') + box(10, 10, 236, 22, '#c9d8ec') + '<circle cx="60" cy="21" r="5" fill="#8a8f96"/><circle cx="196" cy="21" r="5" fill="#8a8f96"/>';
svg += box(256, 0, 256, 96, '#fff3cf') + text(256, 0, 256, 96, 'TAXI', '#191a1d', 74);
svg += text(512, 0, 384, 96, 'CẢNH SÁT', '#16181c', 66) + box(512, 90, 384, 5, '#1c49c8');
svg += text(0, 128, 512, 128, 'CẤP CỨU', '#fff', 100);
svg += text(512, 128, 512, 96, 'TRƯỜNG HỌC', '#f5b41a', 70) + text(512, 224, 256, 128, 'DỪNG', '#fff', 84);
svg += text(0, 256, 512, 96, 'CỨU HOẢ', '#fff', 88) + text(0, 352, 384, 96, 'CỨU HỘ', '#fff', 84) + box(512, 352, 512, 64, '#14161a') + text(512, 352, 512, 64, '14 BẾN CẢNG', '#ffb02e', 52);
// ký tự biển số: 10 số rồi 18 chữ, mỗi ô 36 x 60 ở hàng y = 450
[...'0123456789ABCDEFGHJKLMNPRSTV'].forEach((c, i) => { svg += text(i * 36, 450, 36, 60, c, '#1d2f55', 46); });
// ô lặp, xám quanh 0,5: vân đèn (0,512), ghế sau kính (256,512), bụi sơn (512,512), lốp và nhựa (768,512)
const at = (x, body) => `<svg x="${x}" y="512" width="256" height="256" viewBox="0 0 256 256">${body}</svg>`; let a = box(0, 0, 256, 256, '#777');
for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) a += `<rect x="${x * 16 + 1}" y="${y * 32 + 1}" width="14" height="30" rx="4" fill="#fff" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/><rect x="${x * 16 + 5}" y="${y * 32 + 4}" width="3" height="22" fill="#fff" opacity=".7"/>`; svg += at(0, a);
a = '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6a74"/><stop offset=".5" stop-color="#38444d"/><stop offset="1" stop-color="#1a2026"/></linearGradient></defs>' + box(0, 0, 256, 256, 'url(#g)'); for (const x of [24, 152]) a += `<rect x="${x}" y="120" width="82" height="150" rx="22" fill="#0e1216"/><rect x="${x + 20}" y="76" width="42" height="42" rx="14" fill="#0e1216"/><rect x="${x + 6}" y="128" width="70" height="8" rx="4" fill="#47525b" opacity=".6"/>`; svg += at(256, a);
a = box(0, 0, 256, 256, '#7f7f7f'); for (let i = 0; i < 700; i++) { const x = rnd() * 256, y = rnd() * 256, r = 0.6 + rnd() * 2.6; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) if (x + dx > -8 && x + dx < 264 && y + dy > -8 && y + dy < 264) a += `<circle cx="${(x + dx).toFixed(1)}" cy="${(y + dy).toFixed(1)}" r="${r.toFixed(1)}" fill="${rnd() < 0.5 ? '#5c5c5c' : '#a2a2a2'}" opacity=".35"/>`; } svg += at(512, a);
a = box(0, 0, 256, 256, '#808080'); for (let i = 0; i < 16; i++) a += box(0, i * 16, 256, 5, '#4c4c4c') + box((i % 2) * 64 + 20, i * 16 + 5, 10, 11, '#585858') + box((i % 2) * 64 + 148, i * 16 + 5, 10, 11, '#585858'); svg += at(768, a);
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${svg}</svg>`)).extract({ left: 0, top: 0, width: 1024, height: 768 }).webp({ quality: 88 }).toFile(OUT); console.log(OUT, fs.statSync(OUT).size, 'byte');
