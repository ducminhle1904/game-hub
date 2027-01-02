// Ánh sáng trời cho bản WebGPU: cùng cách gọi với `skyProbe` của env.ts, nhưng tô ra ảnh trải phẳng ở CPU rồi để three lọc theo độ nhám. Chỉ nạp cùng `webgpu-pipeline.ts`.
import * as THREE from 'three/webgpu';
import type { SkyLight, SkyProbe } from './env.ts';

const W = 64, H = 32, smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Màu trời theo hướng nhìn, cùng công thức với `SKY` ở env.ts. */
export function skyColor(o: SkyLight, d: THREE.Vector3, out: THREE.Color): THREE.Color {
  const sun = smooth(0.8, 0.98, d.dot(A.set(...o.sunDir).normalize())) * 2;
  out.set(o.horizon).lerp(C.set(o.sky), smooth(0, 0.7, d.y)); C.set(o.ground); out.lerpColors(C, out, smooth(-0.25, 0, d.y)); C.set(o.sunColor);
  out.r += C.r * sun; out.g += C.g * sun; out.b += C.b * sun; return out;
}
const A = new THREE.Vector3(), C = new THREE.Color();
export function gpuSkyProbe(): SkyProbe {
  let tex: THREE.DataTexture | null = null; const d = new THREE.Vector3(), c = new THREE.Color();
  return {
    update(o) {
      if (!tex) { tex = new THREE.DataTexture(new Float32Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.FloatType, THREE.EquirectangularReflectionMapping); tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; }
      const px = tex.image.data as Float32Array;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = ((y + 0.5) / H - 0.5) * Math.PI, a = ((x + 0.5) / W - 0.5) * Math.PI * 2; skyColor(o, d.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)), c); px.set([c.r, c.g, c.b, 1], (y * W + x) * 4); }
      tex.needsUpdate = true; tex.needsPMREMUpdate = true; return tex;
    },
    get texture() { return tex; },
    dispose() { tex?.dispose(); tex = null; },
  };
}
