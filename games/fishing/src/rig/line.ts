// Dây câu: dải ruy băng bề rộng cố định theo pixel.
import * as THREE from 'three';

export const SEG = 24;
export class FishLine {
  readonly points = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
  readonly mesh: THREE.Mesh;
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
    this.mesh.onBeforeRender = (r) => { r.getDrawingBufferSize(res); width.value = 1.6 * r.getPixelRatio(); };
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
