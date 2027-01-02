// Gộp mọi món tương tác vào vài BatchedMesh: cây Object3D của món vẫn giữ để diễn, mỗi khung chép ma trận và ẩn hiện sang.
import * as THREE from 'three';
import { cullShadow } from './shadow-cull.ts';
import { createObj, loadObjs } from './stage-objs.ts';
import type { ObjKind } from '../../../shared/types.ts';
import type { WildLook } from './looks.ts';

const KINDS: ObjKind[] = ['door', 'plate', 'crate', 'oil', 'barrel', 'mirror', 'beam', 'crystal', 'altar', 'lever', 'brazier', 'chest', 'camp', 'stairs', 'crack', 'heart', 'gate', 'coffin', 'candle', 'glass', 'cloth', 'grate', 'pylon', 'valve', 'key', 'stand', 'lureplate', 'lantern', 'hook', 'statue', 'lock', 'tree', 'notch', 'thorn', 'stalk', 'bamboo', 'soul', 'shrine', 'drum', 'bone', 'blade', 'ball', 'goal', 'kieu', 'turn', 'censer', 'burrow'];
const CAPACITY = 700, OFF_LAYER = 31;

/** mọi món phát sáng chung một vật liệu, màu đặt theo từng món */
const GLOW = new THREE.MeshBasicMaterial();
const keyOf = (m: THREE.Material): THREE.Material => (m instanceof THREE.MeshBasicMaterial ? GLOW : m);
const sample = (kind: ObjKind, wild?: WildLook, alt = false) => createObj({ id: 0, kind, x: 0, z: 0, r: 0, st: 0, v: 0, room: 0 }, wild, alt);
const warmed = new Set<ObjKind>();
/** Tạo sẵn hình từng loại món, mỗi nhịp một loại. Gọi lúc còn ở menu để bấm xuống hầm không khựng; gọi lại thì chỉ làm loại còn thiếu. kit: đã nạp kit.glb, tường nứt mới có hình. */
export async function warmObjs(kit: boolean): Promise<void> {
  await loadObjs();
  for (const kind of KINDS) {
    if (warmed.has(kind) || (kind === 'crack' && !kit)) continue;
    warmed.add(kind); sample(kind); await new Promise((r) => setTimeout(r, 30));
  }
}
const batchable = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => o instanceof THREE.Mesh && !(o.material instanceof THREE.ShaderMaterial);

export class ObjBatch {
  private batches = new Map<THREE.Material, { mesh: THREE.BatchedMesh; geos: Map<THREE.BufferGeometry, number> }>();
  private items: { src: THREE.Mesh; mesh: THREE.BatchedMesh; id: number }[] = [];

  /** Dựng thử mỗi loại một món để biết trước mọi hình, món sinh thêm giữa trận vẫn đủ chỗ. kit: đã nạp kit.glb; tường nứt lấy hình ở đó nên tầng không nạp thì bỏ qua. */
  constructor(parent: THREE.Object3D, wild?: WildLook, kit = true) {
    const found = new Map<THREE.Material, { geos: Set<THREE.BufferGeometry>; cast: boolean }>();
    const all = KINDS.filter((k) => kit || k !== 'crack').map((k) => sample(k, wild));
    if (wild) all.push(sample('tree', wild, true), sample('camp', wild, true));
    for (const v of all) v.root.traverse((o) => {
      if (!batchable(o)) return;
      const k = keyOf(o.material);
      let f = found.get(k);
      if (!f) found.set(k, (f = { geos: new Set(), cast: o.castShadow }));
      f.geos.add(o.geometry);
    });
    for (const [mat, f] of found) {
      let v = 0, ix = 0;
      for (const g of f.geos) { v += g.attributes.position.count; ix += g.index?.count ?? 0; }
      const mesh = new THREE.BatchedMesh(CAPACITY, v, Math.max(1, ix), mat);
      mesh.castShadow = f.cast; cullShadow(mesh); mesh.receiveShadow = mat !== GLOW; mesh.sortObjects = false;
      // khối bao của cả mẻ tính một lần, lúc món còn ẩn chưa có chỗ đứng: để nguyên thì món hiện ra sau (màn sáng lối ra) bị cắt mất. Từng món vẫn tự loại
      mesh.frustumCulled = false;
      const geos = new Map<THREE.BufferGeometry, number>();
      for (const g of f.geos) geos.set(g, mesh.addGeometry(g));
      this.batches.set(mat, { mesh, geos });
      parent.add(mesh);
    }
  }
  add(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (!batchable(o) || this.items.length >= CAPACITY) return;
      const b = this.batches.get(keyOf(o.material));
      if (!b) return; // vật liệu riêng (tượng đá có khung xương): tự vẽ, không vào mẻ
      const id = b.mesh.addInstance(b.geos.get(o.geometry)!);
      if (b.mesh.material === GLOW) b.mesh.setColorAt(id, (o.material as THREE.MeshBasicMaterial).color);
      if (o.userData.tint) b.mesh.setColorAt(id, o.userData.tint as THREE.Color);
      o.layers.set(OFF_LAYER);
      this.items.push({ src: o, mesh: b.mesh, id });
    });
  }
  /** gọi sau khi các món đã cập nhật */
  sync(): void {
    for (const { src, mesh, id } of this.items) {
      let shown = true;
      for (let o: THREE.Object3D | null = src; o; o = o.parent) if (!o.visible) { shown = false; break; }
      mesh.setVisibleAt(id, shown);
      if (!shown) continue;
      src.updateWorldMatrix(true, false);
      mesh.setMatrixAt(id, src.matrixWorld);
    }
  }
  dispose(): void {
    for (const b of this.batches.values()) { b.mesh.dispose(); b.mesh.removeFromParent(); }
    this.batches.clear(); this.items.length = 0;
  }
}
