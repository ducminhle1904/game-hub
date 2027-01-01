// Quái của Làng Trong Luỹ Tre: khăn, mõ ống tre, dùi và áo lá của Kẻ Gõ Tre, nặn bằng mold.ts.
import * as THREE from 'three';
import { MATTER } from './actor-material.ts';
import { headwrap, leafCape } from './foes-raft.ts';
import { ball, capsule, hoop, lerp, limb, mold, piece, ss, tint, type V } from './mold.ts';

let parts: [THREE.BufferGeometry, string][] | null = null;
function make(): [THREE.BufferGeometry, string][] {
  // dùi: cán gỗ quấn dây lam, đầu sơn son
  const stick = mold([
    piece(limb([[0, -0.25, 0], [0, 0.68, 0]], (t) => 0.042 + 0.008 * t, { n: 2, k: 8 }), 0xb88a50, 0),
    piece(limb([[0, -0.14, 0], [0, 0.12, 0]], (t) => 0.06 + 0.007 * Math.sin(t * 30), { n: 8, k: 6 }), 0x3a78c8, 0),
    piece(ball(0.13, 1), (p) => tint(0xb02a26, 0.7 + p.y * 0.4), MATTER.leather, { at: [0, 0.74, 0], size: [1, 1.2, 1] }),
    piece(hoop(0.1, 0.022, 'y', 10, 4), 0xd8b050, MATTER.metal, { at: [0, 0.65, 0] }),
  ]);
  const scarf = mold(headwrap(0x2f62b8), { belly: 0.15 });
  // mõ: ống tre đeo lệch bên phải, xẻ khe dài, đai hai đầu
  const a = new THREE.Vector3(-0.8, -0.18, 0.72), b = new THREE.Vector3(-0.56, 0.1, -0.16);
  const at = (t: number, up = 0): V => [lerp(a.x, b.x, t), lerp(a.y, b.y, t) + up, lerp(a.z, b.z, t)];
  const span = (t0: number, t1: number, r: number, n = 2) => limb([at(t0), at(t1)], r, { n, k: 10, deg: 40 });
  const tube = mold([
    piece(span(0, 1, 0.21, 4), (p) => tint(0xd8c888, 0.75 + 0.4 * ss(-0.35, 0.3, p.y)), MATTER.bone),
    ...[0.04, 0.5, 0.96].map((t) => piece(span(t - 0.035, t + 0.035, 0.232), 0x8a6a30, MATTER.bone)),
    // hai đầu ống: lòng tối
    ...[[0, -0.012], [1, 1.012]].map(([t, u]) => piece(limb([at(t), at(u)], (k) => 0.17 * (1 - k * 0.9), { n: 2, k: 10, deg: 40 }), 0x2a1c10, 0)),
    piece(capsule([at(0.14, 0.205), at(0.5, 0.215), at(0.86, 0.205)], 0.04, { n: 5, k: 5 }), 0x201408, 0),
    // dây đeo vắt qua ngực lên vai trái
    piece(limb([at(0.3, 0.2), [-0.34, 0.0, 0.33], [0.02, 0.1, 0.28], [0.22, 0.24, 0.1], [0.18, 0.2, -0.2], [-0.2, 0.05, -0.24], at(0.85, 0.18)], 0.032, { n: 14, k: 4 }), 0x3a78c8, 0),
    ...leafCape(0.16),
  ], { belly: 0.2 });
  return [[stick, 'handslot.r'], [scarf, 'head'], [tube, 'chest']];
}
export function dressDrummer(bone: (name: string) => THREE.Object3D | undefined): void {
  for (const [g, at] of (parts ??= make())) {
    const b = bone(at);
    if (!b) continue;
    const m = new THREE.Mesh(g);
    m.name = 'dress'; m.userData.skin = true; m.castShadow = false; b.add(m);
  }
}
