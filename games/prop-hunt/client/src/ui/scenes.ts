// Cảnh nhỏ cho thẻ bản đồ (viewBox 120x46): khối màu đặc, viền mực.
const R = (x: number, y: number, w: number, h: number, c: string, rx = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"/>`;
const P = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
const C = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
/** chi tiết không viền */
const flat = (s: string) => `<g stroke="none">${s}</g>`;
const bg = (sky: string, floor: string, y = 34) => flat(R(0, 0, 120, 46, sky, 0) + R(0, y, 120, 46 - y, floor, 0)) + `<path d="M0 ${y}H120"/>`;

const SCENES: Record<string, string> = {
  apartment: bg('#FFD9A8', '#C98A55') + R(9, 6, 24, 17, '#6EC6FF') + '<path d="M21 6v17M9 14h24"/>' // cửa sổ
    + R(42, 21, 40, 11, '#FF6A52', 4) + R(38, 26, 48, 11, '#E4574B', 3) + P('M97 10l12 0 4 11h-20z', '#FFC53D') + '<path d="M103 21v16M97 37h12"/>'
    + R(10, 30, 16, 9, '#1FBFA2') + P('M18 30c-9-3-7-10-1-8 0-7 8-5 5 1 6-1 4 7-4 7z', '#5FA84A'),
  restaurant: bg('#FBE3C0', '#8A4F3A') + flat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => P(`M${i * 15} 0h15v8a7.500 5 0 01-15 0z`, i % 2 ? '#FFF3DC' : '#E4574B')).join(''))
    + R(14, 27, 34, 4, '#FFF3DC') + '<path d="M31 31v11M22 42h18"/>' + C(24, 23, 4, '#FFC53D') + P('M35 18h8l-1 5a3 3 0 01-6 0z', '#FF6A52')
    + R(66, 24, 42, 18, '#9fb4c8') + R(76, 14, 22, 10, '#4A3F63', 3) + '<path d="M73 14h28M82 9c-3-3 2-3 0-6M92 9c-3-3 2-3 0-6"/>' + C(75, 31, 2, '#2A1F3D') + C(84, 31, 2, '#2A1F3D'),
  graveyard: bg('#4B3A7A', '#3F5F4A') + C(98, 11, 7, '#FFF3DC') + flat(C(95, 9, 1.600, '#e0d2b4'))
    + P('M14 38V23a8 8 0 0116 0v15z', '#b9b3c9') + '<path d="M22 21v9M18 25h8"/>' + P('M40 40V29a6 6 0 0112 0v11z', '#9a93ad')
    + P('M66 36V18c0-10 18-10 18 0v18l-4-3-5 3-5-3z', '#FFF3DC') + flat(C(72, 19, 2, '#2A1F3D') + C(79, 19, 2, '#2A1F3D'))
    + '<path d="M108 38V22l-7-7M108 27l7-6"/>',
  dungeon: bg('#6b5a52', '#46382f', 35) + flat('<path d="M0 12h120M0 23h120M20 0v12M60 0v12M100 0v12M40 12v11M80 12v11M20 23v12M100 23v12" stroke="#46382f" stroke-width="1.500" fill="none"/>')
    + P('M45 35V19a15 15 0 0130 0v16z', '#2A1F3D') + '<path d="M52 35V9M60 35V5M68 35V9M45 21h30" stroke="#9fb4c8"/>'
    + [18, 101].map((x) => P(`M${x} 8c5 5 5 11 0 11s-5-6 0-11z`, '#FFC53D') + R(x - 2, 19, 4, 9, '#8A6B4F', 1)).join('')
    + R(86, 31, 16, 11, '#D99A3A') + P('M86 33c0-9 16-9 16 0z', '#8A4F2A'),
  city: bg('#8FD3FF', '#5d5a6e') + R(8, 10, 20, 24, '#FF6A52') + R(31, 3, 18, 31, '#4AA3DF') + R(88, 8, 24, 26, '#FFC53D')
    + flat([[13, 15], [21, 15], [13, 23], [21, 23], [36, 8], [43, 8], [36, 16], [43, 16], [36, 24], [43, 24], [94, 13], [104, 13], [94, 22], [104, 22]].map(([x, y]) => R(x, y, 3.500, 4.500, '#FFF3DC', 0.500)).join(''))
    + P('M56 36v-7l6-8h14l7 8h4v7z', '#1FBFA2') + R(63, 23, 12, 6, '#FFF3DC', 1) + C(63, 37, 4, '#2A1F3D') + C(80, 37, 4, '#2A1F3D')
    + flat('<path d="M6 42h14M34 42h14M96 42h14" stroke="#FFF3DC" fill="none"/>'),
  village: bg('#BDE8FF', '#7CBF5A') + P('M0 34c20-18 40-14 55 0z', '#A9D98A') + R(14, 22, 26, 17, '#FFF3DC') + P('M10 23l17-14 17 14z', '#E4574B') + R(23, 29, 8, 10, '#8A6B4F')
    + R(62, 18, 16, 21, '#d8cdb8') + P('M60 18v-8h5v4h3v-4h4v4h3v-4h5v8z', '#d8cdb8') + R(67, 28, 6, 11, '#4A3F63', 3)
    + '<path d="M101 40V27"/>' + C(101, 20, 10, '#3f9d63') + flat(C(98, 17, 1.800, '#FF6A52') + C(105, 23, 1.800, '#FF6A52')),
  space: bg('#1f2354', '#6d7590') + flat([[10, 8], [27, 20], [48, 6], [76, 24], [94, 7], [112, 18], [60, 27]].map(([x, y]) => C(x, y, 1.200, '#FFF3DC')).join(''))
    + C(95, 20, 9, '#FF6A52') + '<ellipse cx="95" cy="20" rx="16" ry="4" stroke="#FFC53D" fill="none"/>'
    + P('M36 4c9 7 11 17 9 27H27c-2-10 0-20 9-27z', '#FFF3DC') + C(36, 16, 4.500, '#6EC6FF') + P('M27 23l-8 8v6l9-6zM45 23l8 8v6l-9-6z', '#FF6A52') + P('M31 32h10l-5 10z', '#FFC53D')
    + R(62, 33, 22, 8, '#9fb4c8') + flat(C(68, 37, 1.500, '#1FBFA2') + C(76, 37, 1.500, '#FFC53D')),
  warehouse: bg('#C9D6DF', '#8d8577', 36) + flat('<path d="M0 5h120M10 0l10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5" stroke="#2A1F3D" fill="none" stroke-width="1.200"/>')
    + [[8, 26], [26, 26], [17, 12]].map(([x, y]) => R(x, y, 17, 14, '#D99A3A', 1) + `<path d="M${x} ${y}l17 14M${x + 17} ${y}l-17 14"/>`).join('')
    + [56, 68].map((x) => R(x, 24, 11, 17, '#1FBFA2', 3) + `<path d="M${x} 29h11M${x} 36h11"/>`).join('')
    + R(88, 24, 20, 12, '#FFC53D') + '<path d="M92 24V13h11l4 11M111 14v24h8"/>' + C(92, 38, 4, '#2A1F3D') + C(105, 38, 4, '#2A1F3D'),
};

export const sceneSvg = (id: string) => SCENES[id] &&
  `<svg viewBox="0 0 120 46" preserveAspectRatio="xMidYMid slice" stroke="#2A1F3D" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${SCENES[id]}</svg>`;
