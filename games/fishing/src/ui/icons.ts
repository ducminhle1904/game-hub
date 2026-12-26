// Biểu tượng vẽ tay bằng SVG; nét mực, hơi lệch cho có chất thủ công.
import type { SpeciesId } from '../contracts.ts';

const svg = (body: string, box = '0 0 24 24', cls = 'ic') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
const line = 'fill="none" stroke="#17393F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ink = 'stroke="#17393F" stroke-width="1.6" stroke-linejoin="round"';

export const ICON = {
  coin: svg(`<circle cx="12" cy="12" r="9.5" fill="#FFB938" ${ink}/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#17393F" stroke-width="1"/><rect x="9.3" y="9.3" width="5.4" height="5.4" rx=".6" fill="#FFF4DC" ${ink}/>`),
  bucket: svg(`<path d="M5 9l2 12h10l2-12z" fill="#1F7A7D" ${ink}/><path d="M5 9c0-9 14-9 14 0" ${line}/><path d="M4 9h16M6.6 16h10.8" ${line}/>`),
  hook: svg(`<path d="M14 3v12c0 7-10 7-9 0l3 3" ${line}/><circle cx="14" cy="3.5" r="1.8" fill="#FFF4DC" ${ink}/>`),
  worm: svg(`<path d="M4 17c2-7 6 2 9-3s2-8 7-8" fill="none" stroke="#17393F" stroke-width="6" stroke-linecap="round"/><path d="M4 17c2-7 6 2 9-3s2-8 7-8" fill="none" stroke="#EE8A6A" stroke-width="3.2" stroke-linecap="round"/><circle cx="19.5" cy="6" r=".9" fill="#17393F"/>`),
  shrimp: svg(`<path d="M20 8C12 2 3 8 5 15c1 4 6 6 9 4l-2-3c-3 1-4-3-1-4 3-2 6 0 8 1z" fill="#EE5B3A" ${ink}/><path d="M19 8l3-4M17 7l1-5M9 8l2 4M6 11l4 2" ${line} stroke-width="1.2"/><circle cx="17.5" cy="10" r="1" fill="#17393F"/>`),
  lure: svg(`<circle cx="12" cy="3.5" r="2" fill="#FFF4DC" ${ink}/><path d="M12 5.5c6 3 5 9 0 11-5-2-6-8 0-11z" fill="#FFB938" ${ink}/><path d="M10 9.5q2-2 4 0" fill="none" stroke="#FFF4DC" stroke-width="1.4"/><path d="M12 16.5v5M12 21c-1 2-5 1-5-2M12 21c1 2 5 1 5-2" ${line} stroke-width="1.6"/>`),
  mouse: svg(`<rect x="5" y="2" width="14" height="20" rx="7" fill="#FFF4DC" ${ink}/><path d="M12 2a7 7 0 00-7 7v2h7z" fill="#EE5B3A" ${ink}/><path d="M12 11h7" ${line}/>`),
  mouseUp: svg(`<rect x="5" y="2" width="14" height="20" rx="7" fill="#FFF4DC" ${ink}/><path d="M5 11h14M12 2v9" ${line}/><path d="M3 3L21 21" stroke="#EE5B3A" stroke-width="3" stroke-linecap="round"/>`),
  down: svg(`<path d="M9 3h6v10h5l-8 9-8-9h5z" fill="#FFB938" ${ink}/>`),
  left: svg(`<path d="M21 9H11V4l-9 8 9 8v-5h10z" fill="#FFB938" ${ink}/>`),
  right: svg(`<path d="M3 9h10V4l9 8-9 8v-5H3z" fill="#FFB938" ${ink}/>`),
  warn: svg(`<path d="M12 3L22 21H2z" fill="#FFB938" ${ink}/><path d="M12 9v5M12 17.5v.3" ${line} stroke-width="2.6"/>`),
  spinner: svg(`<circle cx="12" cy="3" r="1.8" fill="#FFF4DC" ${ink}/><path d="M12 5v13" ${line}/><path d="M12.5 7c7 1 8 8 1 10z" fill="#C7D5D6" ${ink}/><circle cx="12" cy="11" r="2" fill="#EE5B3A" ${ink}/><path d="M12 18v3M12 21c-3 1-5-1-5-3M12 21c3 1 5-1 5-3" ${line} stroke-width="1.6"/>`),
  glow: svg(`<path d="M12 1v3M3 5l2.5 2M21 5l-2.5 2M2 13h3M22 13h-3" ${line} stroke="#FFB938"/><ellipse cx="12" cy="13" rx="5" ry="7" fill="#B9F2C4" ${ink}/><path d="M8 11h8M8 15h8" stroke="#1F7A7D" stroke-width="1.4"/><circle cx="12" cy="4.8" r="1.4" fill="#17393F"/>`),
  sun: svg(`<circle cx="12" cy="12" r="5" fill="#FFB938" ${ink}/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" ${line}/>`),
  moon: svg(`<path d="M15 3a9.5 9.5 0 100 18 8 8 0 010-18z" fill="#FFF4DC" ${ink}/>`),
  cloud: svg(`<path d="M6 18a4 4 0 010-8 6 6 0 0111-1 4.5 4.5 0 011 9z" fill="#C7D5D6" ${ink}/>`),
  rain: svg(`<path d="M6 14a4 4 0 010-8 6 6 0 0111-1 4.5 4.5 0 011 9z" fill="#C7D5D6" ${ink}/><path d="M8 17l-1 4M13 17l-1 4M18 17l-1 4" ${line}/>`),
  snow: svg(`<path d="M12 3v18M4 7.5l16 9M20 7.5l-16 9M9 4l3 3 3-3M9 20l3-3 3 3" ${line}/>`),
  storm: svg(`<path d="M6 13a4 4 0 010-8 6 6 0 0111-1 4.5 4.5 0 011 9z" fill="#8FA3A8" ${ink}/><path d="M13 12l-5 6h4l-2 5 7-8h-4z" fill="#FFB938" ${ink}/>`),
  fog: svg(`<path d="M3 7h13M8 11h13M3 15h11M9 19h10" ${line} stroke-width="2.6"/>`),
  lock: svg(`<path d="M7.5 11V8a4.5 4.5 0 019 0v3" ${line}/><rect x="5" y="11" width="14" height="10" rx="2" fill="#FFB938" ${ink}/><path d="M12 14.5v3" ${line}/>`),
  boat: svg(`<path d="M2 15h20l-3 5H6z" fill="#EE5B3A" ${ink}/><path d="M11 3v12" ${line}/><path d="M12 4l8 9h-8z" fill="#FFF4DC" ${ink}/>`),
  /** ngón tay chạm nút: thay cho chuột khi chơi cảm ứng */
  tap: svg(`<circle cx="11" cy="7.5" r="5.5" fill="#FFB938" ${ink}/><path d="M9 21l-4-6q-1-2 1-2l3 2V7.5a2 2 0 014 0V13l5 1.5q2 .8 1.5 3L18.5 21z" fill="#FFF4DC" ${ink}/>`),
  tapUp: svg(`<path d="M9 22l-4-5q-1-2 1-2l3 1.5V9.5a2 2 0 014 0V15l5 1.5q2 .8 1.5 2.5L18.5 22z" fill="#FFF4DC" ${ink}/><path d="M3 3L21 21" stroke="#EE5B3A" stroke-width="3" stroke-linecap="round"/>`),
  cast: svg(`<path d="M3 21L17 4" ${line} stroke-width="2.6"/><path d="M17 4q5 3 3 11" ${line} stroke-width="1.4"/><circle cx="19.5" cy="17.5" r="2.8" fill="#EE5B3A" ${ink}/>`),
  strike: svg(`<path d="M4 21L9 9" ${line} stroke-width="2.6"/><path d="M9 9q6-6 11 3" ${line} stroke-width="1.4"/><path d="M15 21v-6h-3l5-6 5 6h-3v6z" fill="#FFB938" ${ink}/>`),
  reel: svg(`<circle cx="11" cy="13" r="8" fill="#FFF4DC" ${ink}/><circle cx="11" cy="13" r="3" fill="#EE5B3A" ${ink}/><path d="M11 13l8-8" ${line} stroke-width="2.4"/><circle cx="19.5" cy="4.5" r="2.5" fill="#FFB938" ${ink}/>`),
  spool: svg(`<path d="M12 3v11M7.5 9.5L12 14l4.5-4.5" ${line} stroke="#17393F" transform="rotate(180 12 9)"/><path d="M5 20h14" ${line} stroke-width="2.6"/>`),
  jump: svg(`<path d="M12 3l7 8h-4v5H9v-5H5z" fill="#FFB938" ${ink}/><path d="M6 20h12" ${line}/>`),
  twitch: svg(`<circle cx="12" cy="12" r="3.5" fill="#EE5B3A" ${ink}/><path d="M6 7q-4 5 0 10M18 7q4 5 0 10" ${line}/>`),
  book: svg(`<path d="M12 6q-4-3-9-2v14q5-1 9 2 4-3 9-2V4q-5-1-9 2z" fill="#FFF4DC" ${ink}/><path d="M12 6v14" ${line}/>`),
  pause: svg(`<rect x="5" y="4" width="5" height="16" rx="1.5" fill="#FFB938" ${ink}/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#FFB938" ${ink}/>`),
  chat: svg(`<path d="M3 5h18v11H11l-5 5v-5H3z" fill="#FFF4DC" ${ink}/><path d="M7 9h10M7 12.5h6" ${line} stroke-width="1.6"/>`),
  smile: svg(`<circle cx="12" cy="12" r="9" fill="#FFB938" ${ink}/><path d="M8 14q4 4 8 0M9 9v.3M15 9v.3" ${line}/>`),
  scroll: svg(`<path d="M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2z" fill="#F0DDB8" ${ink}/><path d="M9 3v16M15 5v16" ${line} stroke-width="1.2"/>`),
};

// ─── 28 loài: bóng liền một nét (đầu quay phải, hộp 64×40), gom theo nhóm dáng rồi đổi màu ───
// Mọi mảnh đều vẽ cùng chiều kim đồng hồ để tô chồng không thủng lỗ.
/** Thân + đuôi: h = nửa chiều cao, x0 = cuống đuôi, x1 = mõm, th = nửa sải đuôi, notch = độ chẻ. */
const body = (h: number, x0 = 15, x1 = 61, th = 10, notch = 5, tl = 3) =>
  `M${x0} 18C${x0 + 7} ${20 - h * 1.3} ${x1 - 13} ${20 - h * 1.3} ${x1} 20C${x1 - 13} ${20 + h * 1.3} ${x0 + 7} ${20 + h * 1.3} ${x0} 22L${tl} ${20 + th}L${tl + notch} 20L${tl} ${20 - th}Z`;
const tri = (a: number, b: number, c: number, d: number, e: number, f: number) => `M${a} ${b}L${c} ${d}L${e} ${f}Z`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${r * 2} 0a${r} ${r} 0 1 1 ${-r * 2} 0Z`;
/** vạch, đốm, bụng… vẽ đè lên bóng */
const st = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const fl = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
const CREAM = '#FFF4DC', INK = '#17393F';
const eye = (x: number, y: number, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${CREAM}"/><circle cx="${x + 0.6}" cy="${y}" r="${r * 0.62}" fill="${INK}"/>`;
const teeth = (x: number, y: number) => fl(`M${x} ${y}l2 3 2-3 2 3 2-3 2 3 2-3z`, CREAM);

interface Look { d: string; c: string; x: string }
const look = (d: string, c: string, ...x: string[]): Look => ({ d, c, x: x.join('') });

const FISH: Record<SpeciesId, Look> = {
  clownfish: look(body(12, 16, 61, 9, 0, 6), '#EE7A2E', st('M27 9q-5 11 0 22M43 9q-5 11 0 22', CREAM, 4.5), eye(52, 17)),
  butterfly: look(body(15, 16, 55, 8, 2, 6) + tri(50, 17, 63, 21, 50, 25), '#FFD45C', st('M29 7l-3 26M41 7l-2 26', INK, 3.5), eye(46, 17)),
  tang: look(body(14, 15, 60, 11, 6), '#2B63A8', fl('M17 18q14-13 28-6q-15 0-11 11q-10 5-17-5z', INK), fl('M5 12l7 8-7 8q4-8 0-16z', '#FFB938'), eye(48, 17)),
  yellowtang: look(body(12, 16, 54, 9, 1, 6) + tri(20, 14, 26, 1, 46, 11) + tri(46, 29, 26, 39, 20, 26) + tri(48, 16, 63, 21, 48, 25), '#FFC928', st('M14 20h6', CREAM, 3), eye(45, 17)),
  fishC: look(body(12, 16, 59, 9, 4) + tri(22, 13, 12, 0, 44, 11) + tri(44, 29, 12, 40, 22, 27), '#3347B8', st('M14 3l26 8M14 37l26-8', '#FFD45C', 2.2), fl('M50 14q8 3 9 6q-3 5-10 7q4-6 1-13z', '#8FB3F0'), eye(47, 17)),
  snapper: look(body(11) + tri(22, 12, 24, 3, 30, 11) + tri(28, 11, 33, 2, 37, 10) + tri(35, 10, 41, 3, 45, 12), '#D4483C', st('M20 27q18 6 34-3', '#F0DDB8', 3.5), eye(48, 18)),
  grouper: look(body(14, 14, 62, 9, 0, 4) + tri(24, 9, 30, 2, 44, 8), '#A35A32', st('M24 15h.1M31 24h.1M36 13h.1M27 28h.1M42 27h.1M19 20h.1', '#F0DDB8', 2.8), st('M62 21q-8 0-12 5', INK, 1.8), eye(48, 15)),
  parrotfish: look(body(12, 16, 58, 11, 0, 5) + tri(20, 12, 24, 4, 46, 11) + tri(55, 15, 63, 19, 55, 26), '#1E8C74', st('M22 16q14-6 26-2M22 25q14 6 26 2', '#D6547A', 3.5), st('M57 21h6', INK, 1.6), eye(49, 16)),
  puffer: look(body(14, 17, 58, 6, 0, 6) + [[37, 7, 36, 0, 42, 7], [22, 10, 21, 3, 29, 8], [50, 9, 55, 4, 54, 14], [55, 26, 58, 34, 49, 31], [42, 33, 37, 40, 35, 33], [28, 32, 21, 37, 22, 29], [57, 17, 64, 20, 57, 23]].map(([a, b, c, d, e, f]) => tri(a, b, c, d, e, f)).join(''), '#D9BC6E', fl('M23 26q15 12 30 0q-8 4-15 4t-15-4z', CREAM), eye(46, 16, 3.8)),
  swordfish: look(body(8, 14, 50, 15, 8, 1) + tri(22, 15, 25, 1, 40, 13) + tri(46, 17, 64, 19, 46, 22), '#5F8298', st('M18 24q14 5 28-2', '#F0DDB8', 2.6), eye(43, 19, 2.8)),
  mackerel: look(body(7, 13, 62, 10, 7), '#4C9BC4', st('M22 15l3 5M29 14l3 6M36 14l3 6M43 15l3 4', INK, 1.8), st('M17 23q20 5 38-1', CREAM, 3), eye(53, 19, 2.6)),
  tuna: look(body(12, 13, 62, 14, 10) + tri(28, 10, 30, 2, 40, 9) + tri(40, 31, 30, 38, 28, 30), '#2F4D78', st('M18 24q18 8 38-2', '#C7D5D6', 4), eye(52, 18)),
  tuna2: look(body(9, 13, 62, 13, 9) + tri(30, 12, 18, 1, 39, 11) + tri(39, 29, 18, 39, 30, 28), '#5AA0D0', st('M24 9L19 3M24 31l-5 6M16 20h34', '#FFC928', 2.6), eye(52, 19, 2.8)),
  fishA: look(body(8, 15, 60, 8, 0, 4) + tri(24, 14, 30, 6, 40, 13), '#E2622B', st('M25 13q-3 7 0 14M37 12q-3 8 0 16M48 14q-2 6 0 12', CREAM, 3), eye(53, 18, 2.6)),
  fishB: look(body(7, 14, 63, 9, 7) + tri(30, 14, 26, 6, 40, 13), '#E8907A', st('M18 22q20 5 40-1', CREAM, 3), st('M22 17q14-3 30 0', '#C9605A', 2), eye(54, 19, 2.6)),
  turbot: look(`M16 18Q24 3 37 4Q50 7 61 20Q50 33 37 36Q24 37 16 22L5 28L8 20L5 12Z`, '#8A8450', st('M24 14h.1M32 26h.1M40 12h.1M28 21h.1M42 29h.1M36 19h.1', '#D9CE8A', 3.4), eye(49, 15, 2.8), eye(51, 24, 2.8)),
  flatfish: look(body(13, 13, 62, 8, 0, 3), '#B4503F', st('M24 10v20M33 8v24M42 9v22', '#F0DDB8', 3.6), eye(50, 15, 2.8), eye(54, 21, 2.8)),
  sunfish: look(`M18 8C34 2 56 8 60 20C56 32 34 38 18 32Q12 26 18 20Q12 14 18 8Z` + tri(27, 9, 29, 0, 40, 8) + tri(40, 32, 29, 40, 27, 31), '#A9B7BA', st('M21 11q-4 9 0 18', '#6F858B', 2.4), st('M59 22h-5', INK, 1.8), eye(49, 16)),
  squid: look(`M26 13C40 8 52 12 63 20C52 28 40 32 26 27Z` + tri(48, 13, 56, 3, 60, 18) + tri(60, 22, 56, 37, 48, 27) + 'M28 14Q14 8 3 11Q14 13 27 19ZM27 18Q12 17 2 21Q14 23 27 23ZM27 22Q14 28 4 31Q16 32 28 26Z', '#C03C78', st('M36 16h14', '#F0A0C0', 2), eye(32, 20, 3.6)),
  manta: look(`M20 18Q30 12 34 1Q44 12 55 15L62 13L60 19L60 21L62 27L55 25Q44 28 34 39Q30 28 20 22L1 21L1 19Z`, '#35517A', st('M36 12q6 4 12 5M36 28q6-4 12-5', '#8FA9C9', 2.4), eye(54, 17, 2), eye(54, 23, 2)),
  crab: look(`M14 25C14 6 50 6 50 25C44 33 20 33 14 25Z` + circle(10, 12, 7) + circle(54, 12, 7) + tri(12, 16, 18, 16, 20, 24) + tri(44, 24, 46, 16, 52, 16) + 'M18 27L6 34L8 37L22 31ZM24 30L18 39L22 39L29 31ZM35 31L42 39L46 39L40 30ZM42 31L56 37L58 34L46 27Z', '#D4483C', fl('M10 12L6 3L13 7ZM54 12l4-9-7 4z', CREAM), eye(26, 19), eye(38, 19), st('M27 27q5 3 10 0', INK, 1.6)),
  lionfish: look(body(9, 17, 58, 9, 0, 4) + [[18, 14, 8, 1, 25, 12], [24, 13, 21, 0, 31, 11], [30, 11, 34, 0, 37, 11], [37, 11, 46, 1, 43, 13], [43, 13, 55, 5, 49, 16], [40, 27, 46, 39, 34, 29], [32, 29, 27, 40, 26, 28], [24, 27, 10, 37, 20, 24]].map(([a, b, c, d, e, f]) => tri(a, b, c, d, e, f)).join(''), '#C4513A', st('M25 14v12M33 12v16M42 14v13', CREAM, 2.6), eye(50, 18)),
  anglerfish: look(`M16 17C22 6 46 6 58 16L50 22L60 28C46 38 22 36 16 23L4 29L8 20L4 11Z` + 'M38 11Q44 -2 58 4L57 7Q46 3 42 12Z', '#7A4630', fl(circle(58, 7, 4), '#9CF0E0'), teeth(46, 21), st('M50 22l10 6', INK, 1.6), eye(43, 16, 2.8)),
  blobfish: look(`M12 20C16 6 40 4 50 10Q60 15 58 24Q64 30 56 33Q48 38 34 34Q20 34 15 24L4 29Q8 20 4 13Z`, '#D99A98', fl('M48 18q10 3 8 10q-4 4-9 0z', '#C98280'), st('M38 29q10-4 18 1', INK, 1.8), eye(43, 17, 2.6)),
  goblinshark: look(body(8, 15, 50, 12, 7, 2) + tri(24, 14, 30, 5, 36, 14) + tri(40, 26, 30, 35, 32, 26) + tri(42, 12, 64, 11, 49, 20), '#B89A9E', teeth(43, 22), st('M18 23q12 4 24 0', CREAM, 2), eye(45, 17, 2.4)),
  piranha: look(body(15, 16, 57, 10, 4) + tri(26, 7, 30, 1, 40, 8) + tri(50, 23, 63, 23, 51, 31), '#3D4A6B', fl('M22 27q14 10 28-1q-12 2-28 1z', '#D4483C'), teeth(49, 22), eye(47, 15, 2.8)),
  shark: look(body(9, 15, 63, 14, 9, 1) + tri(25, 13, 28, 0, 41, 12) + tri(41, 27, 30, 38, 33, 27), '#566570', st('M18 25q20 7 38-3', CREAM, 3), st('M42 16v7M46 16v7', INK, 1.4), eye(53, 17, 2.4)),
  shark2: look(body(8, 17, 63, 8, 6, 8) + tri(14, 21, 1, 0, 22, 18) + tri(28, 13, 36, 3, 40, 13) + tri(44, 25, 34, 37, 36, 26), '#6C93B0', st('M20 24q18 8 40-4', CREAM, 3.4), st('M44 16v7M48 16v7', INK, 1.4), eye(55, 18, 2.4)),
  // huyền thoại: dáng gốc thêm dấu riêng (vương miện, vệt ma, ngọn lửa, sao)
  kingSword: look(body(8, 14, 50, 15, 8, 1) + tri(22, 15, 25, 1, 40, 13) + tri(46, 17, 64, 19, 46, 22) + 'M36 15L34 3L40 8L43 0L46 8L52 3L50 16Z', '#E8A820', st('M18 24q14 5 28-2', CREAM, 2.6), fl('M36 13L34 3l6 5 3-8 3 8 6-5-2 11z', '#FFE27A'), eye(43, 19, 2.8)),
  ghostShark: look(body(9, 15, 63, 14, 9, 1) + tri(25, 13, 28, 0, 41, 12) + tri(41, 27, 30, 38, 33, 27) + 'M14 15Q8 4 0 8Q8 10 8 17ZM8 24Q8 34 0 34Q10 40 16 26Z', '#BFE8E4', st('M18 25q20 7 38-3M20 17q10-3 20-1', '#fff', 2.4), eye(53, 17, 2.8)),
  fireAngler: look(`M16 17C22 6 46 6 58 16L50 22L60 28C46 38 22 36 16 23L4 29L8 20L4 11Z` + 'M38 11Q44 -2 58 4L57 7Q46 3 42 12Z' + tri(18, 15, 20, 2, 27, 10) + tri(26, 10, 30, 0, 36, 9) + tri(22, 29, 24, 40, 34, 32), '#D8442A', fl(circle(58, 7, 4.4), '#FFE27A'), st('M20 26q14 6 26 1', '#FFB938', 3), teeth(46, 21), eye(43, 16, 2.8)),
  starManta: look(`M20 18Q30 12 34 1Q44 12 55 15L62 13L60 19L60 21L62 27L55 25Q44 28 34 39Q30 28 20 22L1 21L1 19Z`, '#3B2F7A', fl('M34 11l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1zM40 26l1 3 3 0-2 2 1 3-3-2-3 2 1-3-2-2 3 0zM27 19h3v3h-3zM47 19h3v2h-3z', '#FFE27A'), eye(54, 17, 2), eye(54, 23, 2)),
};
export const SPECIES_IDS = Object.keys(FISH) as SpeciesId[];
/** Bóng liền của từng loài: tem trong sổ, thanh sức cá. */
export const FISH_SHAPE = Object.fromEntries(SPECIES_IDS.map((id) => [id, FISH[id].d])) as Record<SpeciesId, string>;
/** unknown = bóng đen, chỉ còn dáng. Nét viền vẽ trước, tô đè sau nên chỉ thấy đường bao ngoài. */
export function fishSvg(id: SpeciesId, unknown = false): string {
  const f = FISH[id];
  return svg(`<path d="${f.d}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${f.d}" fill="${unknown ? INK : f.c}"/>${unknown ? '' : f.x}`, '-2 -2 68 44', unknown ? 'fish unknown' : 'fish');
}
