// Nhân vật KayKit có xương: thân ở char_*.glb, clip hoạt hình tách ở anim_*.glb.
import * as THREE from 'three';
import { loadGltf } from './gltf.ts';

export interface CharAsset { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip> }
const file = (name: string) => loadGltf(`/models/kaykit/${name}.glb`);
const chars = new Map<string, Promise<CharAsset>>();
/** Nhớ theo tên. Scene trả về dùng chung: muốn dựng nhân vật thì clone bằng SkeletonUtils. */
export function loadChar(name: string): Promise<CharAsset> {
  let p = chars.get(name);
  if (!p) chars.set(name, (p = (async () => {
    const skel = name.startsWith('Skeleton');
    const [c, a] = await Promise.all([file(`char_${name.toLowerCase()}`), file(skel ? 'anim_skeleton' : 'anim_hero')]);
    c.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      const src = o.material as THREE.MeshStandardMaterial;
      if (src.name === 'Glow') { src.emissive.set(0x7fe8ff); src.emissiveIntensity = 3; src.color.set(0x7fe8ff); }
      else { src.roughness = 0.9; src.metalness = 0; }
    });
    return { scene: c.scene, clips: new Map(a.animations.map((x) => [x.name, x])) };
  })()));
  return p;
}
