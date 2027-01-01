// Di vật của phép bay quanh vai người chơi, kèm tim nhỏ của biểu cảm Cảm ơn: hai BatchedMesh dựng sẵn lúc nạp.
import * as THREE from 'three';
import { loadSolids, waitGem } from './assets.ts';

const CAP = 32, HEARTS = 16, SIZE = 0.39;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Vector4();
const WHITE = new THREE.Color(1, 1, 1), PINK = new THREE.Color(1, 0.08, 0.22);

class Batch {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<string, number>();
  private n = 0;
  constructor(geos: [string, THREE.BufferGeometry][], mat: THREE.Material, private cap: number) {
    let v = 3, ix = 3;
    for (const [, g] of geos) { v += g.attributes.position.count; ix += g.index!.count; }
    this.mesh = new THREE.BatchedMesh(cap, v, ix, mat);
    for (const [name, g] of geos) this.ids.set(name, this.mesh.addGeometry(g));
    this.mesh.frustumCulled = false; this.mesh.sortObjects = false;
    for (let i = 0; i < cap && geos.length; i++) { this.mesh.addInstance(0); this.mesh.setColorAt(i, C.set(1, 1, 1, 1)); this.mesh.setVisibleAt(i, false); }
  }
  push(name: string, m: THREE.Matrix4, alpha: number, tint = WHITE): void {
    const id = this.ids.get(name), i = this.n;
    if (id === undefined || i >= this.cap) return;
    this.n++;
    this.mesh.setGeometryIdAt(i, id); this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, C.set(tint.r, tint.g, tint.b, alpha)); this.mesh.setVisibleAt(i, true);
  }
  end(): void { for (let i = this.n; i < this.cap && this.ids.size; i++) this.mesh.setVisibleAt(i, false); this.n = 0; }
}

export class Orbit {
  readonly root = new THREE.Group();
  private solid: Batch | null = null;
  private glow: Batch | null = null;
  private heartGeo: THREE.BufferGeometry | null = null;
  private solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0x1c1826, transparent: true });
  private litMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, color: new THREE.Color(1.7, 1.7, 1.7) });
  private full = false;
  private asked: Promise<void> | null = null;
  /** chỉ tim và viên ngọc chờ; di vật nạp sau bằng `relics()` */
  async load(): Promise<void> {
    if (this.solid) return;
    const heart = (await loadSolids('objs')).get('heart');
    if (this.solid) return;
    this.heartGeo = heart ?? null;
    this.build([]);
  }
  /** nạp di vật rồi dựng lại hai mẻ với cùng vật liệu (shader đã mồi) */
  relics(): Promise<void> {
    return (this.asked ??= Promise.all([loadSolids('relics'), this.load()]).then(([relics]) => { this.build([...relics]); this.full = true; }));
  }
  private build(list: [string, THREE.BufferGeometry][]): void {
    for (const b of [this.solid, this.glow]) if (b) { this.root.remove(b.mesh); b.mesh.dispose(); }
    const wait: [string, THREE.BufferGeometry] = ['wait', waitGem(0.3)];
    this.solid = new Batch([...list.filter(([n]) => !n.endsWith('Glow')), wait], this.solidMat, CAP);
    this.glow = new Batch([...list.filter(([n]) => n.endsWith('Glow')), wait, ...(this.heartGeo ? [['heart', this.heartGeo] as [string, THREE.BufferGeometry]] : [])], this.litMat, CAP + HEARTS);
    this.root.add(this.solid.mesh, this.glow.mesh);
  }
  /** Vòng di vật quanh một người; hơn 4 món thì chia hai tầng. spread 0..1: đang bay toả ra sau khi hồi sinh. */
  ring(boons: readonly string[], x: number, y: number, z: number, t: number, id: number, spread: number, alpha: number): void {
    const n = Math.min(8, boons.length), low = n > 4 ? Math.ceil(n / 2) : n;
    const k = 1 - (1 - spread) ** 3;
    if (n && !this.full) void this.relics();
    for (let i = 0; i < n; i++) {
      const top = i >= low ? 1 : 0, count = top ? n - low : low, j = top ? i - low : i;
      const a = t * 0.7 + id * 1.3 + ((j + top * 0.5) / count) * Math.PI * 2 + (1 - k) * 7, r = (1.12 + top * 0.12) * k;
      P.set(x + Math.cos(a) * r, y + 1.05 + top * 0.6 + Math.sin(t * 2 + i * 1.9 + id) * 0.08, z + Math.sin(a) * r);
      M.compose(P, Q.setFromAxisAngle(UP, Math.sin(t * 1.3 + i) * 0.6), S.setScalar(SIZE * (0.4 + 0.6 * k)));
      if (!this.full) { this.glow?.push('wait', M, alpha); continue; }
      this.solid?.push(`boon_${boons[i]}`, M, alpha);
      this.glow?.push(`boon_${boons[i]}Glow`, M, alpha);
    }
  }
  heart(x: number, y: number, z: number, size: number, turn: number): void {
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.setScalar(size));
    this.glow?.push('heart', M, 1, PINK);
  }
  /** gọi sau khi đã đặt đủ cho khung này */
  end(): void { this.solid?.end(); this.glow?.end(); }
}
