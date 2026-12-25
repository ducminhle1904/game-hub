// Đảo cát trống với lá cờ, cho game chưa có hub/isle.ts.
import * as THREE from 'three';
import { cyl, merge, place } from '@hub/core/render/geometry.ts';
import type { IsleBuilder } from '../contracts.ts';

export const fallback: IsleBuilder = (kit) => {
  const parts = [
    place(cyl(7.6, 9.6, 1.6, 11, 0xe9bd7a, 0.14), 0, -0.4, 0), place(cyl(5.8, 7.6, 0.8, 11, 0xf8dc9c, 0.1), 0, 0.75, 0),
    place(cyl(2.6, 3.6, 0.5, 8, 0x8cc944, 0.14), -1.6, 1.35, -1.4),
    place(kit.prop('flag'), 0.4, 1.1, 0.4, 0.2, 2.2), place(kit.prop('palm2'), -2.6, 1.3, -1.6, 0.6, 0.9),
    place(kit.prop('rock3'), 4.4, 0.6, -1.8, 1, 0.9), place(kit.prop('rock1'), -4.4, 0.9, 2.8, 2, 1.1), place(kit.prop('log'), 3, 1.15, 2.6, 0.7, 1.3),
  ];
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(parts), kit.solid));
  return { group, top: 8 };
};
