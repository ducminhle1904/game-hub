// Miếng phẳng ôm theo mặt đất: một mesh, mỗi ô một bản của cùng lưới, đỉnh lấy độ cao thật. Không cấp phát khi vẽ.
import * as THREE from 'three';
import { bend } from './bend.ts';

export type Height = (x: number, z: number) => number;
const LIFT = 0.04;

/** lưới cols x rows ô; at(u, v) 0..1 trả điểm [x, z] trong hệ của miếng */
export function patchGrid(cols: number, rows: number, at: (u: number, v: number) => readonly [number, number], xz: number[] = [], idx: number[] = []): { xz: number[]; idx: number[] } {
  const base = xz.length / 2;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) xz.push(...at(i / cols, j / rows));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = base + j * (cols + 1) + i, b = a + cols + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { xz, idx };
}

export class Drape {
  readonly mesh: THREE.Mesh;
  /** null: coi như đất phẳng ở độ cao truyền vào */ height: Height | null = null;
  private readonly pos: THREE.BufferAttribute;
  private readonly col: THREE.BufferAttribute;
  private readonly n: number;

  constructor(private readonly shape: { xz: number[]; idx: number[] }, max: number, mat: THREE.MeshBasicMaterialParameters) {
    this.n = shape.xz.length / 2;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(this.n * max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(this.n * max * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col);
    g.setIndex(Array.from({ length: max }, (_, s) => shape.idx.map((i) => i + s * this.n)).flat());
    // lùi độ sâu về phía camera: lưới đất vẽ thưa hơn hàm độ cao vài phân thì vẫn không chớp
    this.mesh = new THREE.Mesh(g, bend(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, ...mat })));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  place(slot: number, x: number, y: number, z: number, yaw: number, sx: number, sz: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), a = this.pos.array as Float32Array, xz = this.shape.xz;
    for (let i = 0; i < this.n; i++) {
      const lx = xz[i * 2] * sx, lz = xz[i * 2 + 1] * sz, wx = x + lx * c + lz * s, wz = z - lx * s + lz * c, o = (slot * this.n + i) * 3;
      a[o] = wx; a[o + 1] = (this.height ? this.height(wx, wz) : y) + LIFT; a[o + 2] = wz;
    }
    this.pos.needsUpdate = true;
  }
  tint(slot: number, color: THREE.Color): void {
    for (let i = 0; i < this.n; i++) color.toArray(this.col.array as Float32Array, (slot * this.n + i) * 3);
    this.col.needsUpdate = true;
  }
  /** dồn các đỉnh về một điểm: không còn gì để vẽ */
  hide(slot: number): void {
    (this.pos.array as Float32Array).fill(0, slot * this.n * 3, (slot + 1) * this.n * 3);
    this.pos.needsUpdate = true;
  }
  /** số ô đầu cần vẽ */
  show(top: number): void { this.mesh.visible = top > 0; this.mesh.geometry.setDrawRange(0, top * this.shape.idx.length); }
}
