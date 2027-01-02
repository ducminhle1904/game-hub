// Vũng trăng là ánh sáng thật: trăng nền dịu đi, trong vũng sáng lên gấp mấy lần, người và đồ đi vào cũng sáng và đổ bóng.
// stage-env rải luồng rồi đưa danh sách vào đây; vật liệu nhân `moonPool` vào đèn trăng (đèn hướng có bóng).
import * as THREE from 'three';

export interface Shaft { x: number; z: number; /** nửa bề rộng ở lưng chừng */ w: number }
export interface MoonFloor { shafts: Shaft[]; /** đầu trên luồng lệch bao xa (mét) */ lx: number; lz: number; /** trăng nền, phần thêm trong vũng */ base: number; pool: number; /** độ rõ bóng chấn song cửa trời */ bars: number }

/** điểm mỗi mét của ảnh vũng trăng */ const FINE = 10;
/** vũng dài hơn rộng mấy lần, theo hướng trăng xiên */ const LONG = 1.4;
/** độ sáng lớn nhất trong vũng, ứng với 255 của ảnh */ const PEAK = 1.28;
const DARK = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); DARK.needsUpdate = true;
export const MOON = {
  /** ảnh vũng trăng trên sàn y = 0 của cả tầng, và chỗ của nó: góc x, z, rồi 1 / bề rộng, 1 / bề sâu */ tMoon: { value: DARK as THREE.Texture }, uMoonBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** trăng nền, phần thêm trong vũng */ uMoonK: { value: new THREE.Vector2(1, 0) },
};

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), a = hash(i, j), b = hash(i, j + 1);
  return (a + (hash(i + 1, j) - a) * u) * (1 - v) + (b + (hash(i + 1, j + 1) - b) * u) * v;
}
/** Vũng đứng yên suốt tầng nên vẽ sẵn một lần lúc dựng: tính ngay trong shader thì riêng mặt đất đã tốn 0,6 ms mỗi khung. */
function bake(f: MoonFloor): { tex: THREE.Texture; box: THREE.Vector4 } {
  const L = Math.hypot(f.lx, f.lz) || 1, ax = f.lx / L, az = f.lz / L, size = (s: Shaft) => s.w * 2 + 0.8;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const s of f.shafts) { const r = size(s) * LONG * 1.4; x0 = Math.min(x0, s.x - r); z0 = Math.min(z0, s.z - r); x1 = Math.max(x1, s.x + r); z1 = Math.max(z1, s.z + r); }
  const w = Math.ceil((x1 - x0) * FINE), h = Math.ceil((z1 - z0) * FINE), data = new Uint8Array(w * h);
  for (const s of f.shafts) {
    const m = size(s), r = m * LONG * 1.4, i0 = Math.floor((s.x - r - x0) * FINE), j0 = Math.floor((s.z - r - z0) * FINE), n = Math.ceil(r * 2 * FINE);
    for (let j = Math.max(0, j0); j < Math.min(h, j0 + n); j++) for (let i = Math.max(0, i0); i < Math.min(w, i0 + n); i++) {
      const x = x0 + (i + 0.5) / FINE, z = z0 + (j + 0.5) / FINE, dx = x - s.x, dz = z - s.z, qx = (dx * ax + dz * az) / LONG / m, qy = (dz * ax - dx * az) / m, far = Math.hypot(qx, qy);
      if (far >= 1.36) continue;
      // mép loang không đều, song sắt cửa trời cắt ngang
      const t = qx * 1.35 + 0.5, k = smooth(1.15, 0.3, far + (noise(x * 1.4, z * 1.4) - 0.5) * 0.42)
        * (1 - f.bars * Math.max(0.6 * (1 - smooth(0.05, 0.17, Math.abs(t - Math.floor(t) - 0.5))), 0.45 * (1 - smooth(0.04, 0.14, Math.abs(qy + 0.1)))));
      if (k > 0) data[j * w + i] = Math.max(data[j * w + i], (k * (0.72 + 0.56 * noise(x * 2.6 + 7.3, z * 2.6 + 7.3)) / PEAK) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return { tex, box: new THREE.Vector4(x0, z0, FINE / w, FINE / h) };
}

/** tầng mới dựng xong rồi tầng cũ mới bị bỏ, nên giữ cả chồng: tầng mới nhất còn sống thì thắng */
const floors: { f: MoonFloor; tex: THREE.Texture; box: THREE.Vector4 }[] = [];
function use(): void {
  const o = floors[floors.length - 1];
  MOON.tMoon.value = o?.tex ?? DARK; if (o) MOON.uMoonBox.value.copy(o.box);
  MOON.uMoonK.value.set(o?.f.base ?? 1, o && o.tex !== DARK ? o.f.pool * PEAK : 0);
}
export function addMoon(f: MoonFloor): void { floors.push({ f, ...(f.pool > 0 && f.shafts.length ? bake(f) : { tex: DARK, box: new THREE.Vector4() }) }); use(); }
export function dropMoon(f: MoonFloor): void {
  const i = floors.findIndex((o) => o.f === f);
  if (i < 0) return;
  const [o] = floors.splice(i, 1); if (o.tex !== DARK) o.tex.dispose();
  use();
}

export const MOON_PARS = /* glsl */ `
uniform sampler2D tMoon; uniform vec4 uMoonBox; uniform vec2 uMoonK;
// rọi dọc tia trăng xuống y = 0 như cloudShade của core: vũng leo lên người và đồ đúng hướng trăng
float moonPool(vec3 at, vec3 toSun){
  if (uMoonK.y <= 0.) return uMoonK.x;
  vec3 w = (vec4(at, 0.) * viewMatrix).xyz + cameraPosition, l = (vec4(toSun, 0.) * viewMatrix).xyz;
  return uMoonK.x + uMoonK.y * textureLod(tMoon, (w.xz - l.xz / max(l.y, .15) * w.y - uMoonBox.xy) * uMoonBox.zw, 0.).r;
}`;

/** Gọi trong `onBeforeCompile`, sau các đoạn vá khác của `#include <common>`. Đọc chunk lúc biên dịch vì core vá nó khi tạo pipeline. */
export function moonLit(s: { uniforms: Record<string, unknown>; fragmentShader: string }): void {
  const at = 'cloudShade( geometryPosition, directLight.direction )', loop = THREE.ShaderChunk.lights_fragment_begin;
  if (!loop.includes(at)) return; // core không vá được nắng thì trăng giữ nguyên
  Object.assign(s.uniforms, MOON);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\n${MOON_PARS}`)
    .replace('#include <lights_fragment_begin>', loop.replace(at, `${at} * moonPool( geometryPosition, directLight.direction )`));
}
