// Dây câu: dải ruy băng bề rộng cố định theo pixel.
import * as THREE from 'three';
import { DECKS } from '../sim/island.ts';

export const SEG = 24;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Chỗ dây a → b (võng `sag` ở giữa) vắt qua mép sàn cầu hoặc dây thừng chăng dọc hai bên; trả phần đường đi 0..1 tới đó, 0 = không chạm sàn. */
export function dockEdge(a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, sag = 0): number {
  const dx = b.x - a.x, dz = b.z - a.z; let far = 0;
  for (const k of DECKS) {
    const x0 = k.x0 - 0.06, x1 = k.x1 + 0.06, z0 = k.z0 - 0.06, z1 = k.z1 + 0.06;
    let s0 = 0, s1 = 1;
    for (const [p, d, lo, hi] of [[a.x, dx, x0, x1], [a.z, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) s1 = -1; continue; }
      const u = (lo - p) / d, w = (hi - p) / d; s0 = Math.max(s0, Math.min(u, w)); s1 = Math.min(s1, Math.max(u, w));
    }
    if (s1 <= s0 || s1 >= 1 || s1 <= far) continue; // không cắt sàn, hoặc đầu kia còn ở trên sàn
    const x = a.x + dx * s1, z = a.z + dz * s1;
    // hai bên có thừng cao 0,24 m; mép trước trống, chỉ cao dần khi sát cọc góc
    const side = Math.min(x - x0, x1 - x), y = k.y + 0.03 + 0.24 * (1 - clamp01(side / 0.5));
    if (a.y + (b.y - a.y) * s1 - sag * 4 * s1 * (1 - s1) < y) { far = s1; out.set(x, y, z); }
  }
  return far;
}

export class FishLine {
  readonly points = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
  readonly mesh: THREE.Mesh;
  /** điểm tì lên mép sàn, chỉ đúng khi bent */ readonly touch = new THREE.Vector3();
  bent = false;
  readonly color = new THREE.Color(0xf6ecd0);
  private pos = new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3);
  private nxt = new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3);

  constructor() {
    const g = new THREE.BufferGeometry(), side = new Float32Array((SEG + 1) * 2), idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setAttribute('position', this.pos); g.setAttribute('nxt', this.nxt); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    const res = new THREE.Vector2(), size = { value: res }, width = { value: 1.5 };
    const m = new THREE.ShaderMaterial({
      uniforms: { color: { value: this.color }, res: size, width },
      vertexShader: `attribute vec3 nxt; attribute float side; uniform vec2 res; uniform float width;
        void main(){
          vec4 a = viewMatrix * vec4(position,1.0), b = viewMatrix * vec4(nxt,1.0);
          a.z = min(a.z,-0.06); b.z = min(b.z,-0.06);
          vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
          vec2 d = (cb.xy/cb.w - ca.xy/ca.w) * res; d = d / max(length(d), 1e-4);
          ca.xy += vec2(-d.y, d.x) * side * width / res * ca.w;
          gl_Position = ca; }`,
      fragmentShader: `uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0);
        #include <colorspace_fragment>
      }`,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = (r) => {
      r.getDrawingBufferSize(res); const w = res.x, t = r.getRenderTarget(); // độ phân giải động: bộ đệm vẽ nhỏ hơn canvas
      if (t) res.set(t.width, t.height);
      width.value = (1.6 * r.getPixelRatio() * res.x) / w;
    };
  }
  /** Rải points từ a tới b, võng `sag` mét ở giữa; vướng sàn cầu thì gập qua mép, phần trên sàn không lún xuống gỗ. */
  lay(a: THREE.Vector3, b: THREE.Vector3, sag: number): void {
    const s = dockEdge(a, b, this.touch, sag); this.bent = s > 0;
    const c = this.touch, d = this.bent ? a.distanceTo(c) : 0, n = this.bent ? Math.min(SEG - 1, Math.max(1, Math.round((SEG * d) / (d + c.distanceTo(b))))) : 0;
    const s0 = sag * s * s, s1 = sag * (1 - s) ** 2; // hai nửa của cùng một đường võng, nên lúc vừa chạm mép dây không giật
    for (let i = 0; i <= SEG; i++) {
      const p = this.points[i], k = i < n ? i / n : (i - n) / (SEG - n);
      if (i < n) p.lerpVectors(a, c, k); else p.lerpVectors(this.bent ? c : a, b, k);
      p.y -= (i < n ? s0 : s1) * 4 * k * (1 - k);
      if (i < n) p.y = Math.max(p.y, c.y);
    }
  }
  /** đẩy points lên GPU */
  commit(): void {
    for (let i = 0; i <= SEG; i++) {
      const p = this.points[i], last = i === SEG, q = this.points[last ? i - 1 : i + 1];
      // điểm cuối: phản chiếu điểm trước để giữ hướng
      const nx = last ? 2 * p.x - q.x : q.x, ny = last ? 2 * p.y - q.y : q.y, nz = last ? 2 * p.z - q.z : q.z;
      for (let j = 0; j < 2; j++) { this.pos.setXYZ(i * 2 + j, p.x, p.y, p.z); this.nxt.setXYZ(i * 2 + j, nx, ny, nz); }
    }
    this.pos.needsUpdate = this.nxt.needsUpdate = true;
  }
}
