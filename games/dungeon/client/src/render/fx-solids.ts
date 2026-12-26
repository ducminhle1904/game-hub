// Khối 3D của hiệu ứng: gai băng, mảnh vỡ, thiên thạch, mũi tên. Mỗi loại một InstancedMesh cố định.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface Body {
  on: boolean; t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; grav: number;
  rx: number; ry: number; rz: number; spin: number; sx: number; sy: number; sz: number; /** mọc lên rồi thụt xuống */ grow: boolean;
  /** quay đầu theo vận tốc */ aim: boolean;
}
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color();

export class Solids {
  readonly mesh: THREE.InstancedMesh;
  private list: Body[];
  private next = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) this.mesh.setColorAt(i, col.set(0xffffff));
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.list = Array.from({ length: cap }, () => ({ on: false, t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, rx: 0, ry: 0, rz: 0, spin: 0, sx: 1, sy: 1, sz: 1, grow: false, aim: false }));
  }
  /** Lấy một khối (ghi đè cái cũ nhất nếu đầy) rồi chỉnh trường trên đó. */
  spawn(x: number, y: number, z: number, life: number, color = 0xffffff): Body {
    const i = this.next++ % this.list.length, b = this.list[i];
    b.on = true; b.t = 0; b.life = life; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = b.grav = b.rx = b.ry = b.rz = b.spin = 0; b.sx = b.sy = b.sz = 1; b.grow = b.aim = false;
    this.colors[i] = color;
    return b;
  }
  private colors: number[] = [];
  update(dt: number): void {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; continue; }
      if (b.t < 0) continue;
      b.vy -= b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.grav && b.y < 0.06 && b.vy < 0) { b.y = 0.06; b.vy *= -0.35; b.vx *= 0.55; b.vz *= 0.55; b.spin *= 0.5; }
      b.rx += b.spin * dt; b.rz += b.spin * 0.7 * dt;
      const left = b.life - b.t;
      const k = b.grow ? Math.min(1, b.t / 0.14) : 1, out = Math.min(1, left / 0.25);
      if (b.aim) q.setFromUnitVectors(Z, dir.set(b.vx, b.vy, b.vz).normalize()); else q.setFromEuler(e.set(b.rx, b.ry, b.rz, 'YXZ'));
      // gai băng bật quá đà một chút rồi mới đứng
      const pop = b.grow ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : out;
      s.set(b.sx * out, b.sy * pop * (b.grow ? out : 1), b.sz * out);
      this.mesh.setMatrixAt(n, m.compose(p.set(b.x, b.y, b.z), q, s));
      this.mesh.setColorAt(n, col.setHex(this.colors[i]));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  clear(): void { for (const b of this.list) b.on = false; this.mesh.count = 0; }
}

const paint = (g: THREE.BufferGeometry, c: number) => {
  const n = g.toNonIndexed(), a = new Float32Array(n.attributes.position.count * 3);
  col.set(c);
  for (let i = 0; i < a.length; i += 3) col.toArray(a, i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
};
export function makeSolids() {
  const arrow = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.028, 0.028, 0.8, 5).rotateX(Math.PI / 2), 0x8a5a34),
    paint(new THREE.ConeGeometry(0.085, 0.24, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), 0xdfe6f2),
    paint(new THREE.BoxGeometry(0.19, 0.012, 0.22).translate(0, 0, -0.34), 0xf4efe2),
    paint(new THREE.BoxGeometry(0.012, 0.19, 0.22).translate(0, 0, -0.34), 0xd8574a),
  ]);
  const spike = new THREE.ConeGeometry(0.5, 1, 5, 1).translate(0, 0.5, 0);
  return {
    spikes: new Solids(spike, new THREE.MeshStandardMaterial({ color: 0xbfeaff, emissive: 0x1d6fb0, emissiveIntensity: 0.55, roughness: 0.12, flatShading: true }), 96),
    shards: new Solids(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: 0.25, flatShading: true, emissive: 0x333333 }), 160),
    rocks: new Solids(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x4a2a22, emissive: 0xff5a10, emissiveIntensity: 1.1, flatShading: true }), 12),
    arrows: new Solids(arrow, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x2a2418 }), 96),
  };
}
