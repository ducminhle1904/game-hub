// Ba lô mở nắp, bàn chế tạo và huy hiệu kết chương: mỗi thứ một cảnh riêng, vẽ vào cửa sổ của bảng DOM tương ứng.
import * as THREE from 'three';
import { ITEMS, itemIndex, N_ITEMS, PLACES, UPGRADES } from '../../../shared/data.ts';
import { box, cyl, item, itemGeometry, mat, merged, mesh, painted, prop } from './models.ts';

function studio(fov: number, bg: number) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 40);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(-2, 4, 3);
  const rim = new THREE.DirectionalLight(0xa99bff, 1.6); rim.position.set(3, 2, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x5a4890, 1.3));
  return { scene, camera, bg };
}
export type Studio = ReturnType<typeof studio>;
const point = new THREE.Vector3();
/** chỗ trên khung theo tỉ lệ 0..1, để đặt nút DOM lên đúng vật */
export function project(s: Studio, p: THREE.Vector3): { x: number; y: number } {
  s.camera.updateMatrixWorld(); point.copy(p).project(s.camera);
  return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
}

/** ô của món k trong ba lô mở: lưới 3 x 3 */
export const BAG_CELLS = Array.from({ length: N_ITEMS }, (_, k) => new THREE.Vector3((k % 3 - 1) * 0.62, 0.12, (Math.floor(k / 3) - 1) * 0.52));
export function bagScene() {
  const s = studio(34, 0x2f2352);
  s.camera.position.set(0, 2.9, 2.2); s.camera.lookAt(0, 0.1, -0.1);
  const shell = mat(0xff8a3d, 0.45), lining = mat(0x3b2f5c, 0.8), cream = mat(0xf4ead8, 0.5);
  const body = new THREE.Group();
  body.add(box(2.02, 0.1, 1.72, lining, 0, -0.05, 0));
  for (const x of [-1.04, 1.04]) body.add(box(0.1, 0.3, 1.82, shell, x, 0.08, 0));
  for (const z of [-0.88, 0.88]) body.add(box(2.18, 0.3, 0.1, shell, 0, 0.08, z));
  for (const x of [-0.31, 0.31]) body.add(box(0.03, 0.12, 1.66, shell, x, 0.04, 0));
  for (const z of [-0.26, 0.26]) body.add(box(1.98, 0.12, 0.03, shell, 0, 0.04, z));
  // nắp lật ra sau
  const lid = new THREE.Group(); lid.position.set(0, 0.24, -0.9); lid.rotation.x = -1.9;
  lid.add(box(2.14, 0.12, 0.55, shell, 0, 0, 0.27), box(1.6, 0.03, 0.34, cream, 0, 0.07, 0.27), box(0.2, 0.08, 0.2, lining, 0, 0, 0.6));
  body.add(lid);
  s.scene.add(merged(...body.children));
  // đống đồ: tối đa sáu bản mỗi loại, chồng hai lớp
  const piles = BAG_CELLS.map((c, k) => {
    const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), painted, 6), o = new THREE.Object3D();
    for (let i = 0; i < 6; i++) {
      o.position.set(c.x + ((i % 3) - 1) * 0.13, 0.08 + Math.floor(i / 3) * 0.13, c.z + (i < 3 ? (i % 2) * 0.08 - 0.04 : -(i % 2) * 0.07));
      o.rotation.set(i * 0.4, i * 1.7, i * 0.3); o.scale.setScalar(0.8); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false; m.count = 0; s.scene.add(m);
    itemGeometry(k, (g) => { m.geometry.dispose(); m.geometry = g; });
    return m;
  });
  return { ...s, set(pack: readonly number[]) { piles.forEach((m, k) => { m.count = Math.min(6, pack[k] ?? 0); m.visible = m.count > 0; }); } };
}

/** giá ba món nâng cấp ở mép sau bàn, và chỗ bày nguyên liệu */
export const RACK = UPGRADES.map((_, i) => new THREE.Vector3((i - 1) * 0.85, 0.42, -0.55));
export const PADS = [new THREE.Vector3(-0.45, 0.14, 0.3), new THREE.Vector3(0.45, 0.14, 0.3)];
export function benchScene() {
  const s = studio(34, 0x2f2352);
  s.camera.position.set(0, 2.8, 2.7); s.camera.lookAt(0, 0.2, -0.15);
  const wood = mat(0xc99a66, 0.7), steel = mat(0xc9ccd8, 0.3, { metalness: 0.5 }), dark = mat(0x3b2f5c, 0.5), orange = mat(0xff8a3d, 0.4), cyan = mat(0x7fe3ff, 0.2, { emissive: 0x2ab8e0 });
  s.scene.add(box(2.9, 0.14, 1.8, wood, 0, -0.07, 0), box(2.9, 0.34, 0.07, dark, 0, 0.1, -0.9));
  for (const p of PADS) s.scene.add(cyl(0.3, 0.3, 0.02, dark, p.x, 0.01, p.z, 28));
  const models = [
    [cyl(0.13, 0.13, 0.24, orange, -0.12, 0, 0).rotateZ(Math.PI / 2), mesh(new THREE.ConeGeometry(0.11, 0.32, 8), steel, 0.17, 0, 0).rotateZ(-Math.PI / 2), box(0.08, 0.2, 0.09, dark, -0.14, -0.16, 0)],
    [mesh(new THREE.CapsuleGeometry(0.15, 0.24, 6, 18), steel), cyl(0.155, 0.155, 0.08, orange), cyl(0.05, 0.05, 0.08, dark, 0, 0.3, 0)],
    [cyl(0.075, 0.075, 0.42, dark, 0, 0, 0).rotateZ(Math.PI / 2), mesh(new THREE.OctahedronGeometry(0.11), cyan, 0.27, 0, 0), box(0.13, 0.18, 0.11, orange, -0.14, -0.08, 0)],
  ];
  const rack = RACK.map((p, i) => {
    const g = new THREE.Group(); g.add(...models[i]); g.position.copy(p);
    s.scene.add(g, cyl(0.24, 0.28, 0.16, dark, p.x, 0.08, p.z, 24));
    const stamp = new THREE.Group(); stamp.add(cyl(0.14, 0.14, 0.03, mat(0x2fbf71, 0.4)).rotateX(Math.PI / 2), box(0.04, 0.09, 0.02, mat(0xffffff), -0.04, -0.01, 0.03).rotateZ(0.7), box(0.04, 0.17, 0.02, mat(0xffffff), 0.03, 0.01, 0.03).rotateZ(-0.6));
    stamp.position.set(p.x + 0.24, p.y + 0.18, p.z + 0.2); s.scene.add(stamp);
    return { g, stamp };
  });
  const ghost = mat(0xbfb4e8, 0.8, { transparent: true, opacity: 0.25, depthWrite: false });
  const cache = new Map<string, THREE.Group>();
  const shown: THREE.Group[] = [];
  return {
    ...s,
    /** chọn món i: bày nguyên liệu, món đủ hiện thật, thiếu hiện mờ */
    set(sel: number, ups: number, need: readonly { k: number; ok: boolean }[], t: number) {
      rack.forEach((r, i) => { r.stamp.visible = !!(ups & (1 << i)); r.g.position.y = RACK[i].y + (i === sel ? 0.1 : 0); r.g.rotation.y = i === sel ? Math.sin(t) * 0.5 : 0.3; });
      for (const g of shown.splice(0)) g.visible = false;
      need.forEach((n, i) => {
        const key = `${n.k}${n.ok}`;
        let g = cache.get(key);
        if (!g) {
          g = item(n.k); g.scale.setScalar(1.5); s.scene.add(g); cache.set(key, g);
        }
        // model thật có thể đổ vào sau, nên tô mờ lại mỗi lần
        if (!n.ok) g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = ghost; });
        g.position.set(PADS[i].x, 0.27, PADS[i].z); g.rotation.set(0.2, 0.7, 0); g.visible = true; shown.push(g);
      });
    },
  };
}

export function medalScene() {
  const s = studio(28, 0x2f2352);
  s.camera.position.set(0, 0, 0.75);
  const base = new THREE.Group(), gold = mat(0xffc530, 0.25, { metalness: 0.7, emissive: 0x4a3000 });
  base.add(cyl(0.12, 0.12, 0.025, gold, 0, 0, 0, 40).rotateX(Math.PI / 2), mesh(new THREE.TorusGeometry(0.12, 0.014, 10, 48), mat(0xff8a3d, 0.3)), mesh(new THREE.OctahedronGeometry(0.065), mat(0xfff4e2, 0.2), 0, 0, 0.03));
  // ba viên quanh: ba nơi khó đã qua
  PLACES.forEach((_, i) => { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; base.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), mat([0x7fe3ff, 0x6fd66b, 0xff6a9d][i], 0.2), Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.02)); });
  const medal = prop('medal', base); s.scene.add(medal);
  return { ...s, set(t: number, calm: boolean) { medal.rotation.y = calm ? 0.25 : Math.sin(t * 1.2) * 0.5; } };
}
export const RES = ITEMS.map((i) => i.kind === 'res');
export const costOf = (i: number) => Object.entries(UPGRADES[i].cost).map(([id, n]) => ({ k: itemIndex(id as never), n: n as number }));
