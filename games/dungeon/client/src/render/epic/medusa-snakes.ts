// Rắn của Medusa: một lô đốt thân và một lô đầu, dựng lại mỗi khung. Điểm dọc thân ghi sẵn vào `P` nên không cấp phát.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from '../paint.ts';
import { inkStd } from '../tele.ts';

const BODY = 2600, HEADS = 64, BITES = 12;
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(), eu = new THREE.Euler();
/** đầu rắn há miệng, mõm về +Z: sọ nêm, hàm dưới trễ xuống, họng đỏ, hai nanh, hai mắt */
const head = () => mergeGeometries([
  paint(new THREE.SphereGeometry(0.17, 9, 6).scale(1.15, 0.65, 1.55).rotateX(-0.22).translate(0, 0.1, 0.1), 0x6cc838),
  paint(new THREE.SphereGeometry(0.13, 8, 5).scale(1.1, 0.42, 1.55).rotateX(0.52).translate(0, -0.11, 0.07), 0xc8e870),
  paint(new THREE.SphereGeometry(0.17, 6, 4).scale(1.1, 0.8, 1).translate(0, 0, -0.12), 0x4aa832),
  paint(new THREE.ConeGeometry(0.1, 0.3, 4).rotateX(Math.PI / 2).scale(1, 0.35, 1).translate(0, -0.015, 0.06), 0xc02838),
  ...[-1, 1].map((k) => paint(new THREE.OctahedronGeometry(0.06).scale(1, 0.7, 1.4).translate(k * 0.14, 0.15, 0.04), 0xffffa0)),
  ...[-1, 1].map((k) => paint(new THREE.ConeGeometry(0.028, 0.18, 4).rotateX(Math.PI).translate(k * 0.07, -0.02, 0.22), 0xffffff)),
].map((g) => (g.index ? g.toNonIndexed() : g)));
// đầu nêm của con rắn nhịp ba: dài 1 (gáy z = 0, mũi z = 1), rộng tối đa 1, nhìn từ trên
/** tấm dày `t` theo đường viền nửa bên [x, z] (đối xứng qua trục), mặt dưới ở độ cao `y` */
const slab = (half: [number, number][], y: number, t: number, c: number) => {
  const pts = [...half, ...[...half].reverse().map(([x, z]) => [-x, z])].map(([x, z]) => new THREE.Vector2(x, z));
  return paint(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + t, 0), c);
};
const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)));
/** hàm trên: gáy bạnh, mõm nhọn ngắn hơn hàm dưới, gờ mày, mắt sáng, hai nanh chìa ra ngoài mép */
const upperJaw = () => merge([
  slab([[0.17, 0], [0.5, 0.16], [0.2, 0.36], [0.1, 0.46], [0.015, 0.66]], 0, 0.08, 0x5cbc34),
  slab([[0.1, 0.03], [0.2, 0.18], [0.06, 0.44], [0.01, 0.56]], 0.08, 0.06, 0x3f9a28),
  ...[-1, 1].map((k) => paint(new THREE.BoxGeometry(0.09, 0.08, 0.3).rotateY(-k * 0.6).translate(k * 0.2, 0.18, 0.22), 0x143e10)),
  ...[-1, 1].map((k) => paint(new THREE.OctahedronGeometry(0.1).scale(1, 0.7, 1.35).rotateY(-k * 0.6).translate(k * 0.27, 0.13, 0.3), 0xfffc90)),
  ...[-1, 1].map((k) => paint(new THREE.ConeGeometry(0.06, 0.34, 4).rotateX(Math.PI / 2 + 0.2).translate(k * 0.17, 0.01, 0.6), 0xffffff)),
]);
/** hàm dưới: dài và rộng hơn hàm trên để nhìn từ trên thấy cả khoang miệng, viền xanh, lòng sẫm */
const lowerJaw = () => merge([
  slab([[0.16, 0.12], [0.48, 0.48], [0.37, 0.76], [0.05, 1]], -0.08, 0.08, 0x8ccc48),
  slab([[0.1, 0.2], [0.41, 0.48], [0.31, 0.74], [0.025, 0.94]], 0, 0.012, 0x3a0612),
  ...[-1, 1].map((k) => paint(new THREE.BoxGeometry(0.03, 0.015, 0.2).rotateY(k * 0.25).translate(k * 0.025, 0.018, 0.8), 0xf03858)),
]);
/** một đốt thân: lưng sẫm, bụng nhạt */
function segment(radial: number): THREE.BufferGeometry {
  const g = paint(new THREE.CylinderGeometry(1, 1, 1, radial, 1, true).rotateX(Math.PI / 2), 0xffffff), P = g.attributes.position, C = g.attributes.color;
  for (let i = 0; i < P.count; i++) { const k = 1 - 0.28 * Math.max(0, P.getY(i)) + 0.45 * Math.max(0, -P.getY(i)); C.setXYZ(i, k, k, k * 0.8); }
  return g;
}

export class Serpents {
  readonly root = new THREE.Group();
  /** điểm dọc con rắn sắp vẽ */ readonly P = Array.from({ length: 48 }, () => new THREE.Vector3());
  private body: THREE.InstancedMesh; private heads: THREE.InstancedMesh; private n = 0; private k = 0; private round: THREE.BufferGeometry[];
  private upper: THREE.InstancedMesh; private lower: THREE.InstancedMesh; private b = 0;
  constructor() {
    const mat = inkStd(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: 0x16400a }));
    this.round = [segment(8), segment(4)];
    this.body = new THREE.InstancedMesh(this.round[0], mat, BODY);
    this.heads = new THREE.InstancedMesh(head(), mat, HEADS);
    this.upper = new THREE.InstancedMesh(upperJaw(), mat, BITES); this.lower = new THREE.InstancedMesh(lowerJaw(), mat, BITES);
    for (let i = 0; i < BODY; i++) this.body.setColorAt(i, col.setHex(i % 2 ? 0x44a02e : 0x62c034));
    for (const x of [this.body, this.heads, this.upper, this.lower]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; this.root.add(x); }
  }
  /** thưa: đông rắn thì thân bốn cạnh cho đỡ tam giác */
  begin(thin = false): void { this.n = this.k = this.b = 0; this.body.geometry = this.round[thin ? 1 : 0]; }
  /** thân qua `len` điểm đầu của P, bán kính r0 → r1; `big` là cỡ đầu, 0 = không đầu */
  lay(len: number, r0: number, r1: number, big: number): void {
    for (let i = 1; i < len && this.n < BODY; i++) {
      const a = this.P[i - 1], b = this.P[i], l = d.subVectors(b, a).length();
      if (l < 1e-4) continue;
      const r = r0 + ((r1 - r0) * i) / (len - 1);
      this.body.setMatrixAt(this.n++, m.compose(p.addVectors(a, b).multiplyScalar(0.5), q.setFromUnitVectors(Z, d.divideScalar(l)), s.set(r, r, l * 1.12)));
    }
    if (big > 0 && len > 1 && this.k < HEADS) {
      const a = this.P[len - 2], b = this.P[len - 1];
      d.subVectors(b, a).normalize();
      this.heads.setMatrixAt(this.k++, m.compose(p.copy(b).addScaledVector(d, 0.15 * big), q.setFromUnitVectors(Z, d), s.setScalar(big)));
    }
  }
  /** đầu rắn nhịp ba: gáy ở (x, y, z), quay theo `yaw`, dài `len`, rộng `w`; `gape` 1 há, 0 ngậm */
  bite(x: number, y: number, z: number, yaw: number, len: number, w: number, gape: number): void {
    if (this.b >= BITES) return;
    q.setFromEuler(eu.set(0, yaw, 0));
    this.upper.setMatrixAt(this.b, m.compose(p.set(x, y + 0.02 * gape, z), q, s.set(w, len, len)));
    // ngậm thì hàm dưới thu vào nấp dưới hàm trên
    this.lower.setMatrixAt(this.b++, m.compose(p.set(x, y - 0.03 - 0.06 * gape, z), q, s.set(w * (0.62 + 0.38 * gape), len, len * (0.8 + 0.2 * gape))));
  }
  end(): void {
    this.upper.count = this.lower.count = this.b;
    if (this.b) this.upper.instanceMatrix.needsUpdate = this.lower.instanceMatrix.needsUpdate = true;
    this.body.count = this.n; this.heads.count = this.k;
    if (this.n) this.body.instanceMatrix.needsUpdate = true;
    if (this.k) this.heads.instanceMatrix.needsUpdate = true;
  }
}
