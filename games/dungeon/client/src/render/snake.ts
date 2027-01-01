// Dây rắn của Asclepius: thân là chuỗi đốt uốn lượn, đầu ở phía đồng đội. Mọi dây chung hai lệnh vẽ (đốt, đầu).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from './paint.ts';

const CAP = 4, SEG = 30, col = new THREE.Color();
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const head = () => mergeGeometries([
  paint(new THREE.OctahedronGeometry(1).scale(0.23, 0.14, 0.33), 0x4fd878),
  paint(new THREE.BoxGeometry(0.08, 0.08, 0.08).translate(-0.12, 0.09, 0.08), 0xfff070), paint(new THREE.BoxGeometry(0.08, 0.08, 0.08).translate(0.12, 0.09, 0.08), 0xfff070),
  paint(new THREE.BoxGeometry(0.035, 0.015, 0.22).rotateY(0.25).translate(-0.025, -0.01, 0.4), 0xff4050), paint(new THREE.BoxGeometry(0.035, 0.015, 0.22).rotateY(-0.25).translate(0.025, -0.01, 0.4), 0xff4050),
]);

export class Snakes {
  readonly root = new THREE.Group();
  private body: THREE.InstancedMesh; private heads: THREE.InstancedMesh;
  private n = 0; private k = 0;
  constructor(private cap = CAP) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x0f5a30, flatShading: true });
    this.body = new THREE.InstancedMesh(paint(new THREE.OctahedronGeometry(1), 0xffffff), mat, cap * SEG); this.heads = new THREE.InstancedMesh(head(), mat, cap);
    for (let i = 0; i < cap * SEG; i++) this.body.setColorAt(i, col.setHex(i % 4 < 2 ? 0x2fbe62 : 0x9ee05a));
    for (const x of [this.body, this.heads]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; this.root.add(x); }
  }
  begin(): void { this.n = this.k = 0; }
  /** từ tay (a) tới đồng đội (b); đầu rắn dừng ngay trước người */
  add(a: THREE.Vector3, b: THREE.Vector3, t: number): void {
    if (this.k >= this.cap) return;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, sx = -dz / len, sz = dx / len, end = Math.max(0.3, 1 - 0.55 / len), waves = Math.max(2, len / 1.1);
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i <= SEG; i++) {
      const u = (i / SEG) * end, wob = Math.sin(u * waves * Math.PI - t * 8) * 0.3 * Math.min(1, Math.sin(u * Math.PI) * 2);
      const x = a.x + dx * u + sx * wob, y = a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 0.35, z = a.z + dz * u + sz * wob;
      if (i) {
        dir.set(x - px, y - py, z - pz);
        const l = dir.length() || 1e-3, r = 0.05 + 0.07 * (i / SEG);
        this.body.setMatrixAt(this.n++, m.compose(p.set((x + px) / 2, (y + py) / 2, (z + pz) / 2), q.setFromUnitVectors(Z, dir.divideScalar(l)), s.set(r, r, l * 0.85)));
      }
      px = x; py = y; pz = z;
    }
    this.heads.setMatrixAt(this.k++, m.compose(p.set(px + dir.x * 0.15, py + dir.y * 0.15, pz + dir.z * 0.15), q, s.setScalar(1)));
  }
  end(): void {
    this.body.count = this.n; this.heads.count = this.k;
    this.body.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true;
  }
  clear(): void { this.n = this.k = 0; this.end(); }
}
