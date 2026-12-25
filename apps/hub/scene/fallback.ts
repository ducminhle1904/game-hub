// Đảo cát trống với lá cờ, cho game chưa có hub/isle.ts.
import * as THREE from 'three';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { IsleBuilder } from '../contracts.ts';

/** đĩa đất vát mép, cùng kích thước với hình trụ (đáy quanh gốc, cao h) nhưng mép trên bo tròn */
const disc = (top: number, bottom: number, h: number, seg: number, hex: number) => {
  const b = Math.min(0.25, h * 0.4), rim = top + ((bottom - top) * b) / h;
  const pts = [[bottom, -h / 2], [rim, h / 2 - b], [top - b * 0.6, h / 2], [0, h / 2]].map(([x, y]) => new THREE.Vector2(x, y));
  return smoothByAngle(paint(new THREE.LatheGeometry(pts, seg), hex, 0.05), 65);
};

export const fallback: IsleBuilder = (kit) => {
  const parts = [
    place(disc(7.6, 9.6, 1.6, 28, 0xe9bd7a), 0, -0.4, 0), place(disc(5.8, 7.6, 0.8, 28, 0xf8dc9c), 0, 0.75, 0),
    place(disc(2.6, 3.6, 0.5, 20, 0x8cc944), -1.6, 1.35, -1.4),
    place(kit.prop('flag'), 0.4, 1.1, 0.4, 0.2, 2.2), place(kit.prop('palm2'), -2.6, 1.3, -1.6, 0.6, 0.9),
    place(kit.prop('rock3'), 4.4, 0.6, -1.8, 1, 0.9), place(kit.prop('rock1'), -4.4, 0.9, 2.8, 2, 1.1), place(kit.prop('log'), 3, 1.15, 2.6, 0.7, 1.3),
  ];
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(parts), kit.solid));
  return { group, top: 8 };
};
