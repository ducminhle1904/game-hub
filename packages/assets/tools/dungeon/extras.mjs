// Phần KayKit không có: vương miện, giáp vai, áo choàng rách, rìu khổng lồ của vua và đồ tể; vòng sáng và trượng của trị liệu.
// Mỗi hàm trả danh sách mảnh { joint, pos, nrm, idx, col, glow }, toạ độ ở dáng nghỉ.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const color = (h) => [lin((h >> 16) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
/** mắt xương và mọi thứ tự phát sáng: màu gốc trắng, game nhân màu theo loài */
export const GLOW = [1, 1, 1];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Lưới mặt phẳng (low poly): mỗi tam giác một pháp tuyến. */
function faces(tris, joint, col, glow = 0) {
  const pos = [], nrm = [], idx = [];
  for (const t of tris) {
    const n = unit(cross(sub(t[1], t[0]), sub(t[2], t[0])));
    for (const p of t) { idx.push(pos.length); pos.push(p); nrm.push(n); }
  }
  return { joint, pos, nrm, idx, col: glow ? col : col, glow };
}
/** Mặt tròn xoay quanh trục đứng tại c: profile = [[bán kính, cao], ...] từ dưới lên. */
function lathe(c, profile, n, joint, col, glow = 0, rot = 0) {
  const tris = [], at = (j, i) => { const [r, y] = profile[j], a = (i / n) * Math.PI * 2 + rot; return [c[0] + Math.sin(a) * r, c[1] + y, c[2] + Math.cos(a) * r]; };
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i < n; i++) {
    const a = at(j, i), b = at(j, i + 1), d = at(j + 1, i), e = at(j + 1, i + 1);
    if (profile[j][0] > 0) tris.push([a, b, e]);
    if (profile[j + 1][0] > 0) tris.push([a, e, d]);
  }
  return faces(tris, joint, col, glow);
}
const cone = (c, r, h, n, joint, col, glow = 0) => lathe(c, [[0, 0], [r, 0], [0, h]], n, joint, col, glow);
const orb = (c, r, joint, col, glow = 1) => lathe(c, [[0, -r], [r * 0.75, -r * 0.65], [r, 0], [r * 0.75, r * 0.65], [0, r]], 8, joint, col, glow);
/** Gai từ a tới b (hình chóp). */
function spike(a, b, r, joint, col, glow = 0) {
  const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
  const ring = Array.from({ length: 5 }, (_, i) => { const t = (i / 5) * Math.PI * 2; return [0, 1, 2].map((k) => a[k] + (u[k] * Math.cos(t) + v[k] * Math.sin(t)) * r); });
  return faces(ring.map((p, i) => [p, ring[(i + 1) % 5], b]), joint, col, glow);
}
/** Tấm đa giác trong mặt XY dày `t`, dùng cho lưỡi rìu. */
function slab(c, pts, t, joint, col, glow = 0) {
  const f = pts.map(([x, y]) => [c[0] + x, c[1] + y, c[2] + t / 2]), b = pts.map(([x, y]) => [c[0] + x, c[1] + y, c[2] - t / 2]);
  const tris = [];
  for (let i = 1; i + 1 < pts.length; i++) tris.push([f[0], f[i], f[i + 1]], [b[0], b[i + 1], b[i]]);
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; tris.push([f[i], b[i], b[j]], [f[i], b[j], f[j]]); }
  return faces(tris, joint, col, glow);
}

/**
 * Rìu trong tay phải. Ở dáng nghỉ tay dang ngang, khe cầm hướng +Z (xem handslot của KayKit: cán dọc trục Y của khe),
 * nên dựng quanh gốc khe rồi để khớp xoay cùng tay.
 */
function axe(h, { len, blade, double, col, edge, gem }) {
  const j = 'handslot.r', iron = color(col), sharp = color(edge);
  const out = [lathe(h, [[0, -0.35], [0.06, -0.35], [0.05, len], [0, len + 0.02]], 6, j, color(0x4a3527))];
  const top = [h[0], h[1] + len - blade * 0.55, h[2]];
  for (const s of double ? [1, -1] : [1]) {
    out.push(slab(top, [[0.04 * s, -blade * 0.22], [blade * 0.55 * s, -blade * 0.55], [blade * 0.8 * s, -blade * 0.2], [blade * 0.8 * s, blade * 0.3], [blade * 0.55 * s, blade * 0.6], [0.04 * s, blade * 0.22]].sort((a, b) => s * (Math.atan2(a[1], a[0] * s) - Math.atan2(b[1], b[0] * s))), 0.09, j, iron));
    out.push(slab(top, s > 0 ? [[blade * 0.8, -blade * 0.2], [blade * 0.95, 0.05], [blade * 0.8, blade * 0.3]] : [[-blade * 0.8, blade * 0.3], [-blade * 0.95, 0.05], [-blade * 0.8, -blade * 0.2]], 0.05, j, sharp));
  }
  out.push(spike([h[0], h[1] + len, h[2]], [h[0], h[1] + len + blade * 0.5, h[2]], 0.09, j, iron));
  if (gem) out.push(orb([top[0], top[1], top[2] + 0.07], 0.07, j, color(gem)), orb([top[0], top[1], top[2] - 0.07], 0.07, j, color(gem)));
  return out;
}

function pauldrons(at, r, col, trim, spikes) {
  const out = [];
  for (const s of ['l', 'r']) {
    const p = at(`upperarm.${s}`), dir = s === 'l' ? 1 : -1, c = [p[0] + dir * 0.06, p[1] - 0.02, p[2]];
    out.push(lathe(c, [[r * 1.02, -r * 0.2], [r * 1.08, 0.02], [r * 0.82, r * 0.55], [r * 0.4, r * 0.8], [0, r * 0.86]], 9, `upperarm.${s}`, color(col)));
    out.push(lathe(c, [[r * 1.1, -r * 0.26], [r * 1.16, -r * 0.1], [r * 1.07, -r * 0.02]], 9, `upperarm.${s}`, color(trim)));
    for (let i = 0; i < spikes; i++) {
      const z = (i - (spikes - 1) / 2) * r * 0.75;
      out.push(spike([c[0] + dir * r * 0.25, c[1] + r * 0.6, c[2] + z], [c[0] + dir * r * 0.95, c[1] + r * 1.5, c[2] + z * 1.3], r * 0.2, `upperarm.${s}`, color(0xe8ddc4)));
    }
  }
  return out;
}

/** Áo choàng rách: lưới buông từ vai, gấu lởm chởm, nửa dưới theo hông nên bay theo dáng. Hai mặt. */
function cape(at, { width, drop, col, inner }) {
  const top = at('chest'), cols = 9, rows = 6, pts = [], mix = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols - 0.5, v = j / rows, tear = j === rows ? (i % 2 ? 0.28 : 0) + ((i * 7) % 3) * 0.07 : 0;
    pts.push([top[0] + u * width * (1 + v * 0.7), top[1] + 0.22 - (v * drop - tear), top[2] - 0.36 - v * 0.28 - Math.cos(u * Math.PI * 5) * 0.045 * (0.3 + v) + u * u * 0.3]);
    mix.push(Math.min(1, v * 1.1));
  }
  const make = (flip, c, off) => {
    const pos = pts.map((p) => [p[0], p[1], p[2] + off]), idx = [], nrm = pos.map(() => [0, 0.2, flip ? 1 : -1]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, d = a + cols + 1, e = d + 1;
      if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
    }
    return { joint: 'chest', joint2: 'hips', mix, pos, nrm: nrm.map(unit), idx, col: color(c), glow: 0 };
  };
  return [make(false, col, 0), make(true, inner, 0.012)];
}

export const extras = {
  king(at) {
    const head = at('head'), chest = at('chest'), c = [head[0], head[1] + 0.86, head[2] - 0.02], gold = color(0xf0b83c), out = [];
    out.push(lathe(c, [[0.46, -0.05], [0.5, 0.02], [0.47, 0.2]], 12, 'head', gold));
    out.push(lathe(c, [[0.44, 0.2], [0.41, -0.05]], 12, 'head', color(0x9a6a1c)));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), tall = i === 0 ? 0.55 : 0.36;
      out.push(spike([c[0] + s * 0.46, c[1] + 0.17, c[2] + k * 0.46], [c[0] + s * 0.6, c[1] + 0.17 + tall, c[2] + k * 0.6], 0.11, 'head', gold));
      out.push(orb([c[0] + s * 0.5, c[1] + 0.1, c[2] + k * 0.5], 0.065, 'head', color(i % 2 ? 0xd46bff : 0xff5a7a)));
    }
    out.push(...pauldrons(at, 0.36, 0x3a3348, 0xf0b83c, 3));
    out.push(...cape(at, { width: 0.95, drop: 1.25, col: 0x4b1b52, inner: 0x1d0f2a }));
    // tim bóng tối trên ngực và đai lưng
    const h = [chest[0], chest[1] + 0.05, chest[2] + 0.34];
    out.push(orb(h, 0.13, 'chest', color(0xc86bff)));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(spike([h[0] + Math.sin(a) * 0.14, h[1] + Math.cos(a) * 0.14, h[2] - 0.05], [h[0] + Math.sin(a) * 0.3, h[1] + Math.cos(a) * 0.3, h[2] - 0.08], 0.05, 'chest', gold)); }
    const hips = at('hips');
    out.push(lathe([hips[0], hips[1] + 0.02, hips[2]], [[0.36, -0.08], [0.39, 0], [0.34, 0.1]], 10, 'hips', gold));
    out.push(...axe(at('handslot.r'), { len: 1.55, blade: 0.8, double: true, col: 0x4a4560, edge: 0xc9b8ff, gem: 0xc86bff }));
    return out;
  },
  brute(at) {
    const hips = at('hips'), chest = at('chest');
    return [
      ...pauldrons(at, 0.33, 0x6b4a3a, 0x8b8f9c, 1),
      lathe([hips[0], hips[1], hips[2]], [[0.38, -0.12], [0.42, 0], [0.35, 0.14]], 9, 'hips', color(0x5a3426)),
      slab([chest[0], chest[1], chest[2] + 0.32], [[-0.26, 0.2], [-0.18, -0.2], [0, -0.28], [0.18, -0.2], [0.26, 0.2]], 0.1, 'chest', color(0x7b7f8c)),
      orb([chest[0], chest[1], chest[2] + 0.4], 0.06, 'chest', color(0xff5a2a)),
      ...axe(at('handslot.r'), { len: 1.25, blade: 0.6, double: true, col: 0x6d7280, edge: 0xd9dde6 }),
    ];
  },
  healer(at) {
    const head = at('head'), h = at('handslot.r'), chest = at('chest'), gold = color(0xffd56b), out = [];
    // vòng sáng nhỏ, mảnh, lơ lửng cao hơn đỉnh tóc và ngả ra sau: camera trên cao thấy khe hở giữa vòng và đầu, không đọc ra vành mũ
    const c = [head[0], head[1] + 1.62, head[2] - 0.22];
    const halo = lathe(c, [[0.27, 0], [0.3, -0.03], [0.33, 0], [0.3, 0.03], [0.27, 0]], 24, 'head', gold, 1), k = Math.cos(0.32), t = Math.sin(0.32);
    const tilt = ([x, y, z]) => [x, y * k + z * t, z * k - y * t];
    halo.pos = halo.pos.map((p) => tilt([p[0] - c[0], p[1] - c[1], p[2] - c[2]]).map((v, i) => v + c[i]));
    halo.nrm = halo.nrm.map(tilt);
    out.push(halo);
    out.push(lathe(h, [[0, -0.5], [0.045, -0.5], [0.04, 1.15], [0, 1.16]], 6, 'handslot.r', color(0xf4efe2)));
    out.push(orb([h[0], h[1] + 1.4, h[2]], 0.17, 'handslot.r', color(0x8dffe0)));
    for (const s of [1, -1]) out.push(slab([h[0], h[1] + 1.32, h[2]], s > 0 ? [[0.03, -0.2], [0.3, 0], [0.32, 0.3], [0.16, 0.42], [0.22, 0.12]] : [[-0.22, 0.12], [-0.16, 0.42], [-0.32, 0.3], [-0.3, 0], [-0.03, -0.2]], 0.06, 'handslot.r', gold));
    const hips = at('hips');
    out.push(lathe([hips[0], hips[1], hips[2]], [[0.34, -0.07], [0.37, 0.02], [0.32, 0.1]], 10, 'hips', gold));
    out.push(orb([chest[0], chest[1] + 0.05, chest[2] + 0.34], 0.075, 'chest', color(0x8dffe0)));
    return out;
  },
  quiverPlace() { return []; },
  fuse() {
    return [
      lathe([0, 0.62, -0.05], [[0.05, 0], [0.035, 0.22], [0, 0.23]], 5, '', color(0x2a2018)),
      orb([0, 0.9, -0.05], 0.09, '', color(0xffb040)),
      orb([-0.14, 0.33, 0.36], 0.07, '', color(0xff5a2a)), orb([0.14, 0.33, 0.36], 0.07, '', color(0xff5a2a)),
    ];
  },
};
