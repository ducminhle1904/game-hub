// Căn hộ đồ chơi: phòng khách, bếp, phòng ngủ, thư phòng có gác lửng, ban công. Map mẫu cho các map khác.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

export const ENV: Env = {
  skyTop: 0xffd9a8, skyBottom: 0xf59a7a, fog: { color: 0xf9b78c, near: 70, far: 170 },
  sun: { color: 0xffecd2, power: 2.7, dir: [0.55, 1, 0.35] }, hemi: { sky: 0xcfe3ff, ground: 0xc98f6a, power: 1.25 },
  exposure: 1, saturation: 0, contrast: 0.05, ambient: 'dust', base: { side: 0xb86b4b, top: 0xd9b48a, mat: 'wood' }, music: 'cozy', step: 'wood', floor: 'polish',
};
export function build(seed: number): MapData {
  const k = new MapKit('apartment', 'Căn hộ', 'Phòng khách ấm cúng, bếp bừa bộn, robot hút bụi hung hãn', seed, { w: 40, d: 40 }, ENV);
  const CREAM = 0xf3e2c7, SAGE = 0xc3d6c0, PEACH = 0xf0c8b4, LILAC = 0xd3cbe6, TRIM = 0x9c7b66;
  // Điểm sinh, cổng: khai báo trước để rải đồ né ra
  k.hunterSpawn([-2, -3.4], [-0.4, -3.4], [1.2, -3.4], [-3.6, -3.4], [2.6, -3.4], [-5.2, -3.4]);
  k.propSpawn([-13, -17], [-6, -17.5], [9, -14], [15.5, -10.5], [8, 4.5], [14, 9.5], [-9, 9.5], [-2, 7], [-17.5, 18], [8, 18], [-12, 6]);
  k.pickup([-17, -18], [18, -9], [9, 10], [-17.5, 2, 1.2], [1, -18], [15, 3], [0, 18]);
  k.portal({ x: -18, y: 0, z: -4.6 }, { x: 18.4, y: 0, z: 6.5 }, 'Chui ống thông gió');

  // Sàn
  const slab = (x0: number, z0: number, x1: number, z1: number, color: number, mat: 'matte' | 'wood' | 'tile' = 'matte', top = 0.02) =>
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: top - 0.04, w: x1 - x0, h: 0.04, d: z1 - z0, color, mat, solid: false });
  k.floor('rest/floor_kitchen_small', { x0: 4, z0: -20, x1: 20, z1: -6 });
  slab(4, -6, 20, 12, 0xb9b0d4); slab(-20, -6, 4, 12, 0xa87b55, 'wood'); slab(-20, 12, 20, 20, 0xc9a27a, 'wood');
  for (let x = -19; x < 20; x += 2) slab(x - 0.06, 12, x + 0.06, 20, 0xa8805c, 'matte', 0.03);

  // Tường sơn màu dịu (khối trơn), chân tường ốp gỗ. w = tường cao, cắt lớp quanh người chơi.
  const wall = (x0: number, z0: number, x1: number, z1: number, color: number, h = 4) => {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0 || 0.4, d = z1 - z0 || 0.4;
    k.block({ x, z, w, d, h, color, occlude: h > 2.3 });
    k.block({ x, z, w: w + 0.06, d: d + 0.06, h: 0.35, color: TRIM, solid: false, occlude: h > 2.3 });
  };
  const window4 = (x: number, z: number, side: 'n' | 'w') => {
    const ox = side === 'w' ? 0.24 : 0, oz = side === 'n' ? 0.24 : 0, w = side === 'n' ? 2.4 : 0.08, d = side === 'n' ? 0.08 : 2.4;
    k.block({ x: x + ox, z: z + oz, y: 1.4, w: w + 0.3 * +(side === 'n'), d: d + 0.3 * +(side === 'w'), h: 1.7, color: 0xfff6e8, solid: false, occlude: true });
    k.block({ x: x + ox * 1.15, z: z + oz * 1.15, y: 1.55, w, d, h: 1.4, color: 0x9fd4f0, mat: 'glow', solid: false, occlude: true });
    k.block({ x: x + ox * 1.3, z: z + oz * 1.3, y: 1.55, w: side === 'n' ? 0.12 : 0.08, d: side === 'n' ? 0.08 : 0.12, h: 1.4, color: 0xfff6e8, solid: false, occlude: true });
  };
  wall(-20, -20.2, 4, -20.2, CREAM); wall(4, -20.2, 20, -20.2, SAGE);
  wall(-20.2, -20, -20.2, -6, CREAM); wall(-20.2, -6, -20.2, 12, PEACH);
  for (const x of [-12, -4]) window4(x, -20.2, 'n'); window4(12, -20.2, 'n'); window4(-20.2, -16, 'w'); window4(-20.2, 8, 'w');
  for (const [x, z, w, d] of [[20.2, 0, 0.4, 40], [0, 20.2, 40, 0.4], [-20.2, 16, 0.4, 8]] as const) k.block({ x, z, w, d, h: 1.1, color: CREAM });
  // Vách trong
  wall(4, -20, 4, -16, SAGE); wall(4, -13, 4, -11, SAGE); wall(4, -8, 4, -6, SAGE);
  wall(-20, -6, -13, -6, PEACH, 2.4); wall(-10, -6, 4, -6, PEACH, 1.1); wall(4, -6, 9, -6, LILAC); wall(12, -6, 20, -6, LILAC, 2.4);
  wall(4, -6, 4, 0, LILAC); wall(4, 3, 4, 12, LILAC);
  wall(-20, 12, -9, 12, PEACH, 1.1); wall(-6, 12, 9, 12, CREAM, 1.1); wall(12, 12, 20, 12, LILAC, 1.1);
  k.door('rest/door_A', 4, -14.5, 90); k.door('rest/door_B', 10.5, -6, 0); k.door('proto/Door_A', 4, 1.5, 90); k.door('proto/Door_B', -11.5, -6, 0);

  // Phòng khách
  k.put('furn/rug_rectangle_stripes_A', -9, -12, 0, { s: 2.6, solid: false, prop: false });
  k.put('furn/couch_pillows', -9, -15.2, 0); k.put('furn/couch', -13.8, -11.6, 90); k.put('furn/armchair_pillows', -5.3, -11.6, 270);
  const tb = k.put('furn/table_low', -9, -11.8);
  k.on(tb, 'furn/book_set', -0.6, 0.2, 20); k.on(tb, 'gear/mug_full', 0.6, -0.2); k.on(tb, 'furn/cactus_small_A', 0.1, 0.35); k.on(tb, 'rest/plate_small', -0.1, -0.35);
  const tv = k.put('furn/cabinet_medium', -6, -7, 180); k.on(tv, 'furn/pictureframe_standing_B', 0.55, 0); k.on(tv, 'furn/lamp_table', -0.5, 0);
  k.put('furn/cabinet_medium_decorated', -8.4, -7, 180);
  for (const x of [-16, -8, -1]) k.put(k.pick(['furn/cabinet_medium_decorated', 'furn/cabinet_medium_decorated', 'dun/shelves']), x, -19.4);
  for (const x of [-18, -10.4]) { const c = k.put('furn/cabinet_small', x, -19.4); k.on(c, k.pick(['furn/lamp_table', 'furn/cactus_small_B', 'furn/pictureframe_standing_A'])); }
  k.put('furn/shelf_B_large_decorated', -16, -19.75, 0, { y: 2.4 }); k.put('furn/shelf_B_large_decorated', -8, -19.75, 0, { y: 2.4 });
  k.put('furn/pictureframe_large_B', -1, -19.9, 0, { y: 2.1 }); k.put('furn/pictureframe_large_A', -19.9, -10, 90, { y: 1.7 }); k.put('furn/pictureframe_medium', -19.9, -12, 90, { y: 1.9 });
  k.put('furn/lamp_standing', -19, -19); k.put('furn/lamp_standing', 3, -19); k.put('furn/cactus_medium_A', -19, -7.2); k.put('furn/cactus_medium_B', -14.2, -7);
  k.put('furn/cabinet_small_decorated', -19.3, -14.5, 90); k.put('furn/cabinet_small_decorated', -19.3, -8.8, 90);
  // Bàn ăn
  const dt = k.put('furn/table_medium_long', -0.2, -13, 90);
  k.on(dt, 'rest/food_dinner', -0.8, 0.3); k.on(dt, 'rest/plate', 0.7, -0.4); k.on(dt, 'rest/food_burger', 0.7, 0.45); k.on(dt, 'gear/mug_empty', -0.6, -0.5); k.on(dt, 'rest/ketchup', 0, 0.1);
  for (const z of [-13.8, -12.2]) { k.put('furn/chair_A', -2.1, z, 90); k.put('furn/chair_B', 1.7, z, 270); }

  // Bếp
  ['rest/kitchencounter_straight_A_decorated', 'rest/kitchencounter_sink_backsplash', 'rest/stove_multi', 'rest/kitchencounter_straight_B_backsplash', 'rest/kitchencounter_straight_decorated'].forEach((m, i) => k.put(m, 6.2 + i * 2, -18.9));
  k.put('rest/extractorhood', 10.2, -19.2, 0, { y: 2.2 }); k.put('rest/fridge_A_decorated', 18.4, -18.7); k.put('rest/oven', 18.7, -15.8, 270);
  const c1 = k.put('rest/kitchencounter_straight_A', 18.9, -12.6, 270); k.on(c1, 'rest/jar_A_large', -0.5, 0); k.on(c1, 'rest/jar_B_medium', 0.1, 0); k.on(c1, 'rest/jar_C_small', 0.6, 0);
  const isl = k.put('rest/kitchentable_A_large', 11.5, -12.4);
  k.on(isl, 'rest/cuttingboard', -0.7, 0); k.on(isl, 'rest/pot_A_stew', 0.8, 0.2); k.on(isl, 'rest/food_ingredient_tomato', -0.2, 0.5); k.on(isl, 'rest/food_ingredient_onion', -0.9, -0.5); k.on(isl, 'rest/ketchup', 0.1, -0.6);
  for (const x of [10.1, 11.5, 12.9]) k.put('rest/chair_stool', x, -10.4);
  const pt = k.put('rest/kitchentable_B', 6, -9, 90); k.on(pt, 'rest/dishrack_plates'); k.on(pt, 'rest/bowl', 0.6, 0.4);
  k.put('rest/crate_tomatoes', 16, -7.4); k.put('rest/crate_potatoes', 18.4, -7.4);
  k.scatter(['rest/crate_carrots', 'rest/crate_cheese', 'rest/pot_large', 'rest/jar_A_large', 'rest/jar_C_medium', 'med/sack', 'med/bucket_water', 'proto/Can_A'], 9, { x0: 13.8, z0: -17, x1: 17.6, z1: -8.6 }, { snap: true });

  // Phòng ngủ
  k.put('furn/rug_oval_B', 14, 3, 0, { s: 2.2, solid: false, prop: false });
  k.put('furn/bed_double_A', 18.2, 0, 270); k.put('furn/bed_single_B', 18.2, 9.8, 270);
  for (const z of [-2.4, 2.4]) { const n = k.put('furn/cabinet_small', 19.3, z, 270); k.on(n, z < 0 ? 'furn/lamp_table' : 'furn/pictureframe_standing_A'); }
  for (const x of [13.4, 15.6, 17.8]) k.put(k.pick(['furn/cabinet_medium_decorated', 'dun/shelves']), x, -5.2);
  const vn = k.put('furn/table_medium', 6, 9); k.on(vn, 'furn/lamp_table', -0.5, -0.4); k.on(vn, 'furn/book_single', 0.4, 0.2); k.on(vn, 'gear/mug_empty', 0.4, -0.5); k.put('furn/chair_B_wood', 6, 7.4);
  k.put('furn/cabinet_medium', 6, -5.2); k.put('furn/armchair', 7, -2.4, 45); k.put('furn/lamp_standing', 19.2, 4.6); k.put('furn/cactus_medium_B', 5, 11);
  k.put('furn/pictureframe_large_A', 4.3, 7, 90, { y: 1.7 });
  k.put('furn/couch_pillows', 11, 10.9, 180); const bt = k.put('furn/table_low', 11, 8.4); k.on(bt, 'furn/book_set', -0.6, 0); k.on(bt, 'gear/mug_full', 0.5, 0.2); k.on(bt, 'rest/plate_small', 0.1, -0.3);
  k.put('furn/bed_single_A', 8.6, -3.9, 0); k.put('dun/trunk_large_B', 12.6, 0.6, 90); k.put('furn/cabinet_small_decorated', 4.8, -3, 90);
  k.scatter(['furn/pillow_A', 'furn/pillow_B', 'proto/Box_A', 'proto/Box_C', 'furn/book_single', 'proto/Barrel_B', 'proto/Can_B', 'furn/chair_stool', 'dun/trunk_small_A'], 14, { x0: 8, z0: -3.5, x1: 15.5, z1: 11 });

  // Thư phòng + gác lửng 1,2m
  k.block({ x: -17, z: 2, w: 6, h: 1.2, d: 10, color: 0x9a6b4a, mat: 'wood' }); slab(-19.6, -2.6, -14.4, 6.6, 0x7a9c8a, 'matte', 1.23);
  k.block({ shape: 'ramp', x: -12, z: 2, r: 270, w: 3, h: 1.2, d: 4, color: 0xb08260, mat: 'wood' });
  for (const z of [-1.6, 0.8, 5]) k.put(k.pick(['furn/cabinet_medium_decorated', 'dun/shelves']), -19.4, z, 90, { y: 1.2 });
  k.put('furn/armchair_pillows', -17, 5.6, 135, { y: 1.2 }); k.put('furn/lamp_standing', -19.3, 6.4, 0, { y: 1.2 });
  const lt = k.put('furn/table_small', -16.6, -1.8, 0, { y: 1.2 }); k.on(lt, 'gear/spellbook_open', 0, 0); k.put('furn/chair_stool_wood', -15.4, -2, 0, { y: 1.2 });
  k.put('furn/rug_rectangle_B', -5, 4, 0, { s: 2.2, solid: false, prop: false });
  const ds = k.put('furn/table_medium_long', -5, 3); k.on(ds, 'furn/lamp_table', -1, 0.2); k.on(ds, 'furn/book_set', 0.3, 0); k.on(ds, 'gear/spellbook_closed', 0.9, 0.5); k.on(ds, 'gear/mug_full', -0.2, -0.5);
  k.put('furn/chair_C', -5, 5, 180);
  for (const x of [-8, -5.6, -3.2]) k.put(k.pick(['furn/cabinet_medium_decorated', 'dun/shelves']), x, -5.2);
  k.put('furn/couch_pillows', -2, 10.6, 180); k.put('furn/lamp_standing', 3, 11); k.put('proto/target_stand_A', -13, 10.8, 180); k.put('furn/cactus_medium_A', -19, 11);
  k.scatter(['proto/Box_A', 'proto/Box_B', 'proto/Box_C', 'furn/cactus_small_B', 'dun/trunk_small_B', 'dun/trunk_medium_B', 'furn/book_set', 'proto/Barrel_A', 'furn/chair_stool_wood', 'furn/pillow_B'], 14, { x0: -19, z0: 7.5, x1: -10, z1: 11.5 });
  k.scatter(['furn/chair_stool', 'furn/pillow_A', 'furn/cactus_small_A', 'proto/Can_B', 'proto/Box_B', 'furn/book_single'], 8, { x0: -9, z0: 5.5, x1: 3, z1: 9 });

  // Ban công
  for (let x = -19; x <= 19; x += 4.2) k.put(k.pick(['furn/cactus_medium_A', 'furn/cactus_medium_B', 'city/bush', 'city/bush']), x, 19.2, k.range(0, 360));
  for (const x of [-14, 3]) {
    const t = k.put('rest/table_round_A_small', x, 16); k.on(t, k.pick(['rest/food_stew', 'rest/food_vegetableburger']), 0, 0);
    k.put('furn/chair_A_wood', x - 1.4, 16, 90); k.put('furn/chair_B_wood', x + 1.4, 16, 270);
  }
  k.put('city/bench', 15, 13, 0); k.put('med/barrel', 19, 13, 0, { explosive: true, tint: 0xff6655 }); k.put('med/barrel', 19, 14.3, 0, { explosive: true, tint: 0xff6655 });
  k.put('med/crate_long_A', -18.6, 13); k.put('med/crate_open', -16, 13);
  k.scatter(['med/crate_A_small', 'med/bucket_empty', 'hall/pumpkin_orange_small', 'proto/Box_A', 'furn/chair_stool', 'med/sack'], 8, { x0: 6, z0: 13, x1: 18, z1: 18 });
  k.scatter(['furn/chair_stool', 'furn/pillow_A', 'furn/cactus_medium_B', 'proto/Can_A', 'proto/Box_B', 'furn/chair_C'], 7, { x0: -19, z0: -17, x1: -15, z1: -8 });

  // Đèn + tương tác
  k.light(-9, 3.2, -12, 0xffc88a, 8, 13, { group: 'khach' }); k.light(12, 3.2, -13, 0xfff0d0, 8, 13, { group: 'bep' }); k.light(12, 3, 3, 0xffb0c0, 7, 13, { group: 'ngu' }); k.light(-6, 3, 4, 0xffd090, 7, 13, { group: 'hoc' }); k.light(-17, 3.6, 2, 0xffc070, 5, 8, { group: 'hoc' });
  k.use({ kind: 'light', x: 3.4, z: -10, y: 1.2, label: 'Đèn phòng khách', group: 'khach', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 4.6, z: -7.4, y: 1.2, label: 'Đèn bếp', group: 'bep', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 4.6, z: 4.2, y: 1.2, label: 'Đèn phòng ngủ', group: 'ngu', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: -9.2, z: 0, y: 1.2, label: 'Đèn thư phòng', group: 'hoc', init: 1, sound: 'switch' });
  k.use({ kind: 'toggle', x: 10.2, z: -18.9, y: 1.2, label: 'Bật bếp', sound: 'stove', autoOff: 12, fx: { kind: 'fire', dx: 0, dy: 0.1, dz: 0.2 } });
  k.use({ kind: 'toggle', x: 8.2, z: -18.9, y: 1, label: 'Mở vòi nước', sound: 'tap', autoOff: 10, fx: { kind: 'water', dx: 0, dy: 0.3, dz: 0.2 } });
  k.use({ kind: 'sound', x: -6, z: -7, y: 1, label: 'Bật radio', sound: 'radio', autoOff: 14, fx: { kind: 'music', dx: 0, dy: 0.8, dz: 0 } });
  k.use({ kind: 'heal', x: 18.4, z: -18.4, y: 1, label: 'Ăn vụng tủ lạnh', sound: 'heal', cooldown: 25, reach: 3.2 });
  k.mover({ m: 'proto/Barrel_C', s: 1.1, path: [[-11.5, -9], [-3.4, -9], [-3.4, -17], [-11.5, -17]], speed: 4.2, knock: 10, dmg: 5, sound: 'engine' });
  k.pad(12, 15.5, 13);
  return k.build();
}
export const entry: MapEntry = { id: 'apartment', name: 'Căn hộ', desc: 'Phòng khách ấm cúng, bếp bừa bộn, robot hút bụi hung hãn', icon: 'home', color: '#F08A5D', build };
