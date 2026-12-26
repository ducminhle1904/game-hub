// Đồ tĩnh của bốn khu trong hầm (chọn phép, cầu thang, kho báu, sảnh ngai): mỗi khu gộp một lưới, màu ở đỉnh.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from './camp-set.ts';

type Parts = Map<string, THREE.BufferGeometry>;
const rand = (i: number) => { const v = Math.sin(i * 57.3 + 113.1) * 43758.5453; return v - Math.floor(v); };
const col = new THREE.Color();

/** cầu thang: bề sâu bậc, độ cao bậc, chu kỳ lặp của bậc và tường */
export const STEP = 0.8, RISE = 0.34, PERIOD = STEP * 4, SLOPE = RISE / STEP, WALL_X = 4.4;

function block(w: number, h: number, d: number, color: number, x: number, y: number, z: number, r = 0.08): THREE.BufferGeometry {
  const g = paint(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 3, h / 3, d / 3)), () => col.setHex(color));
  g.translate(x, y, z);
  return g;
}

function builder(parts: Parts) {
  const list: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), sc = new THREE.Vector3();
  /** đặt một model; tint nhân vào màu đỉnh */
  const put = (name: string, x: number, y: number, z: number, yaw = 0, s = 1, tint?: number, tilt = 0) => {
    const src = parts.get(name);
    if (!src) return;
    const g = src.clone().applyMatrix4(m.compose(at.set(x, y, z), q.setFromEuler(e.set(tilt, yaw, 0, 'YXZ')), sc.setScalar(s)));
    if (tint !== undefined) {
      const c = g.attributes.color, t = col.setHex(tint);
      for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b);
    }
    list.push(g);
  };
  return { list, put, done: () => mergeGeometries(list) };
}

/** nền lát gạch và tường sau có cột */
function hall(b: ReturnType<typeof builder>, tint: number, wallZ: number): void {
  for (let x = -4; x <= 4; x++) for (let z = -2; z <= 3; z++) if (z * 4 > wallZ - 1) b.put('dun_floor_tile_large', x * 4, -0.15, z * 4, Math.floor(rand(x * 7 + z) * 4) * (Math.PI / 2), 1, tint);
  for (let x = -4; x <= 4; x++) {
    b.put(x % 2 ? 'dun_wall_pillar' : 'dun_wall', x * 4, 0, wallZ, 0, 1, tint);
    b.put('dun_wall', x * 4, 4, wallZ, 0, 1, tint);
  }
}

/** cụm ba nến: [x, y, z, cỡ], đặt không xoay để lửa khớp bấc */
export const CANDLES = {
  relics: [-1, 1].flatMap((s) => [[5.6, -4.4], [6.3, -3.9], [9, -2]].map(([x, z]) => [s * x, 0, z, 1.2])),
  lose: [-1, 1].map((s) => [s * 3.4, 0.4, -3.6, 1.3]),
};
/** đầu ba bấc của model, tính từ gốc */
export const WICKS = [[0.15, 0.87, -0.08], [-0.09, 0.7, -0.04], [0.12, 0.63, 0.1]];

export function relicHall(parts: Parts, spots: readonly number[][]): THREE.BufferGeometry {
  const b = builder(parts);
  hall(b, 0x6a6488, -6.5);
  // bậc tế đàn dưới ba bệ
  b.list.push(block(12, 0.22, 3.6, 0x4a4466, 0, 0.02, -1.9, 0.1));
  for (const [x, , z] of spots) b.list.push(block(2.1, 0.2, 2.1, 0x6a6290, x, 0.12, z, 0.1));
  for (const s of [-1, 1]) {
    b.put('dun_pillar_decorated', s * 7.6, 0, -5.2, 0, 1.1, 0x8a84a8);
    b.put('dun_banner_red', s * 4, 2.6, -5.9, 0, 1, 0x9a80a0);
    b.put('hall_skull', s * 8.6, 0, -0.4, -s, 0.7);
    b.put('dun_rubble_large', s * 11.5, 0, -4.6, 0, 0.8, 0x6a6488);
  }
  for (const [x, y, z, k] of CANDLES.relics) b.put('dun_candle_triple', x, y, z, 0, k);
  return b.done();
}

/** bậc và tường cầu thang: trượt dọc đường dốc, lặp lại sau mỗi PERIOD */
export function stairFlight(parts: Parts): THREE.BufferGeometry {
  const b = builder(parts);
  for (let i = -14; i <= 30; i++) {
    const z = -i * STEP, y = z * SLOPE, k = ((i % 4) + 4) % 4;
    b.list.push(block(WALL_X * 2, 0.7, STEP + 0.04, [0x8a84a6, 0x7c7698, 0x86809f, 0x767092][k], 0, y - 0.35, z, 0.07));
    for (const s of [-1, 1]) {
      // gờ tường theo bậc, đá ốp lệch nhau
      b.list.push(block(0.7, 0.7, STEP, k % 2 ? 0x5b5578 : 0x645e82, s * (WALL_X - 0.15), y + 0.1, z, 0.12));
      for (let r = 0; r < 3; r++) if ((k + r) % 2 === 0) b.list.push(block(1, 1.1, STEP * 2 - 0.1, [0x4d476b, 0x565077, 0x464062][r], s * (WALL_X + 0.45 + (r % 2) * 0.06), y + 1 + r * 1.15, z - STEP / 2, 0.14));
      b.list.push(block(4, 6, STEP + 0.02, 0x2b2740, s * (WALL_X + 2.7), y + 1.4, z, 0.02));
      b.list.push(block(0.9, 0.35, STEP + 0.02, 0x7a7398, s * (WALL_X + 0.45), y + 4.55, z, 0.08));
      if (k === 0) {
        b.list.push(block(0.55, 5, 0.7, 0x746d94, s * (WALL_X - 0.02), y + 2.1, z, 0.14));
        b.put('dun_torch_mounted', s * (WALL_X - 0.5), y + 2, z, -s * (Math.PI / 2), 1.1);
      }
    }
  }
  return b.done();
}
/** cửa tầng dưới ở cuối thang, đứng yên */
export function stairDoor(z: number): THREE.BufferGeometry {
  const y = z * SLOPE, list: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) list.push(block(3, 9, 1, 0x3a3456, s * 3.6, y + 3, z, 0.2), block(0.8, 4.6, 1.3, 0x6c658e, s * 1.9, y + 2.3, z, 0.2));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI, g = block(1, 0.85, 1.3, i % 2 ? 0x7a739c : 0x6c658e, 0, 0, 0, 0.2);
    g.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 1.9, y + 4.5 + Math.sin(a) * 1.9, z);
    list.push(g);
  }
  list.push(block(12, 4, 0.8, 0x2b2740, 0, y + 8.4, z - 0.2));
  return mergeGeometries(list);
}

/** ngai đá trên hai bậc, lưng quay về -Z */
function throne(b: ReturnType<typeof builder>, z: number, stone: number, trim: number, cloth: number): void {
  b.list.push(block(7.6, 0.4, 4.2, stone, 0, 0.2, z, 0.12), block(5.6, 0.4, 3, stone, 0, 0.6, z - 0.4, 0.12));
  b.list.push(block(2.6, 0.9, 1.6, trim, 0, 1.25, z - 0.9, 0.2), block(2, 0.2, 1.3, cloth, 0, 1.75, z - 0.8, 0.09));
  b.list.push(block(2.8, 3.8, 0.55, trim, 0, 3, z - 1.75, 0.25), block(1.9, 2.7, 0.2, cloth, 0, 3.1, z - 1.45, 0.08));
  for (const s of [-1, 1]) {
    b.list.push(block(0.5, 0.75, 1.7, trim, s * 1.5, 1.9, z - 0.85, 0.2), block(0.5, 4.9, 0.6, stone, s * 1.55, 3.2, z - 1.75, 0.2));
    b.put('hall_skull', s * 1.55, 5.6, z - 1.7, 0, 0.55);
    b.list.push(block(0.62, 0.3, 0.5, 0xf2bc45, s * 1.5, 2.4, z - 0.05, 0.12));
  }
}
/** vương miện vàng, gốc ở đáy vành */
function crown(): THREE.BufferGeometry {
  const gold = () => col.setHex(0xffc94a);
  const list = [paint(new THREE.CylinderGeometry(0.5, 0.46, 0.28, 12, 1, true).translate(0, 0.14, 0), gold), paint(new THREE.TorusGeometry(0.48, 0.07, 5, 14).rotateX(Math.PI / 2), gold)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    list.push(paint(new THREE.ConeGeometry(0.13, 0.4, 5).translate(Math.sin(a) * 0.48, 0.45, Math.cos(a) * 0.48), gold));
    list.push(paint(new THREE.SphereGeometry(0.075, 6, 4).translate(Math.sin(a) * 0.49, 0.14, Math.cos(a) * 0.49), () => col.setHex(i % 2 ? 0xff4a6a : 0x5ad8ff)));
  }
  return mergeGeometries(list);
}
/** đống vàng: gò tròn rắc xu */
function hoard(b: ReturnType<typeof builder>, x: number, z: number, r: number, h: number, base = 0): void {
  b.list.push(paint(new THREE.SphereGeometry(r, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1).translate(x, base, z), (px, py, pz) => col.setHex(0x9a6418).multiplyScalar(0.85 + rand(px * 9 + py * 17 + pz * 5) * 0.4)));
  for (let i = 0; i < r * 26; i++) {
    const a = rand(i + x) * Math.PI * 2, d = Math.sqrt(rand(i * 3 + z)) * r * 1.05, y = Math.max(0, h * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) - 0.05);
    b.put('dun_coin', x + Math.cos(a) * d, base + y, z + Math.sin(a) * d, i, 1.15, undefined, (rand(i) - 0.5) * 0.9);
  }
}

export function treasury(parts: Parts): THREE.BufferGeometry {
  const b = builder(parts);
  hall(b, 0xb89a90, -8);
  throne(b, -4.6, 0x8d86a8, 0xb8a4c8, 0xc0344a);
  const c = crown().rotateZ(0.38).rotateX(0.18).translate(1, 0.88, -2.8);
  b.list.push(c);
  for (const s of [-1, 1]) {
    hoard(b, s * 5.4, -4.4, 2.5, 1.7);
    hoard(b, s * 8, -2, 1.8, 0.9);
    hoard(b, s * 3.6, -5.6, 1.5, 1.9);
    b.put('dun_pillar_decorated', s * 8.4, 0, -6.6, 0, 1.3);
    b.put('dun_banner_triple_red', s * 4.6, 3.2, -7.4, 0, 1);
    b.put('dun_coin_stack_large', s * 6.6, 0, -0.6, s, 1);
    b.put('dun_coin_stack_small', s * 5.8, 0, 0.4, -s, 1.1);
    b.put('dun_torch_mounted', s * 2.6, 3.4, -7.4, 0, 1.3);
  }
  b.put('chestOpen', -4.2, 0, -1.9, 0.45, 1.25);
  b.put('chestOpen', 4.6, 0, -2.3, -0.55, 1);
  hoard(b, -4.2, -1.9, 0.75, 0.6, 0.75);
  hoard(b, 4.6, -2.3, 0.6, 0.5, 0.6);
  b.put('dun_coin_stack_medium', -2.9, 0, -1.2, 1, 1);
  return b.done();
}

export function throneHall(parts: Parts): THREE.BufferGeometry {
  const b = builder(parts);
  hall(b, 0x524c78, -9);
  throne(b, -5, 0x4c466a, 0x625a84, 0x4a2260);
  for (const s of [-1, 1]) {
    for (const [x, z] of [[5.2, -7], [8.6, -3.6]]) b.put('dun_pillar_decorated', s * x, 0, z, 0, 1.6, 0x6a6490);
    b.put('dun_banner_red', s * 3.2, 3.4, -8.4, 0, 1.3, 0x7a50b0);
    b.put('dun_rubble_large', s * 10.6, 0, -6, 0, 0.8, 0x524c78);
    b.put('hall_skull_candle', s * 6.2, 0, -2.2, -s * 0.5, 0.9);
  }
  for (const [x, y, z, k] of CANDLES.lose) b.put('dun_candle_triple', x, y, z, 0, k);
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1;
    b.put(['hall_bone_A', 'hall_bone_B', 'hall_skull'][i % 3], s * (2.6 + rand(i) * 5), 0.02, -3 + rand(i + 30) * 5, rand(i + 7) * 6.3, i % 3 === 2 ? 0.5 : 1);
  }
  return b.done();
}

/** bàn tay xương trồi lên đỡ di vật, gốc ở cổ tay dưới đất, lòng bàn tay ngửa ở y ≈ 2 */
export function boneArm(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [], bone = () => col.setHex(0xd8ceb4);
  const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) => {
    const a = new THREE.Vector3(ax, ay, az), d = new THREE.Vector3(bx, by, bz).sub(a), len = d.length();
    const g = paint(new THREE.CapsuleGeometry(r, len, 2, 6), bone);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(ax + (bx - ax) / 2, ay + (by - ay) / 2, az + (bz - az) / 2);
    list.push(g);
  };
  seg(-0.13, 0, 0, -0.07, 1.35, 0, 0.09); seg(0.13, 0, 0, 0.07, 1.35, 0, 0.08);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5, c = Math.cos(a), s = Math.sin(a);
    seg(0, 1.4, 0, c * 0.4, 1.68, s * 0.4, 0.075); seg(c * 0.4, 1.68, s * 0.4, c * 0.55, 2.02, s * 0.55, 0.06); seg(c * 0.55, 2.02, s * 0.55, c * 0.45, 2.28, s * 0.45, 0.045);
  }
  return mergeGeometries(list);
}
