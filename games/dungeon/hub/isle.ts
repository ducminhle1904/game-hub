// Đảo Hầm Ngục ở sảnh: cổng đá, cầu thang phát sáng đi xuống, đuốc, bia mộ và một bàn tay xương thò lên vẫy.
import * as THREE from 'three';
import { blob, box, cyl, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { IsleBuilder } from '../../../apps/hub/contracts.ts';

const Y = 1.5;
const STONE = 0x8d84a3, DARK = 0x5a4d75, BONE = 0xece0c4;

export const isle: IsleBuilder = ({ prop, solid, rand }) => {
  const group = new THREE.Group(), parts: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rz = 0) => parts.push(place(g, x, y, z, ry, 1, 0, rz));

  // ── nền đảo: bãi cát, vách đá tím, mặt đất ──
  for (const [r0, r1, y0, y1, hex] of [[10, 9, -1.4, 0.3, 0xb89a82], [8.4, 8, 0.2, 1.2, DARK], [8.1, 7.7, 1.15, Y, 0x6f7d5a]]) add(smoothByAngle(cyl(r1, r0, y1 - y0, 24, hex, 0.07), 50), 0, (y0 + y1) / 2, 0);
  // lối lát đá tới cổng
  for (let i = 0; i < 6; i++) add(box(2.2 - (i % 2) * 0.3, 0.12, 0.85, 0x9b91ad, 0.12), (rand() - 0.5) * 0.35, Y + 0.04, 6.4 - i * 1.05, (rand() - 0.5) * 0.16);

  // ── cổng đá ──
  for (const s of [-1, 1]) {
    add(box(1.5, 0.5, 1.5, DARK), s * 2.3, Y + 0.25, 0);
    for (let i = 0; i < 4; i++) add(box(1.15, 0.92, 1.15, STONE, 0.14), s * 2.3, Y + 0.96 + i * 0.93, 0, (rand() - 0.5) * 0.12);
    add(box(1.45, 0.4, 1.45, DARK), s * 2.3, Y + 4.42, 0);
  }
  // vòm ghép từng viên
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; add(box(1.1, 1, 1.05, i === 4 ? DARK : STONE, 0.14), Math.cos(a) * 2.3, Y + 4.7 + Math.sin(a) * 1.55, 0, 0, a - Math.PI / 2); }
  add(blob(0.55, 1, BONE, rand, 0.1), 0, Y + 6.55, 0.5);
  for (const s of [-1, 1]) add(box(0.18, 0.2, 0.12, 0x2a1f3d), s * 0.2, Y + 6.6, 1.03);
  // lòng cổng: thành hầm tối, bậc thang tụt dần vào ánh than hồng
  add(box(3.5, 4.2, 0.3, 0x1b1230, 0), 0, Y + 2.1, -1.5);
  for (const s of [-1, 1]) add(box(0.3, 3.4, 2, 0x2a1f3d), s * 1.7, Y + 1.7, -0.7);
  for (let i = 0; i < 5; i++) {
    add(box(3.1, 0.14, 0.34, i % 2 ? DARK : STONE), 0, Y + 0.9 - i * 0.18, 0.55 - i * 0.4);
    glow.push(place(box(3.1 - i * 0.25, 0.07, 0.06, [0x7a2c10, 0xa83c12, 0xd65a1c, 0xf57a28, 0xffa53c][i], 0), 0, Y + 0.8 - i * 0.18, 0.73 - i * 0.4));
  }
  // quầng sáng hắt lên từ đáy hầm, càng cao càng tắt
  [0xd65a1c, 0x8c3212, 0x471a1c].forEach((hex, i) => glow.push(place(box(2.5, 0.55, 0.05, hex, 0), 0, Y + 0.3 + i * 0.55, -1.32)));

  // ── đuốc ──
  const torches: [number, number][] = [[-3.5, 1.2], [3.5, 1.2], [-1.9, 5.2], [1.9, 5.2]];
  const flames = torches.map(([x, z]) => {
    add(cyl(0.1, 0.14, 1.7, 6, 0x6a3f2c), x, Y + 0.85, z);
    add(cyl(0.26, 0.16, 0.28, 6, 0x2a1f3d), x, Y + 1.75, z);
    const f = new THREE.Mesh(paint(new THREE.ConeGeometry(0.24, 0.7, 6), 0xffa53c), undefined);
    f.position.set(x, Y + 2.2, z); f.userData.moving = true;
    return f;
  });

  // ── bia mộ, đá, cỏ ──
  for (const [x, z, ry, tilt] of [[-5.6, 1.6, 0.4, 0.1], [-4.6, 3.8, 0.1, -0.12], [5.2, 2.6, -0.35, 0.08], [6, 0, -0.5, -0.1], [4.4, -3.6, -0.2, 0.14], [-5, -2.8, 0.3, -0.06]]) {
    add(box(0.95, 1, 0.3, STONE, 0.12), x, Y + 0.5, z, ry, tilt);
    add(place(smoothByAngle(cyl(0.475, 0.475, 0.3, 12, STONE, 0.05), 50), 0, 0, 0, 0, 1, Math.PI / 2), x - Math.sin(tilt) * 1.0, Y + Math.cos(tilt) * 1.0, z, ry, tilt);
    add(box(0.12, 0.5, 0.34, DARK), x - Math.sin(tilt) * 0.75, Y + 0.75, z, ry, tilt);
    add(box(0.4, 0.12, 0.34, DARK), x - Math.sin(tilt) * 0.85, Y + 0.85, z, ry, tilt);
    add(blob(0.5, 0, 0x5d6b48, rand, 0.3), x, Y - 0.2, z + 0.5);
  }
  for (const [x, z, s] of [[-6.6, -1, 1.3], [-2.4, -4.6, 1.8], [1.8, -5.4, 1.5], [6.4, -2.2, 1.1], [8.6, 4.4, 1], [-8.6, 4, 0.9]]) parts.push(place(prop('rock1'), x, x * x + z * z > 70 ? 0 : Y, z, rand() * 6, s));
  for (let i = 0; i < 16; i++) { const a = rand() * 6.283, r = 4 + rand() * 3.2; parts.push(place(prop('grass3'), Math.cos(a) * r, Y, Math.sin(a) * r, rand() * 6, 0.5 + rand() * 0.4)); }

  // ── bàn tay xương: ụ đất, cẳng tay, bàn tay xoè ──
  add(blob(0.7, 1, 0x4c3b33, rand, 0.35), 3.3, Y - 0.15, 4.4);
  const bone = (len: number, r: number, x: number, y: number, rz = 0) => place(smoothByAngle(cyl(r, r * 1.2, len, 6, BONE, 0.05), 50), x, y, 0, 0, 1, 0, rz);
  const hand = new THREE.Mesh(merge([
    bone(1.1, 0.11, -0.09, 0.55), bone(1.1, 0.09, 0.11, 0.55), place(box(0.48, 0.42, 0.18, BONE), 0, 1.3, 0),
    ...[-0.2, -0.065, 0.07, 0.2].map((x, i) => bone(0.5 - Math.abs(i - 1.5) * 0.07, 0.055, x * 1.45, 1.74, -x * 0.9)),
    bone(0.36, 0.06, -0.38, 1.35, 1),
  ]), solid);
  hand.position.set(3.3, Y, 4.4); hand.scale.setScalar(1.15); hand.userData.moving = true;

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const f of flames) f.material = glowMat;
  group.add(new THREE.Mesh(merge(parts), solid), new THREE.Mesh(merge(glow), glowMat), hand, ...flames);

  group.userData.lamps = [[0, Y + 1, 0.2, 0xff6a24, 2], ...torches.map(([x, z]) => [x, Y + 2.25, z, 0xff8a3c, 1.4])];
  return {
    group, top: 10,
    update(_dt, t, night) {
      glowMat.color.setScalar(0.85 + night * 1.2);
      for (let i = 0; i < flames.length; i++) flames[i].scale.set(1, 1 + Math.sin(t * 9 + i * 2.1) * 0.18, 1);
      // vẫy rõ hơn khi có người đang nhìn
      hand.rotation.z = Math.sin(t * (group.userData.watched ? 9 : 3.5)) * (group.userData.watched ? 0.45 : 0.22);
    },
  };
};
