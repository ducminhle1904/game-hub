// Ba kho vẽ: phố (đứng yên), cây, đồ chuyển động. Mỗi kho một `BatchedMesh`, một lệnh vẽ; three tự bỏ món ngoài khung hình, cho cả lượt bóng.
import * as THREE from 'three';
import type { Mesh } from '../build/mesh.ts';

const sat = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
/** 32 byte một đỉnh */
export function geometry(m: Mesh, wall = true): THREE.BufferGeometry {
  const n = m.p.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), T = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { N[i * 4 + j] = Math.round(m.n[i * 3 + j] * 127); } for (let j = 0; j < 4; j++) { C[i * 4 + j] = sat(m.c[i * 4 + j]); T[i * 4 + j] = m.t[i * 4 + j]; } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
  if (wall) { g.setAttribute('aWall', new THREE.BufferAttribute(new Float32Array(m.w), 2)); g.setAttribute('aTag', new THREE.BufferAttribute(T, 4)); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.i), 1)); return g;
}
export class Store extends THREE.BatchedMesh {
  private readonly geo: number[] = []; readonly size: number[] = []; /** byte trên GPU */ bytes = 0;
  constructor(list: THREE.BufferGeometry[], max: number, mat: THREE.Material, name: string) {
    super(max, list.reduce((s, g) => s + g.attributes.position.count, 0), list.reduce((s, g) => s + g.index!.count, 0), mat); this.name = name; this.castShadow = this.receiveShadow = true; this.frustumCulled = false; this.sortObjects = false;
    for (const g of list) { this.geo.push(this.addGeometry(g)); this.size.push(g.index!.count / 3); for (const a of [...Object.values(g.attributes), g.index!]) this.bytes += (a as THREE.BufferAttribute).array.byteLength; g.dispose(); }
  }
  put(kind: number, m: THREE.Matrix4, color?: THREE.Color): number { const i = this.addInstance(this.geo[kind]); this.setMatrixAt(i, m); if (color) this.setColorAt(i, color); return i; }
  swap(i: number, kind: number): void { if (this.getGeometryIdAt(i) !== this.geo[kind]) this.setGeometryIdAt(i, this.geo[kind]); }
}
/** ảnh ánh đèn đường hắt xuống đất, mỗi ô chừng 1 m */
export function lampMap(lamps: readonly (readonly [number, number])[], x0: number, z0: number, w: number, d: number): THREE.DataTexture {
  const W = Math.round(w / 1.2), H = Math.round(d / 1.2), a = new Float32Array(W * H), R = 14; for (const [x, z] of lamps) { const u = ((x - x0) / w) * W, v = ((z - z0) / d) * H; for (let j = Math.max(0, Math.floor(v - R)); j < Math.min(H, v + R); j++) for (let i = Math.max(0, Math.floor(u - R)); i < Math.min(W, u + R); i++) { const q = Math.hypot(i + 0.5 - u, j + 0.5 - v) / R; if (q < 1) a[j * W + i] += (1 - q * q) ** 3 * 0.5; } }
  const t = new THREE.DataTexture(Uint8Array.from(a, (v) => Math.min(255, v * 255)), W, H, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
