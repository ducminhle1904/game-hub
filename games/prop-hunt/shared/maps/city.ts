// Góc phố: ngã tư, chợ vỉa hè, công viên có ao, hẻm thùng rác, góc công trường, bãi dọn nhà.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

const ENV: Env = {
  skyTop: 0x8fc4ee, skyBottom: 0xffc277, fog: { color: 0xffd09a, near: 80, far: 180 },
  sun: { color: 0xffd59a, power: 3.1, dir: [0.7, 0.85, 0.25] }, hemi: { sky: 0xc4dcff, ground: 0xb88a68, power: 1.15 },
  exposure: 1, saturation: 0.08, contrast: 0.08, ambient: 'dust', base: { side: 0x8a6a55, top: 0xc9b9a6, mat: 'stone' }, music: 'city', step: 'concrete', floor: 'polish', clouds: 0.3, flowers: [0xffffff, 0xffd35c, 0xff8f7a],
};
export function build(seed: number): MapData {
  const k = new MapKit('city', 'Góc phố', 'Ngã tư chiều vàng: chợ, công viên, hẻm nhỏ và công trường', seed, { w: 50, d: 40 }, ENV);
  const road = (m: string, x: number, z: number, r = 0) => k.put('city/' + m, x, z, r, { y: -0.38, solid: false, prop: false, occlude: false });
  road('road_junction', 0, 5);
  road('road_straight', 0, -15); road('road_straight_crossing', 0, -5); road('road_straight_crossing', 0, 15);
  road('road_straight', -20, 5, 90); road('road_straight_crossing', -10, 5, 90); road('road_straight_crossing', 10, 5, 90); road('road_straight', 20, 5, 90);
  const pave = (x0: number, z0: number, x1: number, z1: number, color: number, mat: 'tile' | 'grass' | 'dirt' | 'stone' = 'tile', y = 0) =>
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y, h: 0.07, color, mat, solid: false });
  pave(-25, -20, -5, 0, 0xd8c3a5); pave(-25, 10, -5, 20, 0x9d8f86, 'stone'); pave(5, 10, 25, 20, 0xb58a5a, 'dirt');
  pave(5, -20, 25, -13, 0xd8c3a5); pave(5, -13, 25, 0, 0x7fb55a, 'grass'); pave(8, -8, 25, -6, 0xe3cfa8, 'tile', 0.01);

  // Dãy nhà phía bắc và tây
  k.put('city/building_A_withoutBase', -22, -16.4); k.put('city/building_B_withoutBase', -15, -16.7); k.put('city/building_C_withoutBase', -8, -16.7);
  k.put('city/building_D_withoutBase', -21.7, -8.8, 90); k.put('city/building_A_withoutBase', -21.4, -1.8, 90, { s: 0.62, prop: false });
  k.put('city/building_F_withoutBase', 11, -16.7); k.put('city/building_H_withoutBase', 21, -16.7);
  k.put('city/building_B_withoutBase', -21.8, 15.6, 90);
  k.put('city/watertower', -15, -16.7, 0, { y: 7.8, s: 0.9, solid: false });

  // Đèn đường + đèn giao thông
  for (const [x, z, r] of [[-5.6, -11, 90], [5.6, -12, 270], [-5.6, 14, 90], [5.6, 17, 270], [-16, -0.6, 0], [16, -0.6, 0], [-16, 10.6, 180], [17, 10.6, 180]]) k.put('city/streetlight', x, z, r);
  k.put('city/trafficlight_A', -5.6, -0.6, 0); k.put('city/trafficlight_B', 5.6, -0.6, 270); k.put('city/trafficlight_A', 5.6, 10.6, 180); k.put('city/trafficlight_B', -5.6, 10.6, 90);
  for (const [x, z] of [[-5.9, -3], [5.9, -3], [-12, 10.7], [12, -0.7], [-5.9, -18.6]]) k.put('city/firehydrant', x, z);

  // Điểm sinh, vật phẩm trước khi rải đồ
  // Ngoài tầm hai tuyến xe (thợ săn đứng yên suốt giờ trốn)
  k.hunterSpawn([6.6, -0.8], [8, -0.8], [9.4, -0.8], [6.6, -2.2], [10.8, -0.8], [9.4, -2.2]);
  k.propSpawn([-12.5, -11], [-9, -11.5], [-13, -2], [12, -11], [21, -10], [21, -2.5], [-15.5, 13.5], [-8, 18], [9.8, 15.8], [22, 13], [13.6, 16]);
  k.pickup([-6.3, -11], [6.5, -5], [23.5, -10], [-16, 17.5], [14, 18.5], [0, -18], [-23, 4], [23, 7]);
  k.pad(-18.4, -4, 14); k.pad(23, -4, 13);
  k.portal({ x: -23, y: 0, z: 6 }, { x: 24, y: 0, z: -1.2 }, 'Chui cống ngầm');
  for (const [x, z] of [[-23, 6], [24, -1.2]]) k.block({ shape: 'cyl', x, z, y: 0.02, w: 1.4, h: 0.08, d: 1.4, color: 0x4a4f57, mat: 'metal', solid: false });


  // Chợ vỉa hè (tây bắc): 4 sạp có mái sọc
  const goods = ['rest/crate_tomatoes', 'rest/crate_carrots', 'rest/crate_cheese', 'rest/crate_lettuce', 'rest/crate_onions', 'rest/crate_potatoes', 'rest/crate_buns', 'rest/crate_ham'];
  [[-15.5, -8.6, 0xe4574b], [-9.5, -8.6, 0x3fa7d6], [-15.5, -4, 0xf2b134], [-9.5, -4, 0x59b36a]].forEach(([x, z, c]) => {
    const t = k.put('furn/table_medium_long', x, z);
    k.on(t, k.pick(goods), -0.85, 0); k.on(t, k.pick(goods), 0.85, 0); k.on(t, k.pick(['rest/jar_A_medium', 'rest/food_ingredient_cheese', 'rest/pot_B', 'rest/food_stew']), 0, 0);
    for (const dx of [-1.7, 1.7]) k.block({ x: x + dx, z: z - 0.9, w: 0.16, h: 2.9, d: 0.16, color: 0x7a5236, mat: 'wood' });
    for (let i = 0; i < 6; i++) k.block({ x: x - 1.5 + i * 0.6, z: z - 0.6, y: 2.9, w: 0.6, h: 0.12, d: 1.5, color: i % 2 ? 0xfff1d8 : c, solid: false, occlude: true });
    k.put(k.pick(goods), x - 2.3, z + 0.1, k.range(-15, 15)); if (k.chance(0.7)) k.put(k.pick(goods), x + 2.3, z - 0.3, k.range(-15, 15));
  });
  k.scatter([...goods, 'med/sack', 'med/bucket_empty', 'med/crate_A_small', 'proto/Box_A'], 12, { x0: -19, z0: -13, x1: -5.6, z1: -0.4 }, { snap: true });

  // Công viên có ao (đông bắc)
  k.block({ shape: 'cyl', x: 15.5, z: -3.4, w: 6.4, h: 0.1, d: 4.6, color: 0x4fb7e0, mat: 'water', solid: false });
  k.zone('water', 15.5, -3.4, 5, 3.4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.put(k.pick(['med/rock_single_A', 'med/rock_single_B', 'med/rock_single_D']), 15.5 + Math.cos(a) * 3.3, -3.4 + Math.sin(a) * 2.4, i * 37, { s: 0.6, solid: false, prop: false }); }
  k.put('med/waterlily_A', 14.6, -3, 0, { y: 0.1 }); k.put('med/waterlily_B', 16.5, -4, 40, { y: 0.1 });
  k.put('med/tree_single_A', 8, -11); k.put('med/tree_single_B', 17, -11.2, 60); k.put('med/tree_single_A', 23.5, -7, 130); k.put('med/tree_single_B', 8, -2.5, 200);
  k.put('city/bench', 11, -9, 0); k.put('city/bench', 15.5, -9, 0); k.put('city/bench', 10.5, -4.5, 90); k.put('city/bench', 20.5, -4.5, 270);
  for (const x of [8.5, 10.2, 13.2, 19, 20.7]) k.put('city/bush', x, -12.4, x * 40);
  k.put('city/trash_A', 12.6, -8.8, 20); k.put('city/trash_B', 17.4, -8.7, 70);
  k.scatter(['city/bush', 'hall/pumpkin_orange_small', 'furn/cactus_medium_B', 'rest/food_burger', 'furn/book_single', 'city/trash_B', 'hall/pumpkin_yellow_small', 'med/bucket_water'], 11, { x0: 6, z0: -13, x1: 25, z1: -0.3 });
  // Xe bánh mì
  k.block({ x: 22, z: -12.2, w: 2.6, h: 1.1, d: 1.2, color: 0xe4574b, mat: 'metal' }); k.block({ x: 22, z: -12.2, y: 2.3, w: 3, h: 0.15, d: 1.6, color: 0xffd54a, solid: false });
  for (const dx of [-1.2, 1.2]) k.block({ x: 22 + dx, z: -12.2, y: 1.1, w: 0.1, h: 1.2, d: 0.1, color: 0xdddddd, solid: false });
  k.put('rest/food_burger', 21.4, -12.2, 0, { y: 1.1 }); k.put('rest/ketchup', 22.2, -12.2, 0, { y: 1.1 }); k.put('rest/mustard', 22.8, -12.2, 0, { y: 1.1 });

  // Bãi dọn nhà + hẻm (tây nam)
  k.put('furn/couch', -13, 18.6, 180); k.put('furn/armchair', -10.2, 18.4, 200); k.put('furn/lamp_standing', -15.6, 18.8);
  const t1 = k.put('furn/table_low', -12.6, 15.6); k.on(t1, 'furn/pictureframe_standing_A', -0.6, 0); k.on(t1, 'furn/lamp_table', 0.5, 0);
  k.put('furn/rug_rectangle_A', -12.5, 16.6, 0, { s: 1.6, solid: false, prop: false, y: 0.06 });
  const t2 = k.put('furn/table_medium', -8.4, 14); k.on(t2, 'furn/book_set', 0, 0); k.on(t2, 'gear/mug_full', 0.6, 0.5); k.on(t2, 'furn/cactus_small_A', -0.6, -0.4);
  k.put('furn/chair_C', -8.4, 15.8, 180); k.put('furn/chair_A', -6.6, 14, 270); k.put('furn/shelf_A_big', -19.5, 11.4, 0, { y: 0.4 });
  k.scatter(['furn/pillow_A', 'furn/pillow_B', 'proto/Box_A', 'proto/Box_B', 'proto/Box_C', 'furn/chair_stool', 'furn/cactus_medium_A', 'furn/book_set', 'gear/shield_round', 'dun/trunk_medium_A'], 12, { x0: -18.5, z0: 11, x1: -5.6, z1: 20 }, { gap: 1 });
  k.put('city/dumpster', -23.4, 9.4, 0); k.put('city/dumpster', -18.5, 18.8, 180); k.put('city/trash_A', -22, 10.4, 40); k.put('city/trash_B', -18, 11.5, 10);
  k.put('proto/Barrel_A', -24.2, 2.4, 0); k.put('proto/Barrel_B', -24.2, 3.5, 0); k.put('city/box_A', -24, -0.6, 10); k.put('city/box_B', -22.8, 1.4, 25);

  for (let i = 0; i < 4; i++) { k.put(i % 2 ? 'proto/Box_A' : 'proto/Box_C', -11 + i * 0.95, 11.6, i * 12); k.put('furn/chair_stool_wood', -17.6, 13.2 + i * 1.1); }

  // Kho công trường có cổng sắt mở bằng cần gạt
  k.block({ x: 16.6, z: 17.4, w: 0.3, h: 1.1, d: 5.2, color: 0x6d7a86, mat: 'metal' }); k.block({ x: 21.4, z: 14.8, w: 1.2, h: 1.1, d: 0.3, color: 0x6d7a86, mat: 'metal' });
  const g = k.door('hall/fence_seperate', 18.75, 14.8, 0, { label: 'Cổng kho', motion: 'slide', sound: 'gate' });
  k.use({ kind: 'lever', x: 16.8, z: 11.6, y: 1, label: 'Gạt cần mở kho', targets: [g], sound: 'lever' });
  // Công trường (đông nam): sàn cao 2m + dốc
  k.put('med/tent', 21.2, 17.3, 0); k.put('med/resource_lumber', 18.2, 19.2, 0);
  k.block({ x: 14, z: 13.2, w: 5, h: 2, d: 3.4, color: 0xd8a657, mat: 'wood' });
  k.block({ shape: 'ramp', x: 9.4, z: 13.2, r: 90, w: 3.4, h: 2, d: 4.2, color: 0xb98b4a, mat: 'wood' });
  k.put('med/crate_A_big', 15.6, 12.4, 0, { y: 2 }); k.put('proto/Can_A', 13, 12.2, 0, { y: 2 }); k.put('med/sack', 14.4, 14, 40, { y: 2 });
  for (const [x, z] of [[18.4, 11.4], [19.9, 11.4]]) { const p = k.put('med/pallet', x, z, 0, { prop: false }); k.on(p, k.pick(['med/crate_A_big', 'med/resource_stone', 'med/crate_B_big']), 0, 0, 0, { s: 0.75, prop: false }); }
  k.put('med/resource_lumber', 17.6, 19, 0); k.put('med/resource_stone', 23.6, 13.6, 90); k.put('med/wheelbarrow', 8.2, 17.6, 60);
  for (const x of [7, 8.1, 9.2]) k.put('proto/Barrel_A', x, 10.9, 0, { explosive: x > 8, tint: x > 8 ? 0xff6655 : undefined });
  k.put('proto/Barrel_A', 24.2, 11, 0, { explosive: true, tint: 0xff6655 });
  for (const x of [12, 14.4]) k.block({ x, z: 19.6, w: 1.8, h: 0.9, d: 0.3, color: 0xf2b134 });
  k.scatter(['med/crate_A_small', 'med/crate_B_small', 'med/bucket_empty', 'med/crate_long_A', 'med/barrel', 'city/box_B', 'proto/Can_B', 'med/rock_single_C', 'med/crate_open'], 11, { x0: 6, z0: 14.5, x1: 25, z1: 20 }, { gap: 0.9 });

  // Đồ xếp hàng cố định: thùng sau chợ, thùng phuy hẻm, chậu cây, vật tư
  for (let i = 0; i < 6; i++) k.put(i % 2 ? 'med/crate_A_small' : 'med/crate_B_small', -19 + i * 0.85, -12.9);
  for (let i = 0; i < 5; i++) k.put(i % 2 ? 'proto/Box_B' : 'proto/Box_C', -10 + i * 0.95, -12.9, i * 8);
  for (let i = 0; i < 4; i++) k.put('furn/cactus_small_B', 9 + i * 1.6, -6.9);
  for (let i = 0; i < 4; i++) k.put('proto/Can_A', -5.9, 12.4 + i * 0.6);
  for (let i = 0; i < 3; i++) { k.put('med/crate_B_big', 20.5 + i * 1.2, 19.2); k.put('med/sack', 6.3, 12.4 + i); k.put('city/box_A', -24, 12.5 + i * 1.1 - 6.2); }

  // Xe đậu
  k.put('city/car_hatchback', -7.2, -18, 0); k.put('city/car_sedan', 7.3, -18, 180); k.put('city/car_stationwagon', 23.6, 17, 0);

  // Đèn + tương tác
  for (const [x, z, g] of [[-12.5, -6, 'cho'], [15, -6, 'vien'], [-16, 9, 'pho'], [16, 9, 'pho']] as const) k.light(x, 3.4, z, 0xffc46b, 8, 12, { group: g });
  k.use({ kind: 'light', x: -5.8, z: -8, y: 1.2, label: 'Đèn chợ', group: 'cho', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 6, z: -9, y: 1.2, label: 'Đèn công viên', group: 'vien', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: -6, z: 11.2, y: 1.2, label: 'Đèn đường', group: 'pho', init: 1, sound: 'switch' });
  k.use({ kind: 'toggle', x: 5.9, z: -3, y: 0.8, label: 'Mở trụ cứu hoả', sound: 'tap', autoOff: 10, fx: { kind: 'water', dx: 0, dy: 0.9, dz: 0 } });
  k.use({ kind: 'toggle', x: 22, z: -12.2, y: 1.2, label: 'Nướng bánh', sound: 'stove', autoOff: 12, reach: 3, fx: { kind: 'smoke', dx: 0, dy: 1.4, dz: 0 } });
  k.use({ kind: 'sound', x: -15.6, z: 17.6, y: 0.8, label: 'Bật radio cũ', sound: 'radio', autoOff: 14, fx: { kind: 'music', dx: 0, dy: 1, dz: 0 } });
  k.use({ kind: 'sound', x: -7.2, z: -18, y: 1.2, label: 'Bấm còi xe', sound: 'horn', reach: 3.4 });
  k.use({ kind: 'heal', x: 22, z: -11.6, y: 1.2, label: 'Ăn bánh mì', sound: 'heal', cooldown: 25 });
  k.mover({ m: 'city/car_taxi', path: [[-22, 7.3], [22, 7.3], [22, 2.7], [-22, 2.7]], speed: 7, knock: 14, dmg: 10, sound: 'horn' });
  k.mover({ m: 'city/car_police', path: [[2.3, -17], [2.3, 17], [-2.3, 17], [-2.3, -17]], speed: 6, knock: 14, dmg: 10, sound: 'horn' });
  return k.build();
}
export const entry: MapEntry = { id: 'city', name: 'Góc phố', desc: 'Ngã tư chiều vàng: chợ, công viên, hẻm nhỏ và công trường', icon: 'car', color: '#4AA3DF', build };
