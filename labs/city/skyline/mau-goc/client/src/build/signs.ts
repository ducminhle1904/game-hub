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
const N = 1024, ROW = 96, MENU = [['HÔM NAY', 'Súp nghêu', 'Bánh mì tôm hùm'], ['MỞ CỬA', '7 giờ – 21 giờ', 'mời vào'], ['GIẢM GIÁ', 'cả tuần này', 'mua hai tặng một'], ['CÀ PHÊ', 'Bánh táo nóng', 'Sô cô la']];
type Box = [u0: number, v0: number, u1: number, v1: number];
const box = (x: number, y: number, w: number, h: number): Box => [(x + 1) / N, 1 - (y + h - 1) / N, (x + w - 1) / N, 1 - (y + 1) / N];
/** ô trên tấm ảnh: biển dài, hình tròn treo ngang, bảng phấn */
export const signAt = (s: Shop): Box => { const i = SHOP_LIST.indexOf(s); return box((i % 2) * 512, Math.floor(i / 2) * ROW, 512, ROW); };
export const iconAt = (s: Shop): Box => box(SHOP_LIST.indexOf(s) * 100, 484, 100, 100);
export const menuAt = (i: number): Box => box((i % 4) * 240, 590, 240, 340);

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
export function signTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'), tmp = document.createElement('canvas'), c = cv.getContext('2d')!, t = tmp.getContext('2d')!; cv.width = cv.height = N; tmp.width = tmp.height = 100; c.textAlign = 'center'; c.textBaseline = 'middle';
  SHOP_LIST.forEach((s, i) => {
    const o = SHOPS[s], x = (i % 2) * 512, y = Math.floor(i / 2) * ROW; c.fillStyle = css(o.board); c.fillRect(x, y, 512, ROW); c.strokeStyle = c.fillStyle = css(o.ink); c.lineWidth = 2.5; c.strokeRect(x + 9, y + 9, 494, ROW - 18);
    let size = 62; do c.font = `${o.serif ? 'italic 700' : '800'} ${size}px ${o.serif ? 'Georgia, "Times New Roman", serif' : '"Avenir Next Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif'}`; while (c.measureText(o.name).width > 440 && size-- > 20); c.fillText(o.name, x + 256, y + ROW / 2 + 3);
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, 100, 100); t.fillStyle = t.strokeStyle = css(o.ink); ICON[s](t); c.fillStyle = css(o.board); c.fillRect(i * 100, 484, 100, 100); c.strokeRect(i * 100 + 5, 489, 90, 90); c.drawImage(tmp, i * 100, 484);
  });
  MENU.forEach(([a, b, d], i) => { const x = i * 240; c.fillStyle = '#23282a'; c.fillRect(x, 590, 240, 340); c.fillStyle = ['#f0c35c', '#f2ede0', '#e98a72', '#9fd0c4'][i]; c.font = '700 42px Georgia, serif'; c.fillText(a, x + 120, 660); c.fillStyle = '#e9e4d6'; c.font = 'italic 32px Georgia, serif'; c.fillText(b, x + 120, 740); c.font = 'italic 26px Georgia, serif'; c.fillText(d, x + 120, 800); c.fillRect(x + 60, 696, 120, 3); c.fillRect(x + 80, 850, 80, 3); });
  const out = new THREE.CanvasTexture(cv); out.colorSpace = THREE.SRGBColorSpace; out.anisotropy = 8; return out;
}
