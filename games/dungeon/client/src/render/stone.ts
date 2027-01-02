// Vân đá: một ảnh nhiễu tự sinh (R loang, G vết nứt, BA độ nghiêng) và lớp bọc vật liệu chiếu ba trục theo toạ độ thế giới.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';

/** 0 thì bỏ cả nhánh vân đá */
export const STONE = { value: 1 };
export function setStone(level: 'low' | 'medium' | 'high' | 'ultra'): void {
  STONE.value = level === 'low' ? 0 : level === 'medium' ? 0.5 : 1;
}

const S = 512;
export function stonePixels(seed = 5): Uint8Array {
  const rand = rng(seed);
  const lattice = (n: number) => { const g = Float32Array.from({ length: n * n }, rand); return { n, g }; };
  /** nhiễu lặp liền mép, u v theo ô ảnh 0..1 */
  const noise = (l: { n: number; g: Float32Array }, u: number, v: number) => {
    const n = l.n, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let fx = x - i, fy = y - j;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const i0 = ((i % n) + n) % n, j0 = ((j % n) + n) % n, i1 = (i0 + 1) % n, j1 = (j0 + 1) % n, g = l.g;
    const a = g[j0 * n + i0], b = g[j0 * n + i1], c = g[j1 * n + i0], d = g[j1 * n + i1];
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
  };
  const oct = [lattice(5), lattice(11), lattice(24), lattice(64), lattice(160)], amp = [0.38, 0.26, 0.18, 0.12, 0.06];
  const warpX = lattice(16), warpY = lattice(16), gate = lattice(9);
  const N = 5, pts = Array.from({ length: N * N * 2 }, rand);
  const height = new Float32Array(S * S), out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, k = y * S + x;
    let r = 0;
    for (let o = 0; o < 5; o++) r += noise(oct[o], u, v) * amp[o];
    r = Math.min(1, Math.max(0, (r - 0.5) * 1.8 + 0.5));
    const px = (u + (noise(warpX, u, v) - 0.5) * 0.09 + (noise(oct[3], u, v) - 0.5) * 0.02) * N;
    const py = (v + (noise(warpY, u, v) - 0.5) * 0.09 + (noise(oct[3], v, u) - 0.5) * 0.02) * N;
    const ci = Math.floor(px), cj = Math.floor(py);
    let f1 = 9, f2 = 9;
    for (let b = cj - 1; b <= cj + 1; b++) for (let a = ci - 1; a <= ci + 1; a++) {
      const id = (((b % N) + N) % N) * N + (((a % N) + N) % N), dx = a + pts[id * 2] - px, dy = b + pts[id * 2 + 1] - py, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const line = Math.max(0, 1 - (Math.sqrt(f2) - Math.sqrt(f1)) / 0.035), show = Math.min(1, Math.max(0, (noise(gate, u, v) - 0.48) * 6));
    const crack = line * show;
    height[k] = r * 0.7 + noise(oct[4], u, v) * 0.12 - crack * 0.3;
    out[k * 4] = r * 255; out[k * 4 + 1] = crack * 255;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x;
    const dx = height[y * S + ((x + 1) % S)] - height[y * S + ((x + S - 1) % S)];
    const dy = height[((y + 1) % S) * S + x] - height[((y + S - 1) % S) * S + x];
    out[k * 4 + 2] = Math.min(255, Math.max(0, 128 - dx * 900));
    out[k * 4 + 3] = Math.min(255, Math.max(0, 128 - dy * 900));
  }
  return out;
}

let tex: THREE.DataTexture | null = null;
function grain(): THREE.DataTexture {
  if (tex) return tex;
  tex = new THREE.DataTexture(stonePixels(), S, S);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
  return tex;
}

export interface Grain { /** độ rõ vết nứt 0..1 */ crack: number; /** độ nghiêng pháp tuyến */ bump: number; /** độ mạnh loang sáng và nhám */ amount: number }

/** Bọc ngoài vật liệu đã vá (cần `vWp` của `patch`). Gọi trước `gloss`. */
export function stone<M extends THREE.MeshStandardMaterial>(m: M, o: Grain): M {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? patch.toString() : m.customProgramCacheKey();
  const f = (v: number) => v.toFixed(3), map = { value: grain() };
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.uniforms.uStone = STONE; s.uniforms.tStone = map;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uStone; uniform sampler2D tStone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float stLum = 0.; vec3 stTilt = vec3(0.);
if (uStone > 0.) {
  vec3 wn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz), an = abs(wn);
  float onY = step(an.x, an.y) * step(an.z, an.y), onX = (1. - onY) * step(an.z, an.x), onZ = 1. - onY - onX;
  vec2 uv = vWp.xz * onY + vWp.zy * onX + vWp.xy * onZ;
  vec3 tu = vec3(onY + onZ, 0., onX), tv = vec3(0., onX + onZ, onY);
  vec4 g1 = texture2D(tStone, uv / 2.9), g2 = texture2D(tStone, uv / .8 + .37);
  stLum = ((g1.r - .5) * .65 + (g2.r - .5) * .35) * 2. * uStone * ${f(o.amount)};
  vec2 sl = ((g1.ba - .5) * .6 + (g2.ba - .5) * .4) * ${f(o.bump)} * uStone;
  stTilt = tu * sl.x + tv * sl.y;
  diffuseColor.rgb *= 1. + stLum * .22;
  diffuseColor.rgb *= 1. - .4 * g1.g * (1. - smoothstep(.42, .62, g1.r)) * ${f(o.crack)} * uStone;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor - stLum * .17, .08, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uStone > 0.) normal = normalize(normal + (viewMatrix * vec4(stTilt, 0.)).xyz);`);
  };
  m.customProgramCacheKey = () => `${key}|stone${JSON.stringify(o)}`;
  return m;
}
