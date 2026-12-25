// Phao và mồi.
import * as THREE from 'three';
import { bone, merge, paint } from './geo.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** gốc ở mực nước, cao ~0.28 m */
export function bobberGeometry(): THREE.BufferGeometry {
  const half = (top: boolean) => {
    const g = new THREE.SphereGeometry(0.09, 18, 8, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2); g.scale(1, 1.05, 1); g.translate(0, 0.02, 0);
    return paint(g, top ? 0xe63b2e : 0xfff6e6);
  };
  const band = new THREE.CylinderGeometry(0.094, 0.094, 0.018, 18); band.translate(0, 0.02, 0);
  return merge([half(true), half(false), paint(band, 0x3a2b2b),
    bone(V(0, 0.1, 0), V(0, 0.18, 0), 0.016, 0xfff6e6), bone(V(0, 0.18, 0), V(0, 0.2, 0), 0.026, 0xe63b2e)]);
}

/** con tôm nhỏ, treo từ gốc (đỉnh) */
export function shrimpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const at = (i: number) => V(Math.sin(i * 0.55) * 0.035, -0.012 - (1 - Math.cos(i * 0.55)) * 0.035, 0);
  for (let i = 0; i < 5; i++) parts.push(bone(at(i), at(i + 1), 0.018 - i * 0.0024, i % 2 ? 0xffb08a : 0xf47a52));
  for (const s of [-1, 1]) {
    parts.push(bone(at(0), V(-0.055, 0.012, s * 0.022), 0.0025, 0xf47a52));
    const eye = new THREE.IcosahedronGeometry(0.005, 1); eye.translate(-0.008, -0.004, s * 0.016); parts.push(paint(eye, 0x221a1a));
    parts.push(bone(at(5), V(at(5).x - 0.02, at(5).y - 0.012, s * 0.016), 0.004, 0xf47a52));
  }
  return merge(parts);
}
