// Quái của Hội Cầu Đêm và người áo trắng: đồ trong fair.glb, den.glb đeo lên thân xương. Cách gắn theo dev-models4.ts.
import * as THREE from 'three';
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
export const dressWrestler = (bone: Bone): void => wear(bone, WRESTLER);
/** tấm da cọp nằm sẵn trên người, chỉ hiện khi `Actor.cloak` gọi */
export const dressSinger = (bone: Bone): void => { wear(bone, SINGER); wear(bone, [['head', 'singer_hood']], 'singer_hood'); wear(bone, [['chest', 'singer_cape']], 'singer_cape'); };
/** mỗi con một mặt nạ, xoay vòng theo thứ tự dựng; lưới tên `mask` để ẩn lúc nó rơi */
let turn = 0;
export const dressMasker = (bone: Bone): void => { wear(bone, MASKER); wear(bone, [['head', MASKS[turn++ % MASKS.length]]], 'mask'); };
