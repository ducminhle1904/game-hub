// Xe rồng Helios: cỗ xe vàng do hai rồng có cánh kéo. Mũi rồng ở z = 0, nhìn về +Z: đó là mép trước của đòn server.
// Cả bể vẽ bằng hai InstancedMesh (thân, cánh), không dựng gì lúc đang đánh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HELIOS } from '../../../shared/config.ts';
import { paint } from './paint.ts';
import { inkStd } from './tele.ts';

const CAP = 4;
const GOLD = 0xd8a028, HI = 0xf0c860, RED = 0xc4401c, SCALE = 0x2fae6a, BELLY = 0xe8d470;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
function body(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s * 0.72;
    parts.push(
      // đầu dài, sừng, mắt
      paint(new THREE.ConeGeometry(0.36, 0.7, 5).rotateX(Math.PI / 2).translate(x, 1.4, -0.35), SCALE),
      box(0.07, 0.07, 0.38, x - 0.13, 1.57, -0.72, HI), box(0.07, 0.07, 0.38, x + 0.13, 1.57, -0.72, HI),
      box(0.09, 0.09, 0.09, x - 0.15, 1.46, -0.48, 0xfff4c0), box(0.09, 0.09, 0.09, x + 0.15, 1.46, -0.48, 0xfff4c0),
      paint(new THREE.OctahedronGeometry(0.22).translate(x, 1.15, -0.72), SCALE),
      paint(new THREE.OctahedronGeometry(0.24).translate(x, 0.95, -0.98), BELLY),
      paint(new THREE.OctahedronGeometry(0.4).scale(0.9, 0.8, 1.35).translate(x, 0.92, -1.42), SCALE),
      paint(new THREE.OctahedronGeometry(0.23).translate(x * 0.85, 0.82, -1.98), SCALE),
      paint(new THREE.ConeGeometry(0.15, 0.8, 4).rotateX(-Math.PI / 2).translate(x * 0.7, 0.75, -2.45), SCALE),
      // dây cương
      box(0.05, 0.05, 1.5, x * 0.6, 0.95, -2.2, RED),
      // bánh xe
      paint(new THREE.TorusGeometry(0.55, 0.11, 5, 10).rotateY(Math.PI / 2).translate(s * 1.02, 0.58, -3.15), GOLD),
      box(0.08, 0.95, 0.08, s * 1.02, 0.58, -3.15, HI), box(0.08, 0.08, 0.95, s * 1.02, 0.58, -3.15, HI),
      box(0.12, 0.62, 1.0, s * 0.68, 0.98, -3.2, GOLD),
    );
  }
  parts.push(
    box(1.5, 0.16, 1.1, 0, 0.66, -3.2, RED),
    box(1.5, 0.75, 0.14, 0, 1.05, -2.7, GOLD),
    box(1.6, 0.12, 0.2, 0, 1.46, -2.7, HI),
    // mặt trời sau lưng xe
    paint(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 10).rotateX(Math.PI / 2 - 0.5).translate(0, 1.4, -3.85), HI),
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 1.5 - Math.PI * 0.75;
    parts.push(paint(new THREE.ConeGeometry(0.12, 0.5, 4).translate(0, 0.86, 0).rotateZ(a).rotateX(-0.5).translate(0, 1.4, -3.85), GOLD));
  }
  return mergeGeometries(parts);
}
/** cánh bản lề ở x = 0, xoè về +X */
function wing(): THREE.BufferGeometry {
  const v = [0, 0, 0.35, 1.5, 0.12, 0.1, 0.9, 0, -0.25, 0, 0, 0.35, 0.9, 0, -0.25, 0, 0, -0.3, 0.9, 0, -0.25, 1.5, 0.12, 0.1, 1.15, 0.02, -0.75];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return paint(g, 0x58c890);
}

export interface Ride { on: boolean; /** giây từ lúc xuất phát */ t: number; x: number; z: number; dx: number; dz: number; yaw: number; len: number; /** mét đã thả tàn lửa */ laid: number; /** mép trước hiện tại */ front: number }
const OUT = 0.22, q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), m = new THREE.Matrix4(), w = new THREE.Matrix4();

export class Chariots {
  readonly root = new THREE.Group();
  readonly list: Ride[] = Array.from({ length: CAP }, () => ({ on: false, t: 0, x: 0, z: 0, dx: 0, dz: 1, yaw: 0, len: 0, laid: 0, front: 0 }));
  private body: THREE.InstancedMesh; private wings: THREE.InstancedMesh;
  constructor() {
    const mat = inkStd(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25, emissive: 0x3a2204, flatShading: true, side: THREE.DoubleSide }));
    this.body = new THREE.InstancedMesh(body(), mat, CAP); this.wings = new THREE.InstancedMesh(wing(), mat, CAP * 4);
    for (const x of [this.body, this.wings]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; this.root.add(x); }
  }
  start(x: number, z: number, yaw: number, len: number): void {
    const r = this.list.find((k) => !k.on) ?? this.list[0];
    r.on = true; r.t = 0; r.x = x; r.z = z; r.yaw = yaw; r.dx = Math.sin(yaw); r.dz = Math.cos(yaw); r.len = len; r.laid = 0; r.front = 0;
  }
  update(dt: number): void {
    let n = 0, k = 0;
    for (const r of this.list) {
      if (!r.on) continue;
      r.t += dt;
      r.front = Math.min(r.len, r.t * HELIOS.speed);
      // tới cuối đường thì bốc lên trời và thu nhỏ
      const out = Math.max(0, r.t - r.len / HELIOS.speed) / OUT;
      if (out >= 1) { r.on = false; continue; }
      const grow = Math.min(1, 0.4 + r.t * 10) * (1 - out * out);
      m.compose(p.set(r.x + r.dx * r.front, out * 2.5, r.z + r.dz * r.front), q.setFromEuler(e.set(-out * 0.5, r.yaw, 0, 'YXZ')), s.setScalar(grow));
      this.body.setMatrixAt(n++, m);
      const flap = Math.sin(r.t * 13) * 0.4 + 0.15;
      for (const side of [-1, 1]) for (const dragon of [-0.72, 0.72]) {
        // hai cánh mỗi rồng; cánh trong nhỏ hơn cho khỏi đan vào nhau
        const size = Math.sign(dragon) === side ? 1 : 0.55;
        w.compose(p.set(dragon + side * 0.18, 1.15, -1.4), q.setFromEuler(e.set(0, side > 0 ? 0 : Math.PI, flap)), s.setScalar(size));
        this.wings.setMatrixAt(k++, w.premultiply(m));
      }
    }
    this.body.count = n; this.wings.count = k;
    this.body.instanceMatrix.needsUpdate = this.wings.instanceMatrix.needsUpdate = true;
  }
  clear(): void { for (const r of this.list) r.on = false; this.body.count = this.wings.count = 0; }
}
