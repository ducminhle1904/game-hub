// Bến cảng: ba cầu tàu gỗ có kho ván, cọc buộc, lồng tôm; mũi đá đỡ hải đăng; thuyền neo hai bên.
import { rng } from '@hub/core/math.ts';
import { K, Mesh, lin, mul, rect } from '../build/mesh.ts';
import { ball, rod, type Kit } from '../build/street.ts';
import { lantern } from './via-he.ts';
import { gable } from '../build/khoi.ts';

export type Boat = [kind: 'lobster' | 'schooner', x: number, z: number, yaw: number];
/** chân hải đăng: x, z, cao */ export const LIGHT: [number, number, number] = [226, 153, 1.5];
const SEA_Y = -1.6;
export function harbor(g: Mesh, kit: Kit, boats: Boat[], lamps: [number, number][], shore: number): void {
  const k = rng(410), WOOD = lin(0x9c8468), PILE = lin(0x6b5644), L = 47;
  [96, 136, 176].forEach((x, n) => {
    const w = 4.6, z1 = shore + L; g.box(x - w, x + w, 0.02, 0.3, shore - 1, z1, WOOD, 'xXYyZ', K.plank); for (let z = shore + 2; z <= z1 + 0.1; z += 5) for (const s of [-1, 1]) g.tube(x + s * (w + 0.12), z, -4, 0.95 + k() * 0.35, 0.2, 0.18, 6, PILE);
    const c = lin([0x8f4a3e, 0xe9e4d6, 0x5f7383][n]), a = shore + 17, b = shore + 40, h = 4.2, m = new Mesh(); m.row = g.row; m.box(x - 3, x + 3, 0.3, 0.3 + h, a, b, c, 'xXzZ', K.siding); m.into(g, 0, 0); gable(g, { w: b - a, d: 6, y: 0.3 + h, h: 2.2, x, z: (a + b) / 2, roof: lin(0x5c6169), wall: c, turn: true });
    for (const s of [-1, 1]) for (const z of [a + 5, a + 11.5, a + 18]) { g.box(x + s * 3 - 0.05, x + s * 3 + 0.05, 0.3, 3.1, z - 1.3, z + 1.3, lin(0xf1ede2), 'xX'); g.box(x + s * 3 - 0.09, x + s * 3 + 0.09, 0.35, 2.9, z - 1.1, z + 1.1, mul(lin([0x2f4a3c, 0x2c4a6a, 0x7a3a30][n]), 1), 'xX'); } g.box(x - 1.3, x + 1.3, 0.3, 3.2, a - 0.08, a, lin(0xf1ede2), 'z'); g.box(x - 1.1, x + 1.1, 0.35, 3, a - 0.12, a, lin(0x3a3f46), 'z');
    kit.add('chong-long', trapPile, x - 1.6, 0.3, shore + 8, 0.2, 120); kit.add('chong-long', trapPile, x + 1.9, 0.3, z1 - 3.4, 1.8, 120); kit.add('phuy', drums, x + 2.6, 0.3, shore + 11, k() * 6, 100);
    for (const z of [shore + 5, shore + 14, z1 - 1.5]) { kit.add('den-long', lantern, x - 3.8, 0.3, z, 0, 85, { until: 85 }); lamps.push([x - 3.8, z]); }
    if (n === 1) boats.push(['schooner', x + 8.4, shore + 24, 0]); else boats.push(['lobster', x + 6.9, shore + 13 + k() * 4, 0]); boats.push(['lobster', x - 6.9, shore + 16 + n * 6, n % 2 ? 0 : Math.PI]); if (n !== 1) boats.push(['lobster', x + 6.9, shore + 32, Math.PI]);
  });
  boats.push(['lobster', 252, 214, 2.1], ['schooner', 330, 236, 1.1], ['lobster', 20, 236, 1.3]);
  // mũi đá: gò thấp nối vào bờ, đá tảng quanh chân
  const [lx, lz, ly] = LIGHT, STONE = lin(0x8f8c86), R = 11, mound = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = R * (0.88 + k() * 0.26); return [lx + Math.sin(a) * r, lz + Math.cos(a) * r] as const; });
  mound.forEach((p, i) => { const q = mound[(i + 1) % 18], o = (v: readonly [number, number], s: number) => [lx + (v[0] - lx) * s, lz + (v[1] - lz) * s] as const, a = o(p, 1.22), b = o(q, 1.22), c = o(q, 0.86), d = o(p, 0.86); g.quad([a[0], SEA_Y - 0.9, a[1]], [b[0], SEA_Y - 0.9, b[1]], [q[0], ly - 0.7, q[1]], [p[0], ly - 0.7, p[1]], mul(STONE, 0.6), STONE); g.quad([p[0], ly - 0.7, p[1]], [q[0], ly - 0.7, q[1]], [c[0], ly, c[1]], [d[0], ly, d[1]], STONE, mul(STONE, 1.12)); });
  g.deck(mound.map((p) => [lx + (p[0] - lx) * 0.86, lz + (p[1] - lz) * 0.86] as const), ly, lin(0x9aa77c), K.grass); g.box(lx - 2, lx + 2, -3, 0.5, shore - 1, lz - R * 0.8, STONE, 'xXY', K.tile);
  for (let i = 0; i < 46; i++) { const a = k() * 6.283, r = R * (0.98 + k() * 0.42), s = 0.6 + k() * 1.5; ball(g, lx + Math.sin(a) * r, SEA_Y + 0.2 + (1.4 - r / R) * 2.6 + k() * 0.5, lz + Math.cos(a) * r, s * 1.2, s * 0.8, s, mul(STONE, 0.72 + k() * 0.42)); }
  void rect;
}
/** chồng lồng tôm hùm và phao màu */
function trapPile(): Mesh { const g = new Mesh(), k = rng(3), C = lin(0xc79a3c), t = 0.025; for (let i = 0; i < 14; i++) { const row = i < 8 ? 0 : 1, q = row ? i - 8 : i, x = ((q % 4) - 1.5) * 0.98 + (row ? 0.3 : 0), y = row * 0.44, z = (Math.floor(q / 4) - 0.5) * 0.62, w = 0.45, d = 0.27, h = 0.42; for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * w - t, x + a * w + t, y, y + h, z + b * d - t, z + b * d + t, C, 'xXzZ'); for (const e of [0.03, 0.22, h]) { for (const b of [-1, 1]) g.box(x - w, x + w, y + e - t, y + e + t, z + b * d - t, z + b * d + t, C, 'yYzZ'); for (const a of [-1, 0, 1]) g.box(x + a * w - t, x + a * w + t, y + e - t, y + e + t, z - d, z + d, C, 'xXyY'); } g.box(x - w + 0.05, x + w - 0.05, y + 0.05, y + 0.12, z - d + 0.05, z + d - 0.05, mul(lin(0x4f6a5a), 0.7 + k() * 0.4), 'Y'); } for (let i = 0; i < 9; i++) ball(g, -1.6 + i * 0.4, 0.92 + (i % 2) * 0.1, (k() - 0.5) * 0.5, 0.11, 0.17, 0.11, lin([0xd8482f, 0xf0c23a, 0xf4f1ea, 0x2f7f78][i % 4])); return g; }
function drums(): Mesh { const g = new Mesh(); [[0, 0, 0x3f6e9a], [0.66, 0.1, 0x3f6e9a], [0.3, 0.62, 0xa8443a]].forEach(([x, z, c]) => { g.tube(x, z, 0, 0.88, 0.29, 0.29, 12, lin(c)); for (const y of [0.28, 0.58]) g.tube(x, z, y, y + 0.05, 0.31, 0.31, 12, lin(c), false); }); rod(g, [-0.5, 0.05, 0.6], [-0.2, 0.05, 1.1], 0.05, 0.05, 6, lin(0xd9cba6)); return g; }
