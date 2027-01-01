// Ba mặt Hecate quay quanh người cầm nguyên tố: mặt đang cầm to, sáng và ở phía trước; đổi nguyên tố thì cả vòng xoay.
// Cả nhóm chung hai InstancedMesh (mặt; mắt, miệng, vòng tự sáng); quầng mặt đang cầm là sprite mượn của actors.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '@hub/core/math.ts';
import { SH, type Sprites } from '@hub/core/render/particles.ts';
import type { Elem } from '../../../shared/types.ts';
import { paint } from './paint.ts';

const ELEMS: Elem[] = ['fire', 'ice', 'shock'];
const COLOR: Record<Elem, [number, number, number]> = { fire: [1, 0.45, 0.1], ice: [0.4, 0.8, 1], shock: [0.65, 0.45, 1] };
const STEP = (Math.PI * 2) / 3, CAP = 12;
const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0)), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), white = new THREE.Color(0xffffff);

/** mặt ngà, không nhuộm */
function face(): THREE.BufferGeometry {
  const shape = new THREE.Shape([[-0.17, 0.2], [0.17, 0.2], [0.2, 0.06], [0.14, -0.15], [0, -0.24], [-0.14, -0.15], [-0.2, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)));
  return paint(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), 0xd8c8a8);
}
/** mắt, miệng và vòng mảnh: tự sáng, nhuộm màu nguyên tố */
function lit(): THREE.BufferGeometry {
  const box = (w: number, h: number, x: number, y: number) => paint(new THREE.BoxGeometry(w, h, 0.03).translate(x, y, 0.095), 0xffffff);
  return mergeGeometries([box(0.1, 0.055, -0.08, 0.05), box(0.1, 0.055, 0.08, 0.05), box(0.13, 0.035, 0, -0.11), paint(new THREE.TorusGeometry(0.34, 0.014, 5, 28), 0xffffff)]);
}

/** mặt đang cầm lệch sang bên phía trước (rad so với hướng mặt), không nằm trước ngực */
const SIDE = 1.15;

export class Hecate {
  readonly mesh = new THREE.Group();
  private face = new THREE.InstancedMesh(face(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x2a2018, flatShading: true }), CAP);
  private lit = new THREE.InstancedMesh(lit(), new THREE.MeshBasicMaterial({ vertexColors: true }), CAP);
  private n = 0;
  constructor() {
    for (const x of [this.face, this.lit]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.count = 0; this.mesh.add(x); }
    for (let i = 0; i < CAP; i++) this.lit.setColorAt(i, white);
  }
  begin(): void { this.n = 0; }
  /** `wheel` là góc đang quay của vòng; trả về góc mới để người gọi giữ */
  around(x: number, y: number, z: number, yaw: number, el: Elem, wheel: number, t: number, dt: number, glow: Sprites): number {
    const cur = ELEMS.indexOf(el), to = -cur * STEP;
    wheel += Math.atan2(Math.sin(to - wheel), Math.cos(to - wheel)) * damp(11, dt);
    for (let i = 0; i < 3 && this.n < CAP; i++) {
      const a = yaw + SIDE + wheel + i * STEP, on = i === cur, size = on ? 0.62 : 0.42;
      // treo thấp và xa thân: camera nhìn từ trên xuống nên mặt ở phía gần camera rơi xuống dưới chân, không che tướng
      const mx = x + Math.sin(a) * 1.15, my = y + 0.45 + Math.sin(t * 2.4 + i * 2) * 0.04, mz = z + Math.cos(a) * 1.15;
      this.face.setMatrixAt(this.n, m.compose(p.set(mx, my, mz), q, s.setScalar(size)));
      this.lit.setMatrixAt(this.n, m);
      const [r, g, b] = COLOR[ELEMS[i]];
      this.lit.setColorAt(this.n++, col.setRGB(r, g, b).multiplyScalar(on ? 1.5 : 0.75));
      if (on) glow.push(mx, my, mz - 0.05, SH.GLOW, 0.6, 0.6, r, g, b, 0.4);
    }
    return wheel;
  }
  end(): void {
    this.face.count = this.lit.count = this.n;
    this.face.instanceMatrix.needsUpdate = this.lit.instanceMatrix.needsUpdate = this.lit.instanceColor!.needsUpdate = true;
  }
}
