// Trời đất dùng chung: màu và hướng nắng/trăng theo giờ + thời tiết. Nước, trời, mây, đèn đều đọc ở đây.
import * as THREE from 'three';
import type { Env } from '../contracts.ts';
import { smooth } from '@hub/core/math.ts';

const C = (h: number, k = 1) => new THREE.Color(h).multiplyScalar(k);
const COLS = ['horizon', 'mid', 'top', 'sunColor', 'hemiSky', 'hemiGround', 'water', 'reflect', 'glint', 'cloudLit', 'cloudWarm', 'cloudShade', 'backA', 'backB'] as const;
type Key = Record<(typeof COLS)[number], THREE.Color> & { h: number; sunPower: number; hemiPower: number; glintK: number };
const key = (h: number, c: number[], n: [number, number, number], glint: [number, number]): Key => {
  const k = { h, sunPower: n[0], hemiPower: n[1], glintK: n[2] } as Key;
  COLS.forEach((name, i) => { k[name] = name === 'glint' ? C(glint[0], glint[1]) : C(c[i < 8 ? i : i - 1]); });
  return k;
};
//                  chân trời  giữa      đỉnh      nắng      hemi trời hemi đất  nước(nhân) phản chiếu  mây sáng  mây ấm    mây tối   nền sa bàn
const NIGHT = [0x35528f, 0x223873, 0x0c1438, 0xa9c2ff, 0x7486e0, 0x35607a, 0x5570b0, 0x2c5590, 0x7d8cc4, 0x55639e, 0x2e3766, 0x2b3c74, 0x10173c];
const DAWN = [0xffc4b4, 0xf5a4c2, 0x7f95da, 0xffb6a0, 0xcdc2ff, 0x93c4b8, 0xf0dce8, 0x78c0d0, 0xfff0ea, 0xffb4b8, 0xbf96d4, 0xffd0c4, 0x9a9ada];
const NOON = [0xd2f0ff, 0x8ccff5, 0x3c82d6, 0xfff3e0, 0xd2e6ff, 0xa9d4a4, 0xffffff, 0x5cc8ea, 0xffffff, 0xeef6ff, 0xaac4e8, 0xd4f0ff, 0x74aee8];
const AFTER = [0xffe2bc, 0xc0d4ee, 0x5c8ed4, 0xffdfae, 0xccd4ff, 0x9ed2ac, 0xfffaf0, 0x58c6d8, 0xfff6e4, 0xffd8b8, 0xb4aede, 0xffe6c8, 0x86a6e0];
const GOLD = [0xffc7a2, 0xf59590, 0x6c8ed6, 0xffc48a, 0xc2b8ff, 0x93d0b8, 0xffffff, 0x55c4cc, 0xfff0dc, 0xffb9a0, 0xc59ad0, 0xffd3b5, 0x8f97d8];
const DUSK = [0xff9a6c, 0xd2688e, 0x434a9e, 0xff8a58, 0xb49cea, 0x6c9ea2, 0xd0b0cc, 0x6a8cb8, 0xffc6a8, 0xf07c84, 0x80609e, 0xf59a8a, 0x55508e];
const KEYS = [
  key(0, NIGHT, [1.25, 1.75, 0.55], [0xaecbff, 2.1]), key(4.6, NIGHT, [1.25, 1.75, 0.55], [0xaecbff, 2.1]),
  key(6.2, DAWN, [2.2, 1.85, 0.9], [0xffc4a0, 2.6]), key(8.5, AFTER, [2.7, 1.8, 0.6], [0xfff0d0, 2.4]), key(12, NOON, [2.6, 1.7, 0.45], [0xffffff, 2]),
  key(15.5, AFTER, [2.8, 1.8, 0.65], [0xffe4b0, 2.4]), key(17.5, GOLD, [2.9, 1.9, 1], [0xffb473, 3]), key(19, DUSK, [2, 1.75, 1], [0xff8c55, 2.8]),
  key(20.3, NIGHT, [1.25, 1.75, 0.55], [0xaecbff, 2.1]), key(24, NIGHT, [1.25, 1.75, 0.55], [0xaecbff, 2.1]),
];

type Path = [number, number, number, number][];
const SUN: Path = [[0, 0, -1, 0], [4.8, 0.92, -0.2, -0.35], [6.2, 0.62, 0.2, -0.76], [9, 0.6, 0.65, 0.1], [12, 0.1, 0.92, 0.38], [15, -0.6, 0.65, -0.1], [17.5, -0.55, 0.42, -0.72], [19, -0.5, 0.09, -0.86], [20.2, -0.45, -0.3, -0.84], [24, 0, -1, 0]];
const MOON: Path = [[0, -0.28, 0.46, -0.84], [5, -0.7, 0.24, -0.66], [12, 0, -1, 0], [18, 0.6, 0.1, -0.8], [20.5, 0.3, 0.32, -0.88], [24, -0.28, 0.46, -0.84]];
function along(out: THREE.Vector3, p: Path, h: number) {
  let i = 1; while (i < p.length - 1 && p[i][0] < h) i++;
  const [h0, x0, y0, z0] = p[i - 1], [h1, x1, y1, z1] = p[i], t = smooth(0, 1, (h - h0) / (h1 - h0));
  return out.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t).normalize();
}

export const ATMOS = {
  ...(Object.fromEntries(COLS.map((n) => [n, new THREE.Color()])) as Record<(typeof COLS)[number], THREE.Color>),
  fogColor: new THREE.Color(), fogNear: 70, fogFar: 330,
  /** mặt trời, mặt trăng thật (để vẽ đĩa) và nguồn sáng đang dùng */ sun: new THREE.Vector3(), moon: new THREE.Vector3(), light: new THREE.Vector3(),
  sunPower: 2.9, hemiPower: 1.9, glintK: 1, night: 0, cloud: 0, rain: 0, wind: 0.2, fog: 0, flash: 0, overcast: 0,
  /** chớp sáng pháo hoa */ burst: new THREE.Color(), burstK: 0,
  /** mức 'low': bớt hạt */ lowFx: false,
  /** tông riêng của đảo (world/ đặt khi đổi đảo) */ tint: new THREE.Color(), tintK: 0,
};

const tmp = new THREE.Color();
const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
/** kéo màu về xám lạnh cùng độ sáng */
const grey = (c: THREE.Color, k: number) => c.lerp(tmp.setRGB(0.86, 0.98, 1.16).multiplyScalar(lum(c)), k);

export function applyEnv(e: Env): void {
  const h = ((e.hour % 24) + 24) % 24;
  let i = 1; while (i < KEYS.length - 1 && KEYS[i].h < h) i++;
  const a = KEYS[i - 1], b = KEYS[i], t = smooth(0, 1, (h - a.h) / (b.h - a.h));
  for (const n of COLS) ATMOS[n].lerpColors(a[n], b[n], t);
  ATMOS.night = e.night; ATMOS.cloud = e.cloud; ATMOS.rain = e.rain; ATMOS.wind = e.wind; ATMOS.fog = e.fog; ATMOS.flash = e.flash;
  const over = (ATMOS.overcast = smooth(0.3, 1, e.cloud)), dim = 1 - 0.3 * e.rain;

  along(ATMOS.sun, SUN, h); along(ATMOS.moon, MOON, h);
  const day = ATMOS.sun.y > -0.05, fade = smooth(0, 0.14, Math.abs(ATMOS.sun.y + 0.05));
  ATMOS.light.copy(day ? ATMOS.sun : ATMOS.moon); ATMOS.light.y = Math.max(0.22, ATMOS.light.y); ATMOS.light.normalize();
  ATMOS.sunPower = (a.sunPower + (b.sunPower - a.sunPower) * t) * fade * (1 - 0.72 * over);
  ATMOS.hemiPower = (a.hemiPower + (b.hemiPower - a.hemiPower) * t) * (1 - 0.08 * over) * (1 - 0.15 * e.rain) + e.flash * 2.2;
  ATMOS.glintK = (a.glintK + (b.glintK - a.glintK) * t) * fade * (1 - over);

  // tông đảo: giữ độ sáng theo giờ
  if (ATMOS.tintK > 0) for (const c of [ATMOS.horizon, ATMOS.mid, ATMOS.backA]) c.lerp(tmp.copy(ATMOS.tint).multiplyScalar(Math.min(1.1, lum(c) / Math.max(0.05, lum(ATMOS.tint)))), ATMOS.tintK);
  for (const n of ['horizon', 'mid', 'top', 'reflect', 'backA', 'backB'] as const) grey(ATMOS[n], over * 0.8).multiplyScalar(dim * (1 - 0.1 * over));
  for (const n of ['cloudLit', 'cloudWarm', 'cloudShade'] as const) grey(ATMOS[n], over * 0.75).multiplyScalar(1 - 0.25 * over - 0.25 * e.rain);
  grey(ATMOS.sunColor, over * 0.6); grey(ATMOS.hemiSky, over * 0.4);
  ATMOS.water.multiplyScalar((1 - 0.16 * over) * (1 - 0.14 * e.rain));
  ATMOS.fogColor.copy(ATMOS.horizon).lerp(tmp.copy(ATMOS.mid).lerp(ATMOS.cloudLit, 0.5), e.fog * 0.6);
  ATMOS.fogNear = Math.max(4, 70 - 66 * e.fog - 30 * e.rain); ATMOS.fogFar = (330 - 250 * e.fog) * (1 - 0.35 * e.rain);
  if (e.flash > 0) for (const n of ['horizon', 'mid', 'top', 'fogColor', 'water', 'cloudShade'] as const) ATMOS[n].lerp(tmp.setRGB(0.85, 0.9, 1.1), e.flash * 0.45);
}
applyEnv({ hour: 17.5, weather: 'clear', night: 0, cloud: 0.2, rain: 0, wind: 0.2, fog: 0, flash: 0 });
