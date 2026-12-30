// Đảo Prop Hunt ở sảnh game: góc làng có giếng, sạp, đống củi, thùng, và một cái thùng biết trốn.
import * as THREE from 'three';
import { box, cyl, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { IsleBuilder } from '../../../apps/hub/contracts.ts';

const Y = 1.6; // mặt cỏ

export const isle: IsleBuilder = ({ prop, solid, rand }) => {
  const group = new THREE.Group(), parts: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], pools: THREE.BufferGeometry[] = [];
  const add = (name: string, x: number, z: number, ry = 0, s = 1, y = Y) => parts.push(place(prop(name), x, y, z, ry, s));

  // khối đất: bãi cát, vách đá, mặt cỏ
  const n = 16, k = Array.from({ length: n }, () => 0.93 + rand() * 0.12);
  // chia đôi mỗi cạnh theo đường cong (Catmull-Rom) cho mép tròn, không đổi dáng méo
  const m = n * 2, edge = k.flatMap((v, i) => [v, (9 * (v + k[(i + 1) % n]) - k[(i + n - 1) % n] - k[(i + 2) % n]) / 16]);
  const at = (r: number, y: number, i: number) => new THREE.Vector3(Math.cos((i / m) * 6.283) * r * edge[i % m], y, Math.sin((i / m) * 6.283) * r * edge[i % m]);
  const land: THREE.BufferGeometry[] = [];
  const tri = (hex: number, ...p: THREE.Vector3[]) => land.push(paint(new THREE.BufferGeometry().setFromPoints(p), hex, 0, () => 0));
  const rings: [number, number, number][] = [[10, -1.6, 0], [9.4, 0.1, 0xc99a6a], [8.6, 0.4, 0xf2cd8c], [8.3, 0.45, 0xf2cd8c], [8.1, 1.3, 0x9d8276], [8.4, Y - 0.13, 0x6da83a], [8.22, Y, 0x86c440]]; // vòng cuối bo mép cỏ
  for (let j = 1; j < rings.length; j++) {
    const [r0, y0] = rings[j - 1], [r1, y1, hex] = rings[j];
    for (let i = 0; i < m; i++) { const a = at(r0, y0, i), b = at(r0, y0, i + 1), c = at(r1, y1, i), d = at(r1, y1, i + 1); tri(hex, a, c, b); tri(hex, b, c, d); }
  }
  for (let i = 0; i < m; i++) tri(0x86c440, new THREE.Vector3(0, Y, 0), at(8.22, Y, i + 1), at(8.22, Y, i));
  parts.push(smoothByAngle(merge(land)));
  // tiêu đúng số lần ngẫu nhiên như trước để cây, cỏ phía sau đứng nguyên dáng
  for (let i = 5 * n * 2 + n; i > 0; i--) rand();
  // đường đất lát
  for (const [x, z, w, d, ry] of [[0, 3.4, 2.1, 9, 0.08], [-0.2, 0.2, 13, 1.9, -0.06], [-0.4, -2.4, 1.7, 4.4, -0.2]]) parts.push(place(box(w, 0.1 + d * 0.002, d, 0xdcab6e, 0.1), x, Y, z, ry));

  // ── nhà, giếng, sạp ──
  add('building_home_A_blue', -4.4, -3.2, 0.35, 1.3); add('building_home_B_red', 2.6, -4.6, -0.2, 1.15);
  add('building_well_blue', -3.6, 2.6, 0.5, 0.95); add('building_market_blue', 4.8, 1.2 - 3, -0.55, 0.62);
  // ô cửa sáng đèn trước hai nhà
  for (const [x, y, z, ry] of [[-3.55, 2.7, -0.75, 0.35], [2.05, 3.0, -1.7, -0.2], [3.25, 3.0, -1.95, -0.2], [2.55, 4.9, -1.95, -0.2]]) glow.push(place(box(0.5, 0.6, 0.12, 0xffc862), x, y, z, ry));

  // ── đồ lặt vặt: đúng những món người chơi hay hoá thành ──
  add('barrel', -6.4, 0.2 + 1.2, 0.3, 1.15); add('barrel', -6.2, 2.6, 1, 1.15); add('crate_A_big', 2.6, 4.3, 0.4, 1.1); add('crate_A_small', 3.7, 4.6, 1.1, 1.2);
  add('crate_A_small', 2.6, 4.3, 0.9, 1, Y + 1.16); add('sack', 1.8, 5.6, 0.5, 1.5); add('sack', 2.6, 5.9, 2, 1.4);
  add('resource_lumber', 4.7, 2.3, 0.25, 1.05); add('wheelbarrow', -2.2, 5.4, 2.2, 1); add('pumpkin_orange', 5.6, 4.4, 0, 1); add('pumpkin_yellow', 6.5, 3.6, 1, 0.9);
  add('pumpkin_orange', -5.2, 4.8, 2, 0.8); add('log', -1.8, -1.6, 0.4, 1.1); add('bench', -5.8, -0.8, 1.6, 1.1);
  add('fence_wood_straight', -6.7, 3.4, 0.45, 0.8); add('fence_wood_straight', 6.9, 0.8, -0.3, 0.8);
  for (const [name, x, z, s] of [['tree_pine_orange_medium', -7, -1.8, 1], ['tree_pine_yellow_medium', -1.2, -6.4, 1.05], ['tree_pine_orange_small', 6.4, -4.2, 1.1], ['tree_pine_orange_medium', 5, -5.8, 0.8], ['tree_pine_orange_small', 7.2, 2.2, 0.75]] as const) add(name, x, z, rand() * 6, s);
  for (let i = 0; i < 18; i++) { const a = rand() * 6.283, r = 3 + rand() * 4.6, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 1.6 && Math.abs(z) > 1.4) add('grass3', x, z, rand() * 6, 0.6 + rand() * 0.5); }
  for (const [x, z, s] of [[8.6, 4.2, 1.2], [-8.4, 4.4, 1], [-7.6, -5.4, 0.9]]) add('rock1', x, z, rand() * 6, s, 0);

  // ── đuốc ──
  const torches: [number, number][] = [[-1.5, 1.5], [1.6, 6.4], [-1.5, 6.6], [2.0, -0.9]];
  for (const [x, z] of torches) {
    parts.push(place(smoothByAngle(cyl(0.09, 0.12, 1.5, 6, 0x6a3f2c), 65), x, Y + 0.75, z), place(smoothByAngle(cyl(0.22, 0.14, 0.24, 6, 0x4a3a55), 65), x, Y + 1.55, z));
    glow.push(place(paint(new THREE.ConeGeometry(0.2, 0.55, 6), 0xffa53c), x, Y + 1.9, z));
    pools.push(pool(x, Y + 0.14, z, 2.1));
  }

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  // cái thùng giả: y hệt thùng thật, lâu lâu rung rinh rồi nhảy sang chỗ khác khi không ai nhìn
  const sneak = new THREE.Mesh(merge([prop('barrel')]), solid);
  sneak.userData.moving = true; // không đổ bóng: bản đồ bóng chỉ chụp một lần
  const SPOTS: [number, number][] = [[-1.9, 4], [1.9, 2], [-6, 2.2], [5.6, 5.6]];
  let spot = 0, wait = 2.5, hop = -1;
  sneak.position.set(SPOTS[0][0], Y, SPOTS[0][1]); sneak.scale.setScalar(1.15);
  group.add(new THREE.Mesh(merge(parts), solid), new THREE.Mesh(merge(glow), glowMat), new THREE.Mesh(merge(pools), poolMat), sneak);

  group.userData.lamps = [...torches.slice(1, 3).map(([x, z]) => [x, Y + 1.95, z, 0xff8a3c, 1.6]), [-3.55, 2.7, -0.6, 0xffc862, 0.9], [2.55, 3.4, -1.8, 0xffc862, 0.9]];
  return {
    group, top: 10,
    update(dt, t, night) {
      glowMat.color.setScalar(0.8 + night * 1.5);
      poolMat.opacity = night * (0.8 + Math.sin(t * 11) * 0.08);
      // đang bị trỏ vào tức là có người nhìn: nằm im
      const watched = group.userData.watched === true;
      if (hop < 0) {
        sneak.rotation.z = 0; sneak.position.y = Y;
        if (watched || dt === 0) return;
        wait -= dt;
        if (wait < 0.6) sneak.rotation.z = Math.sin(wait * 40) * 0.14;
        if (wait <= 0) hop = 0;
        return;
      }
      hop += dt / 0.55;
      const a = SPOTS[spot], b = SPOTS[(spot + 1) % SPOTS.length], e = Math.min(1, hop);
      sneak.position.set(a[0] + (b[0] - a[0]) * e, Y + Math.sin(e * Math.PI) * 2.2, a[1] + (b[1] - a[1]) * e);
      sneak.rotation.z = Math.sin(e * Math.PI * 2) * 0.35;
      if (hop >= 1) { hop = -1; spot = (spot + 1) % SPOTS.length; wait = 3 + rand() * 3; }
    },
  };
};

/** đĩa sáng: tâm ấm, mép tắt dần về đen (cộng màu nên đen là không thấy) */
function pool(x: number, y: number, z: number, r: number) {
  const g = new THREE.CircleGeometry(r, 14).toNonIndexed().rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < 0.01) c.set([0.55, 0.3, 0.1], i * 3);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.translate(x, y, z);
}
