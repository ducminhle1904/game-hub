// Trời đất dùng chung: hướng nắng/trăng theo thiên văn, màu theo độ cao mặt trời + thời tiết. Nước, trời, mây, đèn đều đọc ở đây.
import * as THREE from 'three';
import type { Env } from '../contracts.ts';
import { smooth } from '@hub/core/math.ts';
import { airMass, moonDir, moonLit, moonPhase, sunDir } from '../sim/astro.ts';

const C = (h: number, k = 1) => new THREE.Color(h).multiplyScalar(k);
const COLS = ['horizon', 'mid', 'top', 'sunColor', 'hemiSky', 'hemiGround', 'water', 'reflect', 'glint', 'cloudLit', 'cloudWarm', 'cloudShade', 'backA', 'backB'] as const;
type Key = Record<(typeof COLS)[number], THREE.Color> & { /** độ cao mặt trời, độ */ el: number; sunPower: number; hemiPower: number; glintK: number };
const key = (el: number, c: number[], n: [number, number, number], glint: [number, number]): Key => {
  const k = { el, sunPower: n[0], hemiPower: n[1], glintK: n[2] } as Key;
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
// Bảng màu đã duyệt, neo theo độ cao mặt trời đúng bằng độ cao ở giờ cũ (6h ≈ 6°, 12h ≈ 60°, 17h ≈ 25°, đêm).
const night = (el: number) => key(el, NIGHT, [1.25, 1.75, 0.55], [0xaecbff, 2.1]), noon = key(59.6, NOON, [2.6, 1.7, 0.45], [0xffffff, 2]);
const AM = [night(-9), key(6.4, DAWN, [2.2, 1.85, 0.9], [0xffc4a0, 2.6]), key(12, DAWN, [2.2, 1.85, 0.9], [0xffc4a0, 2.6]), key(36, AFTER, [2.7, 1.8, 0.6], [0xfff0d0, 2.4]), noon];
const PM = [night(-7), key(5.5, DUSK, [2, 1.75, 1], [0xff8c55, 2.8]), key(20.5, GOLD, [2.9, 1.9, 1], [0xffb473, 3]), key(41.6, AFTER, [2.8, 1.8, 0.65], [0xffe4b0, 2.4]), noon];

export const ATMOS = {
  ...(Object.fromEntries(COLS.map((n) => [n, new THREE.Color()])) as Record<(typeof COLS)[number], THREE.Color>),
  /** độ cao mặt trời (độ); phần trăng được chiếu 0..1; ánh trăng đang rọi xuống 0..1; 0..1 lúc mặt trời sát chân trời */ sunEl: 45, moonLit: 1, moonlight: 1, twilight: 0,
  /** giờ 0..24 */ hour: 12,
  fogColor: new THREE.Color(), fogNear: 70, fogFar: 330,
  /** mặt trời, mặt trăng thật (để vẽ đĩa) và nguồn sáng đang dùng */ sun: new THREE.Vector3(), moon: new THREE.Vector3(), light: new THREE.Vector3(),
  sunPower: 2.9, hemiPower: 1.9, glintK: 1, night: 0, cloud: 0, rain: 0, wind: 0.2, fog: 0, flash: 0, overcast: 0,
  /** phần chuyển động và chớp còn giữ: 0.3 khi người chơi bật giảm chuyển động */ motion: 1,
  /** chớp sáng pháo hoa */ burst: new THREE.Color(), burstK: 0,
  /** mức 'low': bớt hạt */ lowFx: false,
  /** 0..1: phần cỏ được vẽ theo mức */ grass: 1,
  /** tông riêng của đảo (world/ đặt khi đổi đảo) */ tint: new THREE.Color(), tintK: 0,
};

const tmp = new THREE.Color(), STAR = new THREE.Vector3(0.15, 1, 0.45).normalize();
const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
/** kéo màu về xám lạnh cùng độ sáng */
const grey = (c: THREE.Color, k: number) => c.lerp(tmp.setRGB(0.86, 0.98, 1.16).multiplyScalar(lum(c)), k);

export function applyEnv(e: Env): void {
  const h = ((e.hour % 24) + 24) % 24;
  sunDir(h, ATMOS.sun); moonDir(e.day, h, ATMOS.moon);
  const el = (ATMOS.sunEl = (Math.asin(ATMOS.sun.y) * 180) / Math.PI), keys = h < 12 ? AM : PM;
  let i = 1; while (i < keys.length - 1 && keys[i].el < el) i++;
  const a = keys[i - 1], b = keys[i], t = smooth(0, 1, (el - a.el) / (b.el - a.el));
  for (const n of COLS) ATMOS[n].lerpColors(a[n], b[n], t);
  ATMOS.hour = h; ATMOS.night = e.night; ATMOS.cloud = e.cloud; ATMOS.rain = e.rain; ATMOS.wind = e.wind; ATMOS.fog = e.fog;
  const flash = e.flash * ATMOS.motion;
  ATMOS.flash = flash;
  const over = (ATMOS.overcast = smooth(0.3, 1, e.cloud)), dim = 1 - 0.3 * e.rain;

  ATMOS.moonLit = moonLit(moonPhase(e.day, h));
  const moonUp = smooth(-0.04, 0.2, ATMOS.moon.y);
  ATMOS.moonlight = ATMOS.moonLit * moonUp;
  ATMOS.twilight = smooth(-9, 0, el) * (1 - smooth(4, 16, el));
  const day = ATMOS.sun.y > -0.05, fade = smooth(0, 0.14, Math.abs(ATMOS.sun.y + 0.05));
  // không có trăng thì ánh sao rọi từ trên xuống
  if (day) ATMOS.light.copy(ATMOS.sun); else ATMOS.light.copy(STAR).lerp(ATMOS.moon, moonUp);
  ATMOS.light.y = Math.max(0.22, ATMOS.light.y); ATMOS.light.normalize();
  // nắng xiên đi qua nhiều khí quyển: dưới ~10° (khối khí > 5,6) yếu và đỏ dần
  const thick = Math.max(0, airMass(el) - 5.6) * (day ? 1 : 0), warm = smooth(-6, -1, el);
  ATMOS.sunColor.r *= Math.exp(-thick * 0.008 * warm); ATMOS.sunColor.g *= Math.exp(-thick * 0.022 * warm); ATMOS.sunColor.b *= Math.exp(-thick * 0.045 * warm);
  // đêm không trăng vẫn chơi được: còn 75% đêm trăng tròn
  const floor = 1 - 0.25 * (1 - ATMOS.moonlight) * e.night;
  ATMOS.sunPower = (a.sunPower + (b.sunPower - a.sunPower) * t) * fade * (1 - 0.72 * over) * floor * Math.exp(-thick * 0.012 * warm);
  ATMOS.hemiPower = (a.hemiPower + (b.hemiPower - a.hemiPower) * t) * (1 - 0.08 * over) * (1 - 0.15 * e.rain) * floor + flash * 2.2;
  // vệt trăng trên nước mạnh yếu theo tuần trăng
  ATMOS.glintK = (a.glintK + (b.glintK - a.glintK) * t) * fade * (1 - over) * (day ? 1 : 0.15 + 0.85 * ATMOS.moonlight);

  // tông đảo: giữ độ sáng theo giờ
  if (ATMOS.tintK > 0) for (const c of [ATMOS.horizon, ATMOS.mid, ATMOS.backA]) c.lerp(tmp.copy(ATMOS.tint).multiplyScalar(Math.min(1.1, lum(c) / Math.max(0.05, lum(ATMOS.tint)))), ATMOS.tintK);
  for (const n of ['horizon', 'mid', 'top', 'reflect', 'backA', 'backB'] as const) grey(ATMOS[n], over * 0.8).multiplyScalar(dim * (1 - 0.1 * over));
  for (const n of ['cloudLit', 'cloudWarm', 'cloudShade'] as const) grey(ATMOS[n], over * 0.75).multiplyScalar(1 - 0.25 * over - 0.25 * e.rain);
  grey(ATMOS.sunColor, over * 0.6); grey(ATMOS.hemiSky, over * 0.4);
  ATMOS.water.multiplyScalar((1 - 0.16 * over) * (1 - 0.14 * e.rain));
  ATMOS.fogColor.copy(ATMOS.horizon).lerp(tmp.copy(ATMOS.mid).lerp(ATMOS.cloudLit, 0.5), e.fog * 0.6);
  ATMOS.fogNear = Math.max(4, 70 - 66 * e.fog - 30 * e.rain); ATMOS.fogFar = (330 - 250 * e.fog) * (1 - 0.35 * e.rain);
  if (flash > 0) for (const n of ['horizon', 'mid', 'top', 'fogColor', 'water', 'cloudShade'] as const) ATMOS[n].lerp(tmp.setRGB(0.85, 0.9, 1.1), flash * 0.45);
}
applyEnv({ day: 0, hour: 17.5, weather: 'clear', night: 0, cloud: 0.2, rain: 0, wind: 0.2, fog: 0, flash: 0 });
