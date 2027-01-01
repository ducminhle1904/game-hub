// Tấm ảnh chữ và hình của biển hiệu, vẽ bằng canvas lúc nạp trang: không tải thêm file nào. Tên tiệm đều tự đặt.
import * as THREE from 'three';

export type Shop = 'grocer' | 'books' | 'bakery' | 'cafe' | 'fish' | 'florist' | 'barber' | 'tools' | 'pizza' | 'tailor';
/** chữ, nền biển, màu chữ, mái hiên (hai màu; bỏ trống là không có mái), màu gỗ mặt tiệm */
export const SHOPS: Record<Shop, { name: string; board: number; ink: number; awning?: [number, number]; round?: boolean; wood: number; serif: boolean }> = {
  grocer: { name: 'TẠP HOÁ BỜ ĐÔNG', board: 0x2c5443, ink: 0xf3e7c8, awning: [0x3b6f58, 0xf1ead8], wood: 0x34594a, serif: false },
  books: { name: 'Hiệu Sách Góc Phố', board: 0x22344f, ink: 0xe3bf72, wood: 0x2c4162, serif: true },
  bakery: { name: 'Lò Bánh Sớm Mai', board: 0x6d2f34, ink: 0xf5e4c4, awning: [0x8a3d42, 0x8a3d42], round: true, wood: 0xe6dac0, serif: true },
  cafe: { name: 'CÀ PHÊ BẾN CẢNG', board: 0x1f4a4c, ink: 0xf4ead2, awning: [0x2f6668, 0xefe6d2], wood: 0x27585a, serif: false },
  fish: { name: 'HẢI SẢN MŨI ĐÁ', board: 0xefe9da, ink: 0x23528a, awning: [0x2f649c, 0xf4efe2], wood: 0x3f6f9c, serif: false },
  florist: { name: 'Hoa Bốn Mùa', board: 0x7f9274, ink: 0xfcf7ea, awning: [0xa9b99b, 0xf6f1e4], wood: 0xdfe3d2, serif: true },
  barber: { name: 'TIỆM CẮT TÓC', board: 0x26272b, ink: 0xf2ede0, wood: 0x9c3b34, serif: false },
  tools: { name: 'ĐỒ SẮT & SƠN', board: 0xd09a34, ink: 0x2a2620, awning: [0x4f5a4c, 0x4f5a4c], wood: 0x4a5a48, serif: false },
  pizza: { name: 'PIZZA LÒ GẠCH', board: 0xa8372e, ink: 0xfaf0d8, awning: [0xb8443a, 0xf4ecd9], wood: 0x6b3430, serif: false },
  tailor: { name: 'May Đo & Giặt Là', board: 0x51647a, ink: 0xf4eee0, wood: 0x5f7389, serif: true },
};
export const SHOP_LIST = Object.keys(SHOPS) as Shop[];
/** tên khác của từng loại tiệm: hai tiệm cùng loại gần nhau không trùng tên */
const MORE: Record<Shop, [string, string]> = { grocer: ['TẠP HOÁ CÔ BA', 'RAU QUẢ NGOẠI Ô'], books: ['Sách Cũ & Bản Đồ', 'Nhà Sách Hải Âu'], bakery: ['Bánh Mì Lò Củi', 'Tiệm Bánh Quả Sung'], cafe: ['QUÁN ĂN SỐ BẢY', 'CÀ PHÊ TOA TÀU'], fish: ['TÔM HÙM CẦU TÀU', 'CÁ TƯƠI SÁNG SỚM'], florist: ['Vườn Trên Phố', 'Hoa Cẩm Tú'], barber: ['TÓC & RÂU ANH TƯ', 'SALON MÂY'], tools: ['KIM KHÍ BẮC CẢNG', 'SƠN & GỖ LÃO HẢI'], pizza: ['MÌ Ý NHÀ TA', 'PIZZA GÓC PHỐ'], tailor: ['Giày Da Thủ Công', 'Vải & Cúc Áo'] };
/** biển không phải tiệm: quán rượu, khách sạn, công sở, xưởng. Chữ, nền, màu chữ, có chân */
export const PLATES = { pub1: ['QUÁN MỎ NEO', 0x22382e, 0xe8c878, 1], pub2: ['QUÁN CÁ VOI XANH', 0x1f2f49, 0xf0dcae, 1], pub3: ['QUÁN BA THÙNG GỖ', 0x5a2326, 0xf2d9a0, 1], inn1: ['KHÁCH SẠN BẾN CẢNG', 0x7a2a2c, 0xf7e4bc, 1], inn2: ['NHÀ TRỌ GIÓ BẤC', 0x25406a, 0xf5ead0, 1], school: ['TRƯỜNG HỌC', 0xe6dcc6, 0x3a3f46, 1], hospital: ['BỆNH VIỆN', 0xf0efe9, 0x1f4f7a, 0], police: ['CẢNH SÁT', 0x223a66, 0xf2eedf, 0], fire: ['CỨU HOẢ', 0x9c2a22, 0xf7ead0, 0], hall: ['TOÀ THỊ CHÍNH', 0xe2d8c4, 0x4a4238, 1], market: ['CHỢ TRUNG TÂM', 0x2c5443, 0xf3e2b4, 0], depot: ['KHO & BẾN XE', 0x3e4a55, 0xf0e6d0, 0], mill: ['XƯỞNG DỆT PHƯƠNG BẮC', 0x8a4a3a, 0xf3e6cc, 0], mill2: ['CƠ KHÍ CẢNG ĐÔNG', 0x4a5560, 0xefe3c8, 0], work1: ['SỬA XE', 0x2d5a72, 0xf6ecd4, 0], work2: ['XƯỞNG MỘC', 0x7c5a34, 0xf8ecd0, 0], work3: ['HÀN & TIỆN', 0x7a3a2c, 0xf5e6c8, 0], station: ['GA TRUNG TÂM', 0xded4bf, 0x3f3a34, 1], bank: ['NGÂN HÀNG BẾN CŨ', 0xd9cfba, 0x4a3f2c, 1], worship: ['NHÀ THỜ', 0xf0ebe0, 0x3a3f46, 1] } satisfies Record<string, [string, number, number, 0 | 1]>;
export type Plate = keyof typeof PLATES; const PL = Object.keys(PLATES) as Plate[];
/** hàng chữ riêng của từng nhà bắt đầu từ `NAMED`; ô cuối là biển của mặt bằng trống */ export const SLOTS = 96, VACANT = SLOTS - 1; const NAMED = 1024, NX = 2048, NY = 2560, RW = 512, RH = 64, MENU = [['HÔM NAY', 'Súp nghêu', 'Bánh mì tôm hùm'], ['MỞ CỬA', '7 giờ – 21 giờ', 'mời vào'], ['GIẢM GIÁ', 'cả tuần này', 'mua hai tặng một'], ['CÀ PHÊ', 'Bánh táo nóng', 'Sô cô la']];
export type Box = [u0: number, v0: number, u1: number, v1: number];
const box = (x: number, y: number, w: number, h: number): Box => [(x + 1) / NX, 1 - (y + h - 1) / NY, (x + w - 1) / NX, 1 - (y + 1) / NY], strip = (i: number): [number, number] => [(i % 4) * RW, Math.floor(i / 4) * RH];
/** ô trên tấm ảnh: biển dài 8 : 1, hình tròn treo ngang, bảng phấn, chữ số */
const slot = (i: number): [number, number] => [(i % 4) * RW, NAMED + Math.floor(i / 4) * RH]; export const slotAt = (i: number): Box => box(...slot(i), RW, RH);
/** `v` từ 100 là ô riêng của nhà đó */ export const signAt = (s: Shop, v = 0): Box => (v >= 100 ? slotAt(v - 100) : box(...strip(SHOP_LIST.indexOf(s) + v * 10), RW, RH));
export const plateAt = (s: Plate): Box => box(...strip(30 + PL.indexOf(s)), RW, RH);
export const iconAt = (s: Shop): Box => box(SHOP_LIST.indexOf(s) * 100, 840, 100, 100);
export const menuAt = (i: number): Box => box(1024 + (i % 4) * 120, 840, 120, 170);
export const digitAt = (n: number): Box => box(1510 + n * 40, 840, 40, 56);

const css = (h: number) => `#${h.toString(16).padStart(6, '0')}`;
/** hình đơn giản trong khung 100 x 100 */
const ICON: Record<Shop, (c: CanvasRenderingContext2D) => void> = {
  grocer: (c) => { c.beginPath(); c.arc(42, 58, 17, 0, 7); c.arc(60, 58, 17, 0, 7); c.fill(); c.fillRect(48, 28, 5, 16); c.beginPath(); c.ellipse(63, 32, 12, 6, -0.5, 0, 7); c.fill(); },
  books: (c) => { c.beginPath(); c.moveTo(50, 36); c.quadraticCurveTo(36, 26, 20, 32); c.lineTo(20, 70); c.quadraticCurveTo(36, 64, 50, 74); c.quadraticCurveTo(64, 64, 80, 70); c.lineTo(80, 32); c.quadraticCurveTo(64, 26, 50, 36); c.fill(); c.clearRect(48.5, 38, 3, 33); },
  bakery: (c) => { c.beginPath(); c.ellipse(50, 54, 31, 17, 0, 0, 7); c.fill(); c.lineWidth = 4; c.globalCompositeOperation = 'destination-out'; for (const x of [34, 48, 62]) { c.beginPath(); c.moveTo(x, 44); c.lineTo(x + 7, 60); c.stroke(); } },
  cafe: (c) => { c.fillRect(28, 44, 36, 24); c.beginPath(); c.arc(46, 66, 18, 0, 3.15); c.fill(); c.lineWidth = 5; c.beginPath(); c.arc(66, 55, 8, -1.5, 1.6); c.stroke(); for (const x of [38, 50]) { c.beginPath(); c.moveTo(x, 38); c.quadraticCurveTo(x + 6, 31, x, 24); c.stroke(); } },
  fish: (c) => { c.beginPath(); c.ellipse(46, 50, 25, 13, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(66, 50); c.lineTo(84, 36); c.lineTo(84, 64); c.fill(); c.clearRect(30, 45, 5, 5); },
  florist: (c) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; c.beginPath(); c.arc(50 + Math.cos(a) * 15, 42 + Math.sin(a) * 15, 9.5, 0, 7); c.fill(); } c.fillRect(48, 60, 4, 24); },
  barber: (c) => { c.lineWidth = 5; c.beginPath(); c.moveTo(34, 24); c.lineTo(62, 66); c.moveTo(66, 24); c.lineTo(38, 66); c.stroke(); for (const x of [33, 67]) { c.beginPath(); c.arc(x, 73, 8, 0, 7); c.stroke(); } },
  tools: (c) => { c.save(); c.translate(50, 50); c.rotate(0.7); c.fillRect(-4, -14, 8, 44); c.fillRect(-19, -28, 38, 15); c.restore(); },
  pizza: (c) => { c.beginPath(); c.moveTo(50, 82); c.lineTo(22, 32); c.quadraticCurveTo(50, 18, 78, 32); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[42, 42], [58, 44], [50, 58]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } },
  tailor: (c) => { c.beginPath(); c.moveTo(36, 26); c.lineTo(64, 26); c.lineTo(84, 42); c.lineTo(74, 54); c.lineTo(66, 48); c.lineTo(66, 78); c.lineTo(34, 78); c.lineTo(34, 48); c.lineTo(26, 54); c.lineTo(16, 42); c.fill(); },
};
/** một biển: nền, màu chữ, chữ có chân hay không */ export type Look = [board: number, ink: number, serif: boolean];
/** `k`: 1 là cỡ đủ, 0,5 cho máy yếu */
export function signTexture(k = 1): { map: THREE.CanvasTexture; /** viết tên một nơi lên ô `i`: loại chữ nhỏ, tên chữ lớn */ name(i: number, loai: string, bien: string, look: Look): void } {
  const cv = document.createElement('canvas'), tmp = document.createElement('canvas'), c = cv.getContext('2d')!, t = tmp.getContext('2d')!; cv.width = NX * k; cv.height = NY * k; c.scale(k, k); tmp.width = tmp.height = 100; c.textAlign = 'center'; c.textBaseline = 'middle';
  const plate = (i: number, name: string, board: number, ink: number, serif: boolean) => { const [x, y] = strip(i); c.fillStyle = css(board); c.fillRect(x, y, RW, RH); c.strokeStyle = c.fillStyle = css(ink); c.lineWidth = 2; c.strokeRect(x + 6, y + 6, RW - 12, RH - 12); let size = 42; do c.font = `${serif ? '700' : '800'} ${size}px ${serif ? 'Georgia, "Times New Roman", serif' : '"Avenir Next Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif'}`; while (c.measureText(name).width > RW - 60 && size-- > 16); c.fillText(name, x + RW / 2, y + RH / 2 + 2); };
  SHOP_LIST.forEach((s, i) => {
    const o = SHOPS[s]; [o.name, ...MORE[s]].forEach((n, v) => plate(i + v * 10, n, o.board, o.ink, o.serif));
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, 100, 100); t.fillStyle = t.strokeStyle = css(o.ink); ICON[s](t); c.fillStyle = css(o.board); c.fillRect(i * 100, 840, 100, 100); c.strokeStyle = css(o.ink); c.strokeRect(i * 100 + 5, 845, 90, 90); c.drawImage(tmp, i * 100, 840);
  });
  PL.forEach((p, i) => { const [n, b, k, f] = PLATES[p]; plate(30 + i, n, b, k, !!f); });
  c.save(); c.translate(1024, 840); c.scale(0.5, 0.5); MENU.forEach(([a, b, d], i) => { const x = i * 240; c.fillStyle = '#23282a'; c.fillRect(x, 0, 240, 340); c.fillStyle = ['#f0c35c', '#f2ede0', '#e98a72', '#9fd0c4'][i]; c.font = '700 42px Georgia, serif'; c.fillText(a, x + 120, 70); c.fillStyle = '#e9e4d6'; c.font = 'italic 32px Georgia, serif'; c.fillText(b, x + 120, 150); c.font = 'italic 26px Georgia, serif'; c.fillText(d, x + 120, 210); c.fillRect(x + 60, 106, 120, 3); c.fillRect(x + 80, 260, 80, 3); }); c.restore();
  for (let i = 0; i < 10; i++) { const x = 1510 + i * 40; c.fillStyle = '#24323c'; c.fillRect(x, 840, 40, 56); c.fillStyle = '#f0e2bc'; c.font = '700 44px Georgia, serif'; c.fillText(`${i}`, x + 20, 870); }
  const out = new THREE.CanvasTexture(cv); out.colorSpace = THREE.SRGBColorSpace; out.anisotropy = 8;
  const font = (size: number, serif: boolean) => `${serif ? '700' : '800'} ${size}px ${serif ? 'Georgia, "Times New Roman", serif' : '"Avenir Next Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif'}`, up = (s: string) => s.toLocaleUpperCase('vi');
  return { map: out, name(i, loai, bien, [board, ink, serif]) {
    const [x, y] = slot(i), a = up(loai), b = serif ? bien.charAt(0).toLocaleUpperCase('vi') + bien.slice(1) : up(bien); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = css(board); c.fillRect(x, y, RW, RH); c.strokeStyle = c.fillStyle = css(ink); c.lineWidth = 2; c.strokeRect(x + 6, y + 6, RW - 12, RH - 12);
    let big = 42, wa = 0, wb = 0; do { c.font = font(Math.round(big * 0.64), serif); wa = a ? c.measureText(a).width + 14 : 0; c.font = font(big, serif); wb = c.measureText(b).width; } while (wa + wb > RW - 36 && big-- > 18);
    const x0 = x + (RW - wa - wb) / 2; c.fillText(b, x0 + wa, y + RH / 2 + 2); if (a) { c.globalAlpha = 0.86; c.font = font(Math.round(big * 0.64), serif); c.fillText(a, x0, y + RH / 2 + 2 + big * 0.1); c.globalAlpha = 1; } out.needsUpdate = true;
  } };
}
