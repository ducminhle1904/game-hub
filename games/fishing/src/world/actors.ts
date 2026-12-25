// Nhân vật: gộp các skinned mesh của một actor thành một draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Actor, Assets } from '../contracts.ts';
import { lod } from '@hub/core/render/geometry.ts';

function fuse(root: THREE.Object3D, keep: number): THREE.SkinnedMesh {
  const list: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) list.push(o); });
  const bones: THREE.Bone[] = [], inv: THREE.Matrix4[] = [], geos: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const mesh of list) {
    const sk = mesh.skeleton;
    const map = sk.bones.map((b, i) => { let k = bones.indexOf(b); if (k < 0) { k = bones.push(b) - 1; inv.push(sk.boneInverses[i].clone()); } return k; });
    // đưa đỉnh về không gian bind chung (lượng tử hoá làm mỗi mesh lệch một phép biến đổi)
    m.copy(inv[map[0]]).invert().multiply(sk.boneInverses[0]).multiply(mesh.bindMatrix);
    nm.getNormalMatrix(m);
    const src = mesh.geometry, n = src.attributes.position.count, g = new THREE.BufferGeometry();
    const out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), skinIndex: new Uint16Array(n * 4), skinWeight: new Float32Array(n * 4) };
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(m).toArray(out.position, i * 3);
      v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize().toArray(out.normal, i * 3);
      const c = src.attributes.color;
      out.color.set(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1], i * 3);
      for (let k = 0; k < 4; k++) { out.skinIndex[i * 4 + k] = map[src.attributes.skinIndex.getComponent(i, k)]; out.skinWeight[i * 4 + k] = src.attributes.skinWeight.getComponent(i, k); }
    }
    for (const [k, a] of Object.entries(out)) g.setAttribute(k, new THREE.BufferAttribute(a, k.startsWith('skin') ? 4 : 3));
    g.setIndex(src.index ?? [...Array(n).keys()]);
    geos.push(g);
  }
  let merged = mergeGeometries(geos)!;
  if (keep < 1) merged = lod(merged, keep, false);
  const first = list[0], one = new THREE.SkinnedMesh(merged, first.material);
  first.parent!.add(one);
  one.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  one.frustumCulled = false; one.castShadow = true;
  for (const mesh of list) mesh.removeFromParent();
  return one;
}

export function makeActor(assets: Assets, name: string, height: number, keep = 1, idle = 'Idle'): Actor {
  const a = assets.actor(name), mesh = fuse(a.root, keep);
  a.play(idle, 0); a.mixer.update(0);
  // tự đo: a.size của assets sai vì xương chưa cập nhật ma trận lúc đo
  a.root.updateMatrixWorld(true);
  mesh.computeBoundingBox();
  const b = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
  a.root.scale.multiplyScalar(height / (b.max.y - b.min.y));
  a.root.position.set(0, 0, 0);
  return a;
}
