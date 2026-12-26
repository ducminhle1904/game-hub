// Phần tĩnh của trại: gộp đồ đứng yên, nền đất, lối đá, cỏ, lá.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const rand = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** gò đất: phẳng quanh lửa, bệ, lối vào; nhấp nhô dần ra ngoài */
export function height(x: number, z: number): number {
  const flat = smooth(7, 13, Math.hypot(x, (z + 1) * 1.15));
  return flat * (Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) * 0.7 + Math.sin(x * 0.77 - z * 0.53) * 0.25 + 0.35);
}

/** [tên, x, z, xoay, cỡ, y] */
type Put = [string, number, number, number?, number?, number?];
const PROPS: Put[] = [
  // quanh lửa và chỗ ngồi
  ['polypizza_bonfire1', 0, 3, 0, 1.25], ['polypizza_log', -2.6, 2.7, Math.PI / 2, 1.25], ['polypizza_log', 1.9, 0.9, -0.5],
  ['med_tent', -8.4, -2.4, 0.7, 1.35], ['med_weaponrack', -5.4, 0.4, 0.5], ['med_resource_lumber', 3.9, 4.6, 0.8, 1.1],
  ['dun_sword_shield', -5.0, 3.0, 0.9, 0.7], 
  ['dun_box_small', -5.9, 1.6, 0.3], ['dun_barrel_large', -6.4, 2.6, 0, 0.65],
  ['hall_lantern_standing', -3.6, 4.9, 0, 1], ['hall_lantern_standing', 3.1, -5.6], ['dun_keg', 6.2, 0.6, -0.7, 0.6],
  // hai bên cổng
  ['dun_rubble_large', -8.4, -8.6, 0.15], ['dun_rubble_large', 8.6, -9.2, -0.2], ['hall_fence_pillar', -4.3, -7.2], ['hall_fence', -6.5, -7.1, 0.05], ['hall_fence_broken', -10.6, -6.5, 0.2],
  ['hall_fence_pillar', 4.3, -7.2], ['hall_fence', 11.6, -6.4, -0.25], ['hall_post_lantern', -5.3, -4.6, 0.6], ['hall_post_lantern', 5.3, -4.6, -0.6],
  ['hall_skull_candle', -3.5, -6.3, 0.3], ['hall_skull_candle', 3.7, -6.5, -0.4, 0.8],
  // bãi mộ
  ['hall_gravestone', -9.6, -3.6, 0.3], ['hall_gravemarker_A', -11.4, -1.4, 0.5], ['hall_grave_A', -10.8, -4.6, 0.2], ['hall_gravestone', 11.3, -2.2, -0.5], ['hall_gravemarker_A', 10.2, 1.4, -0.3],
  // vật tối ở tiền cảnh
  ['hall_gravestone', -7.0, 6.8, 0.45, 1.15], ['hall_gravemarker_A', -5.6, 7.9, -0.2], ['hall_gravemarker_A', 8.0, 6.4, -0.5, 1.2], ['hall_tree_dead_medium', 9.6, 5.6, 1, 1.2], ['hall_tree_dead_small', -9.4, 5.4, 2, 1.3],
  ['hall_skull', 6.4, 6.6, -0.6, 0.6], ['hall_bone_A', 5.6, 7.3, 1], ['hall_bone_B', -4.4, 6.8, 2], ['hall_ribcage', -8.6, 3.8, 0.8, 0.8],
  ['med_rock_single_C', 7.2, 3.8, 1, 1.4], ['med_rock_single_A', -7.8, 5.2, 2, 1.3], ['med_rock_single_D', 4.9, -6.2, 0, 1.1], ['med_rock_single_D', -12, 2, 1, 1.8], ['med_rock_single_C', 12.6, -3.8, 3, 2],
];
/** đồ của người đang ngồi quanh lửa: sang sảnh thì cất, không thì đứng chắn bệ */
const SITTING: Put[] = [
  ['gear_sword_2handed', 3.9, 0.5, -0.5, 0.85], ['gear_arrow_bundle', 3.0, 3.1, 1, 1],
  ['gear_spellbook_open', -2.2, 3.9, 2.2, 0.9, 0.02], ['gear_mug_full', 1.3, 4.3, 0.4, 0.8],
];
/** rừng cây khô mờ dần trong sương: hai bên và sau cổng */
function forest(): Put[] {
  const out: Put[] = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1, back = rand(i) * 20;
    out.push([`hall_tree_dead_${['large', 'large', 'medium'][i % 3]}`, side * (5.5 + rand(i + 40) * 17), -9.5 - back, rand(i + 7) * 6.28, 1.1 + rand(i + 9) * 0.8]);
  }
  for (let i = 0; i < 6; i++) out.push([`hall_tree_dead_${i % 2 ? 'medium' : 'large'}`, (i % 2 ? 1 : -1) * (12.5 + rand(i + 90) * 4), -6 + i * 1.8, i * 1.7, 1.2]);
  return out;
}

const col = new THREE.Color(), tmp = new THREE.Color();
export function paint(g: THREE.BufferGeometry, color: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) color(p.getX(i), p.getY(i), p.getZ(i)).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
  return g;
}
function ground(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(100, 74, 60, 46).rotateX(-Math.PI / 2).translate(0, 0, -14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return paint(g, (x, _y, z) => {
    const n = Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2) * Math.sin(z * 1.1 + Math.sin(x * 0.5) * 2), k = rand(x * 3.1 + z * 7.7);
    col.setHex(0x34394a).lerp(tmp.setHex(0x2c4038), smooth(-0.2, 0.7, n));
    // đất nện quanh lửa và dọc lối vào cổng
    const dirt = Math.max(1 - smooth(2, 5, Math.hypot(x, z - 3)), (1 - smooth(1.4, 2.8, Math.abs(x))) * (1 - smooth(1, 4, z)));
    return col.lerp(tmp.setHex(0x5a4438), dirt).multiplyScalar(0.85 + k * 0.3);
  });
}
function litter(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], free = (x: number, z: number) => Math.hypot(x, z - 3) > 2.4 && (Math.abs(x) > 1.7 || z > 1);
  // cỏ khô: mỗi khóm ba lá nhọn
  for (let i = 0; i < 420; i++) {
    const x = (rand(i) - 0.5) * 34, z = -11 + rand(i + 999) * 21;
    if (!free(x, z)) continue;
    const h = height(x, z), c = rand(i + 5) > 0.5 ? 0x7d6a45 : 0x566048;
    for (let k = 0; k < 3; k++) {
      const s = 0.18 + rand(i * 3 + k) * 0.3;
      out.push(paint(new THREE.ConeGeometry(0.045, s, 3, 1, true).translate(0, s / 2, 0).rotateZ((k - 1) * 0.45).rotateY(i + k).translate(x + (k - 1) * 0.07, h, z), () => col.setHex(c)));
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = (rand(i + 3000) - 0.5) * 22, z = -7 + rand(i + 4000) * 16;
    if (!free(x, z)) continue;
    const c = [0x8a4a28, 0x6e3a2a, 0x9a7a34][i % 3];
    out.push(paint(new THREE.CircleGeometry(0.1 + rand(i) * 0.07, 4).scale(1, 0.55, 1).rotateX(-Math.PI / 2).rotateY(rand(i + 8) * 6.3).translate(x, height(x, z) + 0.015, z), () => col.setHex(c)));
  }
  return out;
}

function placer(parts: Map<string, THREE.BufferGeometry>, list: THREE.BufferGeometry[]): (...p: Put) => void {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
  return (name, x, z, yaw = 0, s = 1, y = 0) => {
    const g = parts.get(name);
    if (g) list.push(g.clone().applyMatrix4(m.compose(at.set(x, height(x, z) + y, z), q.setFromAxisAngle(up, yaw), sc.setScalar(s))));
  };
}
export function buildSitting(parts: Map<string, THREE.BufferGeometry>): THREE.BufferGeometry | null {
  const list: THREE.BufferGeometry[] = [], put = placer(parts, list);
  for (const p of SITTING) put(...p);
  return list.length ? mergeGeometries(list) : null;
}
export function buildStatic(parts: Map<string, THREE.BufferGeometry>): THREE.BufferGeometry {
  const list = [ground(), ...litter()], put = placer(parts, list);
  for (const p of [...PROPS, ...forest()]) put(...p);
  // lối đá từ lửa vào bậc cổng
  for (let i = 0; i < 8; i++) put(`hall_path_${'ABC'[i % 3]}`, Math.sin(i * 2.3) * 0.25, 1 - i * 1.05, i * 1.9, 0.8 + rand(i) * 0.15, -0.05);
  // vòng đá quanh lửa
  for (let i = 0; i < 11; i++) put('med_rock_single_C', Math.cos(i * 0.571) * 1.3, 3 + Math.sin(i * 0.571) * 1.3, i * 2, 0.34 + rand(i) * 0.12);
  return mergeGeometries(list);
}
