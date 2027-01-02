// Quái của Hội Cầu Đêm và người áo trắng: đồ trong fair.glb, den.glb đeo lên thân xương. Cách gắn theo dev-models4.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATTER } from './actor-material.ts';
import { loadSolids } from './assets.ts';

export type Bone = (name: string) => THREE.Object3D | undefined;
type Part = [bone: string, node: string, side?: number];
const mirror = (bone: string, node: string): Part[] => [[`${bone}.l`, node, 1], [`${bone}.r`, node, -1]];
const WRESTLER: Part[] = [['chest', 'wrestler_torso'], ['hips', 'wrestler_cloth'], ['head', 'wrestler_head'], ...mirror('upperarm', 'wrestler_arm'), ...mirror('lowerarm', 'wrestler_fore'), ...mirror('upperleg', 'wrestler_leg'), ...mirror('lowerleg', 'wrestler_leg')];
const MASKER: Part[] = [['chest', 'masker_top'], ['hips', 'masker_skirt'], ['head', 'masker_hood'], ...mirror('lowerarm', 'masker_sleeve')];
const SINGER: Part[] = [['chest', 'singer_top'], ['hips', 'singer_dress'], ['head', 'singer_scarf'], ...mirror('lowerarm', 'singer_sleeve')];
const MASKS = ['mask_jolly', 'mask_ogre', 'mask_fox'];

const geos = new Map<string, THREE.BufferGeometry>();
/** nạp hình và thêm kênh màu thứ tư (loại bề mặt) mà vật liệu nhân vật đọc */
export const gear = (file: string) => async (): Promise<void> => {
  for (const [n, src] of await loadSolids(file)) {
    if (geos.has(n) || !/^(wrestler|masker|mask|singer|snatcher|roller)_/.test(n)) continue;
    const g = src.clone(), c = src.attributes.color, rgba = new Float32Array(c.count * 4), kind = n.startsWith('mask_') ? MATTER.leather : /^wrestler_(torso|arm|fore|leg|head)/.test(n) ? MATTER.skin : MATTER.cloth;
    for (let k = 0; k < c.count; k++) rgba.set([c.getX(k), c.getY(k), c.getZ(k), kind], k * 4);
    g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); geos.set(n, g);
  }
};
export const fairGear = gear('fair'), denGear = gear('den');
export function wear(bone: Bone, parts: readonly Part[], name = 'dress'): void {
  for (const [at, node, side = 1] of parts) {
    const b = bone(at), g = geos.get(node);
    if (!b || !g) continue;
    const m = new THREE.Mesh(g);
    m.name = name; m.userData.skin = true; m.userData.pelt = name === node; m.castShadow = false; m.scale.x = side; b.add(m);
  }
}
const sewn = new Map<string, THREE.BufferGeometry>();
/** Như `wear` nhưng may các món thành một lưới theo xương: cả bộ một lệnh vẽ. Dùng cho quái ra từng bầy. */
function sew(root: THREE.Object3D, bone: Bone, parts: readonly Part[]): void {
  const body = root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined; if (!body) return;
  const { skeleton, bindMatrix } = body, key = parts.map((p) => p[1]).join();
  let g = sewn.get(key);
  if (!g) {
    const back = bindMatrix.clone().invert(), cut: THREE.BufferGeometry[] = [];
    for (const [at, node, side = 1] of parts) {
      const i = skeleton.bones.indexOf(bone(at) as THREE.Bone), src = geos.get(node); if (i < 0 || !src) continue;
      const c = new THREE.BufferGeometry(), n = src.attributes.position.count;
      for (const k of ['position', 'normal', 'color']) c.setAttribute(k, src.attributes[k].clone());
      const id = src.index ? [...src.index.array] : Array.from({ length: n }, (_, k) => k);
      if (side < 0) for (let k = 0; k < id.length; k += 3) [id[k], id[k + 1]] = [id[k + 1], id[k]];
      c.setIndex(id); c.applyMatrix4(back.clone().multiply(skeleton.boneInverses[i].clone().invert()).scale(new THREE.Vector3(side, 1, 1)));
      const at4 = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { at4[k * 4] = i; w[k * 4] = 1; }
      c.setAttribute('skinIndex', new THREE.BufferAttribute(at4, 4)); c.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); cut.push(c);
    }
    if (!cut.length) return;
    sewn.set(key, (g = mergeGeometries(cut)!)); for (const c of cut) c.dispose();
  }
  const m = new THREE.SkinnedMesh(g); m.name = 'dress'; m.userData.skin = m.userData.sewn = true; m.castShadow = false; m.frustumCulled = false;
  m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); body.parent!.add(m); m.bind(skeleton, bindMatrix);
}
export const dressWrestler = (bone: Bone): void => wear(bone, WRESTLER);
/** tấm da cọp nằm sẵn trên người, chỉ hiện khi `Actor.cloak` gọi */
export const dressSinger = (bone: Bone, _part: unknown, root: THREE.Object3D): void => { sew(root, bone, SINGER); wear(bone, [['head', 'singer_hood']], 'singer_hood'); wear(bone, [['chest', 'singer_cape']], 'singer_cape'); };
/** mỗi con một mặt nạ, xoay vòng theo thứ tự dựng; lưới tên `mask` để ẩn lúc nó rơi */
let turn = 0;
export const dressMasker = (bone: Bone): void => { wear(bone, MASKER); wear(bone, [['head', MASKS[turn++ % MASKS.length]]], 'mask'); };
