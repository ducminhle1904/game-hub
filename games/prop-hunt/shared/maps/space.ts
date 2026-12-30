// Trạm vũ trụ trên mặt trăng (trọng lực thấp): bãi đáp, khu module, nhà kính, phòng điều khiển, bãi hàng, khoan, pin mặt trời.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

const ENV: Env = {
  skyTop: 0x060a1f, skyBottom: 0x1b2750, fog: { color: 0x141c3d, near: 90, far: 200 },
  sun: { color: 0xdfe8ff, power: 2.6, dir: [0.45, 1, 0.55] }, hemi: { sky: 0x8fb6ff, ground: 0x6a5a80, power: 1.45 },
  exposure: 1.08, saturation: 0.08, contrast: 0.06, ambient: 'stars', base: { side: 0x3b4060, top: 0x8b90a8, mat: 'stone' }, music: 'space', step: 'concrete', floor: 'polish',
};
const TEAL = 0x2fe6d0, ORANGE = 0xff9a3c, HULL = 0xd7dbe8;
export function build(seed: number): MapData {
  const k = new MapKit('space', 'Trạm vũ trụ', 'Căn cứ mặt trăng trọng lực thấp: bãi đáp, nhà kính và bãi hàng', seed, { w: 50, d: 44 }, ENV, 11);
  const floor = (x: number, z: number, w: number, d: number, color: number, mat: 'metal' | 'tile' | 'grass' = 'metal', y = 0) => k.block({ x, z, w, d, y, h: 0.05, color, mat, solid: false });
  const strip = (x: number, z: number, w: number, d: number, color: number) => k.block({ x, z, w, d, y: 0.02, h: 0.05, color, mat: 'glow', solid: false });
  floor(-1, 0, 4, 40, 0x646b86); floor(0, 1, 46, 3.6, 0x646b86, 'metal', 0.003);
  for (const x of [-3, 1]) { strip(x, -8, 0.14, 13, TEAL); strip(x, 12, 0.14, 17, TEAL); }
  for (const z of [-0.8, 2.8]) { strip(-13, z, 19, 0.14, ORANGE); strip(12, z, 21, 0.14, ORANGE); }

  k.hunterSpawn([-2.2, 17], [-1, 17], [0.2, 17], [-2.2, 19], [-1, 19], [0.2, 19]);
  k.propSpawn([-22, -8], [-10.5, -9], [4, -13], [15.3, -10.5], [22, -9], [23, 4], [-22, 5], [-15, 9], [-21, 19], [17.5, 8], [22, 19], [7, -4]);
  k.pickup([-23, -15], [-6.5, -8], [23, -1.8], [23, -3], [-23, 1], [-10, 19.5], [18, 20], [5, 6]);
  k.pad(-9.2, -5.4, 9, TEAL); k.pad(20.6, 3.4 - 0.1, 9, ORANGE);
  k.zone('wind', 5.5, -8, 3, 4, 3.5, { dx: -1, dz: 0, y1: 4 });
  k.block({ x: 5.5, z: -8, w: 3, h: 0.06, d: 4, color: 0x2a3050, mat: 'metal', solid: false });
  for (let i = 0; i < 5; i++) strip(5.5, -9.6 + i * 0.8, 2.6, 0.12, TEAL);
  k.portal({ x: 22, y: 0, z: -7 }, { x: -21, y: 0, z: 14 }, 'Cổng dịch chuyển');
  for (const [x, z] of [[22, -7], [-21, 14]]) k.block({ shape: 'cyl', x, z, y: 0.03, w: 1.9, h: 0.08, d: 1.9, color: 0xa86bff, mat: 'glow', solid: false });

  // Bãi đáp (tây bắc): bệ cao 1.5m có dốc, tàu đổ bộ
  k.put('space/landingpad_large', -17, -14);
  k.block({ shape: 'ramp', x: -17, z: -8.4, r: 180, w: 3, h: 1.5, d: 3.8, color: 0x7d849c, mat: 'metal' });
  k.put('space/lander_A', -17.6, -14.8, 25, { y: 1.5, s: 0.85, prop: false });
  k.put('space/containers_A', -14.4, -11.6, 0, { y: 1.5 }); k.put('space/containers_C', -19.8, -11.4, 20, { y: 1.5 });
  for (const [x, z] of [[-20, -10.8], [-14, -10.8], [-20, -17.2], [-14, -17.2]]) k.put('space/lights', x, z, 0, { s: 0.7, y: 1.5, prop: false });
  k.put('space/cargodepot_B', 13.4, -19); k.put('space/cargodepot_C', 21, -19);

  // Dãy module + đường hầm phía bắc
  k.put('space/basemodule_A', -6.5, -18.4); k.put('space/tunnel_straight_A', -0.4, -18.8, 0, { s: 0.95 }); k.put('space/basemodule_E', 5.6, -18.4);
  k.put('space/roofmodule_solarpanels', -6.5, -18.4, 0, { y: 3, s: 0.8, solid: false }); k.put('space/basemodule_C', -22.4, -2.8, 90, { s: 0.75 });
  k.put('space/basemodule_garage', -22, 9.4, 90, { s: 0.75 }); k.put('space/structure_tall', -0.4, -18.8, 0, { s: 0.5, y: 1.7, solid: false });
  for (const x of [-9.6, -8.2, -5, -3.6]) k.put('space/containers_B', x, -14.4, k.pick([0, 90]));
  k.put('space/cargo_A', 1.2, -15.4); k.put('space/cargo_B', 2.9, -15.4, 90); k.put('proto/Barrel_B', 9.3, -15.6); k.put('proto/Barrel_B', 9.3, -14.5);

  // Phòng điều khiển (đông bắc): tường cao phía bắc/tây, thấp phía nam/đông, hai cửa
  floor(17, -10, 14, 11, 0x39486e, 'tile', 0.006);
  const wall = (x: number, z: number, w: number, d: number, h: number) => { k.block({ x, z, w, d, h, color: HULL, mat: 'metal', occlude: h > 2 }); k.block({ x, z, w: w + 0.04, d: d + 0.04, y: h, h: 0.12, color: TEAL, mat: 'glow', solid: false }); };
  wall(17, -15.5, 14, 0.4, 2.8); wall(10, -13.5, 0.4, 4, 2.8); wall(10, -6.5, 0.4, 4, 2.8);
  wall(12, -4.5, 4, 0.4, 1.1); wall(20.5, -4.5, 7, 0.4, 1.1); wall(24, -13.3, 0.4, 4.4, 1.1); wall(24, -6.7, 0.4, 4.4, 1.1);
  k.block({ x: 17, z: -15.25, y: 1, w: 8, h: 1.5, d: 0.1, color: 0x123a66, mat: 'glow', solid: false });
  for (let i = 0; i < 9; i++) k.block({ x: 13.6 + i * 0.85, z: -15.18, y: 1.15, w: 0.4, h: 0.3 + k.rnd() * 0.9, d: 0.06, color: i % 3 ? TEAL : ORANGE, mat: 'glow', solid: false });
  for (const x of [13.4, 17, 20.6]) {
    const t = k.put('proto/table_medium_long', x, -13.9);
    k.on(t, k.pick(['furn/book_set', 'proto/Box_B', 'rest/menu']), -0.9, 0); k.on(t, k.pick(['gear/mug_full', 'gear/mug_empty', 'proto/Can_A']), 0.9, 0.2); k.on(t, 'furn/pictureframe_standing_B', 0, -0.3);
    k.put('furn/chair_C', x, -12.2, 180 + k.range(-25, 25));
  }
  const rt = k.put('furn/table_medium', 16, -8.6); k.on(rt, 'proto/Box_A', -0.4, 0); k.on(rt, 'furn/book_single', 0.4, 0.3); k.on(rt, 'gear/mug_full', 0.2, -0.4);
  k.put('furn/chair_A', 14.2, -8.6, 90); k.put('furn/chair_A', 17.8, -8.6, 270);
  k.put('furn/cabinet_medium', 11, -7, 90); k.put('furn/cabinet_small_decorated', 11, -14.6, 90); k.put('furn/lamp_standing', 23.2, -14.6); k.put('furn/cactus_medium_A', 23.2, -5.4); k.put('rest/fridge_B', 23, -11.4, 270, { s: 0.9, prop: false });
  k.scatter(['proto/Box_A', 'proto/Box_C', 'furn/chair_stool', 'furn/pillow_A', 'proto/Can_B', 'furn/cactus_small_A'], 6, { x0: 11.5, z0: -11, x1: 23, z1: -5 }, { gap: 0.8 });

  // Nhà kính (tây nam): khung kính, luống cây, hai cửa rộng
  floor(-12, 13, 12, 11, 0x5a8f56, 'grass', 0.006);
  const glass = (x: number, z: number, w: number, d: number, h: number) => { k.block({ x, z, w, d, h, color: 0x9ff2ec, mat: 'glass', occlude: h > 2 }); k.block({ x, z, w: w + 0.1, d: d + 0.1, y: h, h: 0.16, color: HULL, mat: 'metal', solid: false }); };
  glass(-12, 7.5, 6, 0.25, 2.6); glass(-18, 9.5, 0.25, 4, 2.6); glass(-18, 17, 0.25, 3, 2.6); glass(-12, 18.5, 12, 0.25, 1.1); glass(-6, 10, 0.25, 5, 1.1); glass(-6, 17, 0.25, 3, 1.1);
  for (const [x, z] of [[-18, 7.5], [-15, 7.5], [-9, 7.5], [-6, 7.5], [-18, 18.5], [-6, 18.5]]) k.block({ x, z, w: 0.3, h: 3, d: 0.3, color: HULL, mat: 'metal' });
  const veg = ['furn/cactus_small_A', 'furn/cactus_small_B', 'hall/pumpkin_orange_small', 'hall/pumpkin_yellow_small', 'rest/food_ingredient_lettuce', 'rest/food_ingredient_tomato', 'rest/food_ingredient_carrot'];
  for (const z of [10.6, 15.4]) for (const x of [-14.6, -9.4]) {
    k.block({ x, z, w: 3.4, h: 0.6, d: 1.3, color: 0x7a5540, mat: 'dirt' });
    for (let i = 0; i < 4; i++) k.put(k.pick(veg), x - 1.2 + i * 0.8, z, k.range(0, 360), { y: 0.6 });
  }
  for (const [x, z] of [[-17, 17.6], [-7, 8.6], [-17, 8.6]]) k.put('city/bush', x, z);
  k.put('rest/jar_A_large', -12, 8.4); k.put('rest/jar_C_large', -11, 8.4); k.put('med/bucket_water', -13.2, 8.4); k.put('med/sack', -10, 8.5, 80);
  k.scatter(['furn/cactus_medium_A', 'furn/cactus_medium_B', 'med/bucket_water', 'med/sack', 'proto/Box_C'], 4, { x0: -17.5, z0: 11.8, x1: -6.5, z1: 14.3 }, { gap: 0.6 });

  // Bãi hàng (đông nam)
  floor(14, 13, 20, 16, 0x555a72, 'metal', 0.004);
  for (const [x, z] of [[5, 6], [5, 20]]) { strip(x + 9, z, 18, 0.2, 0xffd54a); }
  k.put('space/cargodepot_A', 21.8, 13.5, 270); k.put('space/cargo_A_stacked', 8, 11); k.put('space/cargo_B_stacked', 14, 18.6, 90);
  const cargo = ['space/cargo_A', 'space/cargo_B', 'space/cargo_A_packed', 'space/cargo_B_packed'];
  for (const [x, z] of [[8, 16], [13.6, 11], [15.4, 11]]) { const c = k.put(k.pick(cargo), x, z); if (k.chance(0.6)) k.on(c, k.pick(['space/containers_A', 'space/containers_D'])); }
  for (let i = 0; i < 4; i++) { k.put(k.pick(['space/containers_A', 'space/containers_B', 'space/containers_C', 'space/containers_D']), 4.6, 9.5 + i * 1.7); k.put('proto/Barrel_A', 24.2, 6.6 + i * 1.1, 0, { explosive: i < 2, tint: i < 2 ? 0xff6655 : undefined }); }
  k.put('space/spacetruck_trailer', 9, 19.6, 90); k.put('space/spacetruck_large', 24, 19, 180);
  k.scatter([...cargo, 'proto/Box_A', 'proto/Box_B', 'proto/Barrel_C', 'space/containers_C', 'proto/Pallet_Small'], 11, { x0: 5.6, z0: 7, x1: 17, z1: 17 }, { gap: 0.9, snap: true });

  // Hàng xếp ngăn nắp: thùng nhỏ cạnh đường ống, ghế chờ, bình khí, kiện hàng
  for (let i = 0; i < 6; i++) k.put(i % 2 ? 'space/containers_A' : 'space/containers_D', -10 + i * 1.7 + (i > 2 ? 11 : 0), -12.2);
  for (let i = 0; i < 5; i++) k.put(i % 2 ? 'proto/Can_A' : 'proto/Can_B', 9.2, -13.4 + i * 0.55);
  for (let i = 0; i < 5; i++) k.put('proto/Box_C', 6 + i * 1.15, 21.4, 0);
  for (let i = 0; i < 4; i++) k.put(i % 2 ? 'proto/Can_A' : 'med/sack', 17.5 + i * 0.9, 21.3);
  for (let i = 0; i < 4; i++) { k.put('furn/chair_stool', -5.3, 8.8 + i * 1.1); k.put('proto/Barrel_C', -24.2, 6 + i * 1.1 + 6); k.put('med/crate_B_small', 24.3, -3 + i * 0.85); }
  for (let i = 0; i < 4; i++) { k.put('proto/Box_A', -5.4 + i * 0.7, -15.2, i * 20); k.put('dun/trunk_small_B', 12 + i * 1.2, -16.4); }

  // Khoan (tây) + pin mặt trời (đông) + đá
  k.put('space/drill_structure', -13, -3.6, 0, { s: 0.7 }); k.put('space/rocks_A', -15.5, 4.6, 40, { s: 0.6 });
  for (const [x, z] of [[-10, -2.6], [-16.4, -2.2], [-18, 3.6], [-9, 4.6], [-6, -4]]) k.put(k.pick(['space/rock_A', 'space/rock_B', 'med/rock_single_C', 'med/rock_single_E']), x, z, k.range(0, 360));
  k.put('med/resource_stone', -12.6, 4.8, 30); k.put('med/wheelbarrow', -20, 2.4, 120); k.put('med/crate_long_A', -17, 5.2);
  const junk = ['med/rock_single_B', 'med/rock_single_D', 'space/containers_B', 'proto/Box_B', 'med/bucket_empty', 'med/crate_A_small'];
  k.scatter(junk, 4, { x0: -20, z0: -5, x1: -5, z1: -0.2 }, { gap: 0.8 }); k.scatter(junk, 3, { x0: -20, z0: 2.4, x1: -5, z1: 6 }, { gap: 0.8 });
  for (const x of [8, 11.4, 14.8]) for (const z of [-2.6, 4.6]) k.put('space/solarpanel', x, z, 0, { prop: false });
  k.put('space/windturbine_tall', 23.5, 0, 270, { s: 0.6 }); k.put('space/windturbine_low', -23, 19.8, 45, { s: 0.7 });
  for (const [x, z] of [[-24, -21], [-24, 4], [3.6, 9.4], [2.5, 20]]) k.put(k.pick(['space/rock_A', 'space/rock_B']), x, z, k.range(0, 360));
  for (const [x, z] of [[-4, -12], [2, -4], [-4, 6], [2, 14], [-4, 20.5]]) k.put('space/lights', x, z, 45, { s: 0.6, prop: false });

  // Đèn + tương tác
  for (const [x, y, z, c, g] of [[17, 3, -10, 0x7fd8ff, 'dk'], [-12, 3, 13, 0x8fffa0, 'kinh'], [14, 4, 13, ORANGE, 'hang'], [-13, 4, -3, ORANGE, 'khoan'], [-17, 4.5, -14, TEAL, 'dap'], [-1, 3, -15, TEAL, 'dap']] as const) k.light(x, y, z, c, 9, 13, { group: g });
  k.use({ kind: 'light', x: 11, z: -12, y: 1.2, label: 'Đèn phòng điều khiển', group: 'dk', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: -6.6, z: 8.4, y: 1.2, label: 'Đèn nhà kính', group: 'kinh', init: 1, sound: 'switch' });
  k.use({ kind: 'sound', x: 17, z: -14, y: 1.2, label: 'Dùng máy tính', sound: 'computer', autoOff: 8, fx: { kind: 'glow', dx: 0, dy: 0.4, dz: 0 } });
  k.use({ kind: 'sound', x: -13.6, z: -11, y: 2, label: 'Còi phóng tàu', sound: 'alarm', autoOff: 8, reach: 3.2, fx: { kind: 'smoke', dx: -4, dy: 0, dz: -4 } });
  k.use({ kind: 'toggle', x: -13, z: -1.2, y: 1, label: 'Chạy máy khoan', sound: 'engine', autoOff: 12, reach: 3, fx: { kind: 'spark', dx: 0, dy: 0.3, dz: -1.6 } });
  k.use({ kind: 'toggle', x: -9.4, z: 10.6, y: 0.9, label: 'Tưới cây', sound: 'tap', autoOff: 10, fx: { kind: 'water', dx: 0, dy: 0.8, dz: 0 } });
  k.use({ kind: 'heal', x: 23, z: -11.4, y: 1, label: 'Ăn khẩu phần vũ trụ', sound: 'heal', cooldown: 25, reach: 3 });
  k.block({ x: -3.6, z: -6.4, w: 0.3, h: 1.1, d: 0.3, color: ORANGE, mat: 'glow' });
  const g = k.door('proto/Door_B', 10, -10, 90, { label: 'Cửa khí', motion: 'slide', sound: 'gate' });
  k.use({ kind: 'lever', x: 8.8, z: -12, y: 1, label: 'Gạt cần cửa khí', targets: [g], sound: 'lever' });

  k.mover({ m: 'space/spacetruck', path: [[-2.4, -10], [0.4, -10], [0.4, 14], [-2.4, 14]], speed: 5, knock: 12, dmg: 8, sound: 'engine' });
  k.mover({ m: 'space/spacetruck_trailer', path: [[-16.5, 1], [19, 1]], loop: false, speed: 4.5, knock: 11, dmg: 6 });
  return k.build();
}
export const entry: MapEntry = { id: 'space', name: 'Trạm vũ trụ', desc: 'Căn cứ mặt trăng trọng lực thấp: bãi đáp, nhà kính và bãi hàng', icon: 'rocket', color: '#4456B5', build };
