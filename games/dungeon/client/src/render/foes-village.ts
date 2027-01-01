// Quái của Làng Trong Luỹ Tre: khăn, ống tre và dùi của Kẻ Gõ Tre, lấy từ village.glb.
import * as THREE from 'three';
import { loadSolids } from './assets.ts';

let parts = new Map<string, THREE.BufferGeometry>();
/** nạp trước khi dựng con đầu tiên */
export async function loadVillage(): Promise<void> { parts = await loadSolids('village'); }
const GEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x141210 });
export function dressDrummer(bone: (name: string) => THREE.Object3D | undefined): void {
  for (const [name, at] of [['drummer_stick', 'handslot.r'], ['drummer_scarf', 'head'], ['drummer_tube', 'chest']]) {
    const g = parts.get(name), b = bone(at);
    if (!g || !b) continue;
    const m = new THREE.Mesh(g, GEAR);
    m.name = 'dress'; m.castShadow = false; b.add(m);
  }
}
