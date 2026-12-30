// Đảo câu cá ở sảnh game: cầu gỗ, hải đăng trên mỏm đá, cọ, sạp, chòi, thuyền buộc, cá nhảy.
import * as THREE from 'three';
import { beam as rod, box, cyl, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { IsleBuilder } from '../../../apps/hub/contracts.ts';

// hình dựng bằng code: mượt mặt cong, cạnh gập hơn 65 độ (trụ 6 mặt trở lên vẫn mượt) giữ nét
const soft = (g: THREE.BufferGeometry) => smoothByAngle(g, 65);

export const isle: IsleBuilder = ({ prop, solid, rand }) => {
  const group = new THREE.Group(), parts: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], pools: THREE.BufferGeometry[] = [];
  const add = (name: string, x: number, y: number, z: number, ry = 0, s = 1) => parts.push(place(prop(name), x, y, z, ry, s));

  /** gò đất nhiều bậc: mỗi vòng [bán kính, cao, màu dải nối xuống vòng trước], mép méo ngẫu nhiên */
  const mound = (cx: number, cz: number, rings: [number, number, number][], n = 15) => {
    const k = Array.from({ length: n }, () => 0.9 + rand() * 0.17);
    const m = n * 2, edge = round(k); // chia đôi mỗi cạnh theo đường cong cho mép tròn, không đổi dáng méo
    const at = (r: number, y: number, i: number) => new THREE.Vector3(cx + Math.cos((i / m) * 6.283) * r * edge[i % m], y, cz + Math.sin((i / m) * 6.283) * r * edge[i % m]);
    const faces: THREE.BufferGeometry[] = [];
    const tri = (hex: number, ...p: THREE.Vector3[]) => faces.push(paint(new THREE.BufferGeometry().setFromPoints(p), hex, 0, () => 0));
    for (let j = 1; j < rings.length; j++) {
      const [r0, y0] = rings[j - 1], [r1, y1, hex] = rings[j];
      for (let i = 0; i < m; i++) { const a = at(r0, y0, i), b = at(r0, y0, i + 1), c = at(r1, y1, i), d = at(r1, y1, i + 1); tri(hex, a, c, b); tri(hex, b, c, d); }
    }
    const [r, y, hex] = rings[rings.length - 1];
    for (let i = 0; i < m; i++) tri(hex, new THREE.Vector3(cx, y + 0.12, cz), at(r, y, i + 1), at(r, y, i));
    parts.push(soft(merge(faces)));
    // tiêu đúng số lần ngẫu nhiên như trước để cỏ, đá, bụi phía sau đứng nguyên chỗ
    for (let i = (rings.length - 1) * n * 2 + n; i > 0; i--) rand();
  };
  mound(0, -1.2, [[9.3, -1.6, 0], [8.4, 0.05, 0xd99a5e], [7.2, 0.6, 0xf8d48a], [6.4, 1.15, 0xc98a52], [5.6, 1.4, 0x86c440], [2.5, 1.5, 0x79ba3c]]);
  mound(3.4, -3.8, [[5, 1, 0], [4.1, 2.4, 0xb08a78], [3.3, 3.3, 0x9d8276], [2.5, 3.6, 0x8cc944]], 11);

  // ── hải đăng ── model của game, co cho cao bằng tháp cũ để bố cục đầu trang giữ nguyên
  const L = { x: 3.6, z: -4.1 }, BASE = 3.6, K = 9.45 / 10.33;
  parts.push(place(prop('lighthouse'), L.x, BASE, L.z, 0, K));
  glow.push(place(prop('lighthouseGlow'), L.x, BASE, L.z, 0, K));
  // ô cửa dưới sáng đèn: đặt sát kính tối của model (mặt trước nhìn về +Z)
  glow.push(place(box(0.28, 0.4, 0.03, 0xffc862, 0), L.x, BASE + 3.62 * K, L.z + 1.375 * K));
  // chóp nón dựng bằng code trước đây rút 16 số: rút bù để mọi thứ phía sau đứng nguyên chỗ
  for (let i = 0; i < 16; i++) rand();
  const lampY = BASE + 8.21 * K; // tim buồng đèn của model

  // ── cầu gỗ ── ghép như trong game: ván rời, tấm lót sẫm che khe, cọc quấn dây, dây võng
  const deck = { x0: -1.45, x1: 0.65, z0: 4.8, z1: 10.6, y: 0.75 }, mid = (deck.x0 + deck.x1) / 2, w = deck.x1 - deck.x0, len = deck.z1 - deck.z0;
  for (let i = 0, n = Math.round(len / 0.44); i < n; i++) {
    const g = prop((['plankA', 'plankB', 'plankC'] as const)[(i * 2) % 3]), c = g.attributes.color, tone = i % 4 === 1 ? 0.78 : 1;
    for (let v = 0; v < c.count; v++) c.setXYZ(v, c.getX(v) * tone, c.getY(v) * tone, c.getZ(v) * tone);
    parts.push(place(g, mid + Math.sin(i * 2.3) * 0.035, deck.y - 0.11, deck.z0 + ((i + 0.5) * len) / n, i % 2 ? Math.PI : 0, [w + Math.sin(i * 1.7) * 0.08, 0.11 / 0.12, (len / n - 0.045) / 0.4]));
  }
  parts.push(place(box(w - 0.14, 0.04, len - 0.1, 0x4f3128, 0), mid, deck.y - 0.14, (deck.z0 + deck.z1) / 2));
  for (const x of [deck.x0 + 0.2, deck.x1 - 0.2]) parts.push(place(box(0.16, 0.2, len, 0x7a4d36, 0), x, deck.y - 0.22, (deck.z0 + deck.z1) / 2));
  const TOP = deck.y + 0.5, BOTTOM = -0.45;
  /** cọc: kéo dài phần thân, dây và đầu cọc (0,35 m trên cùng) giữ nguyên tỉ lệ */
  const post = (x: number, z: number, ry: number) => {
    const g = prop('dockPost'), p = g.attributes.position, h = TOP - BOTTOM;
    for (let v = 0; v < p.count; v++) { const y = p.getY(v); p.setY(v, y < 0.65 ? (y * (h - 0.35)) / 0.65 : y + h - 1); }
    parts.push(place(g, x, BOTTOM, z, ry));
  };
  for (const x of [deck.x0 - 0.08, deck.x1 + 0.08]) {
    const zs = [deck.z0 + 0.6, (deck.z0 + deck.z1) / 2 + 0.3, deck.z1 - 0.12];
    zs.forEach((z, i) => {
      post(x, z, i * 2.1 + x);
      if (!i) return;
      let prev = new THREE.Vector3(x, TOP - 0.12, zs[i - 1]);
      for (let k = 1; k <= 4; k++) { const t = k / 4, next = new THREE.Vector3(x, TOP - 0.12 - 0.72 * t * (1 - t), zs[i - 1] + (z - zs[i - 1]) * t); parts.push(soft(rod(prev, next, 0.028, 0xe3c58c, 5))); prev = next; }
    });
  }
  // đèn bão trên cọc đầu cầu (gốc model ở tâm đèn)
  const hang = [deck.x0 - 0.08, TOP + 0.2, deck.z1 - 0.12] as const;
  parts.push(place(prop('lampHang'), ...hang, 0, 1.4));
  glow.push(place(prop('lampHangGlow'), ...hang, 0, 1.4));

  // ── thuyền buộc ── model kín đáy nên không thấy nước trong lòng
  for (const [x, z, ry, s] of [[-3.1, 8.3, 0.3, 0.95], [2.4, 9, -0.5, 0.8]] as const) add('rowboat', x, -0.1, z, ry, s);
  add('bucketFish', 0.3, 0.75, 8.4, 0.6, 0.8); add('crate2', -1.0, 0.75, 6.2, 0.3, 0.9);
  add('lampPost', 0.98, 0.8, 5.3, Math.PI); glow.push(place(prop('lampPostGlow'), 0.98, 0.8, 5.3, Math.PI));

  // ── sạp, chòi, lửa trại ──
  add('hut1', -4.1, 1.35, -3.4, 0.55, 0.95); add('stall1', -2.2, 1.4, 1.5, Math.PI / 2 + 0.25, 1.05);
  add('barrel3', -4.4, 1.3, 1.6, 0.4, 1.3); add('barrel3', -4.9, 1.2, 0.5, 2, 1.1); add('crate2', -0.3, 1.45, 1.1, 0.5, 1.1); add('crate2', -0.2, 2.33, 1.1, 0.9, 0.75);
  add('bonfire2', 2.4, 1.45, 1.9, 0, 1.25); glow.push(place(paint(new THREE.ConeGeometry(0.32, 0.8, 6), 0xff9a3c), 2.4, 2.2, 1.9));
  add('chestGold~far', 3.5, 1.05, 4.3, 0.25, 1.15); // bản rút gọn: nhỏ trên màn hình
  add('log', 3.9, 1.45, 1.6, 1.3, 1.3); add('bench', 2.1, 1.45, 3.5, Math.PI - 0.15, 1.15); add('flag', 0.9, 1.45, -2.2, -0.2, 1.3);
  // chòi trống mặt trước: đèn treo dưới xà ngang (xà cách tâm chòi 2,3 m, đáy xà cao 3,02)
  for (const [name, to] of [['lampHang', parts], ['lampHangGlow', glow]] as const) to.push(place(prop(name), -2.9, 2.6, -1.44, 0.55, 2.2));

  // ── cọ, đá, bụi ──
  for (const [name, x, z, ry, s] of [['palm1', -6.9, -1.6, 0.4, 1.1], ['palm2', -1, -6.2, 2, 1.2], ['palm3', 6.2, 1.2, 4, 1], ['palm2', -6.8, 2.6, 5.2, 0.62]] as const) add(name, x, 1.1, z, ry, s);
  for (const [name, x, yy, z, s] of [['rock3', 7, -0.2, -3.6, 1.2], ['rock5', 6, 0.2, -6, 1], ['rock1', 5.4, 0.7, 4.2, 1.4], ['rock1', 6.6, 0, 4.8, 0.9], ['rock3', -7.4, -0.5, 2.6, 0.8], ['rock1', -6, 0.5, 4.2, 1], ['rock1', 0.9, 2.7, -1.4, 1.1]] as const) add(name, x, yy, z, rand() * 6, s);
  for (const [x, yy, z] of [[-3, 1.35, 4], [4.8, 1.45, -0.2], [-5.8, 1.3, -3.6], [1.2, 3.6, -5.6], [4.6, 1.4, 2.8]]) add('bush2', x, yy, z, rand() * 6, 0.7 + rand() * 0.5);
  for (let i = 0; i < 16; i++) { const a = rand() * 6.283, r = 2.6 + rand() * 2.6; add('grass3', Math.cos(a) * r, 1.4, -1.2 + Math.sin(a) * r, rand() * 6, 0.8 + rand() * 0.7); }

  // vũng sáng ấm dưới đèn, chỉ thấy ban đêm
  for (const [x, yy, z, r] of [[2.4, 1.65, 1.9, 2.6], [-1.4, 1.65, 2.4, 2.2], [0, 0.82, 5.2, 1.7], [-2.6, 1.6, -0.6, 1.8]] as const) pools.push(pool(x, yy, z, r));

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: 'varying float vD; void main(){ vD = abs(position.x) / 17.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying float vD; void main(){ gl_FragColor = vec4(1., .86, .55, pow(max(1. - vD, 0.), 2.6) * uA); }',
  });
  const beam = new THREE.Mesh(merge([-1, 1].map((d) => paint(new THREE.ConeGeometry(1.7, 17, 10, 1, true).rotateZ((d * Math.PI) / 2).translate(d * 8.5, 0, 0), 0xffffff))), beamMat);
  beam.position.set(L.x, lampY, L.z);
  const fish = new THREE.Mesh(merge([
    paint(new THREE.OctahedronGeometry(0.5, 1).scale(1.5, 0.8, 0.45), 0xff8a4c, 0.08, rand),
    paint(new THREE.ConeGeometry(0.36, 0.55, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25).translate(-0.9, 0, 0), 0xffd76a),
  ].map(soft)), solid);
  fish.visible = false;
  fish.userData.moving = true; // không đổ bóng: bản đồ bóng chỉ chụp một lần
  group.add(new THREE.Mesh(merge(parts), solid), new THREE.Mesh(merge(glow), glowMat), new THREE.Mesh(merge(pools), poolMat), beam, fish);

  group.userData.lamps = [[L.x, lampY, L.z, 0xffd58a, 3], [2.4, 2.4, 1.9, 0xff8a3c, 2.2], [deck.x0 - 0.08, TOP + 0.2, deck.z1 - 0.12, 0xffc06a, 1.2], [0.98, 2.4, 5.3, 0xffc06a, 1]];
  return {
    group, top: 13,
    update(_dt, t, night) {
      glowMat.color.setScalar(0.8 + night * 1.5);
      poolMat.opacity = night * (0.75 + Math.sin(t * 9) * 0.06);
      beam.visible = night > 0.05; beamMat.uniforms.uA.value = night * 0.26; beam.rotation.y = 0.5 + t * 0.55;
      // cá nhảy: 1,1 giây bay vòng cung rồi lặn, mỗi 4 giây một lần, đổi bên
      const k = ((t + 2.6) % 4) / 1.1, side = Math.floor((t + 2.6) / 4) % 2 ? 1 : -1;
      fish.visible = k < 1;
      if (k >= 1) return;
      fish.position.set(side * (4.6 + k * 2.4) - 0.4, Math.sin(k * Math.PI) * 2.6 - 0.3, 8);
      fish.rotation.set(0, side > 0 ? 0 : Math.PI, Math.cos(k * Math.PI) * 1.1);
    },
  };
};

/** chèn điểm giữa (Catmull-Rom) vào vòng hệ số bán kính */
function round(k: number[]) {
  const n = k.length;
  return k.flatMap((v, i) => [v, (9 * (v + k[(i + 1) % n]) - k[(i + n - 1) % n] - k[(i + 2) % n]) / 16]);
}

/** đĩa sáng: tâm ấm, mép tắt dần về đen (cộng màu nên đen là không thấy) */
function pool(x: number, y: number, z: number, r: number) {
  const g = new THREE.CircleGeometry(r, 14).toNonIndexed().rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < 0.01) c.set([0.55, 0.3, 0.1], i * 3);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.translate(x, y, z);
}
