// Nhà hàng: phòng ăn, bếp mở, kho lạnh, kho hàng, sân hiên, gác VIP. Chiều tối ấm áp.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

export const ENV: Env = {
  skyTop: 0x4a4478, skyBottom: 0xf2996b, fog: { color: 0xb9736a, near: 80, far: 190 },
  sun: { color: 0xffc99a, power: 2.1, dir: [0.6, 0.9, 0.45] }, hemi: { sky: 0xb8c4ff, ground: 0xb87a58, power: 1.2 },
  exposure: 1, saturation: -0.04, contrast: 0.07, ambient: 'dust', base: { side: 0x8a4a3a, top: 0xc99a72, mat: 'wood' }, music: 'kitchen', step: 'wood', floor: 'polish',
};
export function build(seed: number): MapData {
  const k = new MapKit('restaurant', 'Nhà hàng', 'Bếp nghi ngút, kho lạnh xanh lơ và sân hiên đón gió chiều', seed, { w: 48, d: 40 }, ENV);
  const W = 0xffe2c4, C = 0xbfe4ff;
  const slab = (x0: number, z0: number, x1: number, z1: number, color: number, mat: 'tile' | 'stone' | 'wood' | 'matte' = 'matte', top = 0.02) =>
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: top - 0.04, w: x1 - x0, h: 0.04, d: z1 - z0, color, mat, solid: false });
  const low = (x0: number, z0: number, x1: number, z1: number, color = 0xa8583f) => {
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) || 0.4, h: 1.1, d: Math.abs(z1 - z0) || 0.4, color, mat: 'wood' });
  };
  // Điểm sinh, vật phẩm và cổng khai báo trước để rải đồ né ra
  k.hunterSpawn([-1.6, 18.6], [0, 18.6], [1.6, 18.6], [-2.8, 19.2], [0, 19.4], [2.8, 19.2]);
  k.propSpawn([-22, -8], [-15, -7], [-9, -13], [-4, -15], [-13, 1.5], [3, -2], [11, 2], [4, -9.5], [10, -16], [17.5, -11.5], [19, -2], [-14, -18]);
  k.pickup([-20, -12, 1.2], [9, -10], [19, -16], [18, 1], [-22, 12], [19, 17], [3, 3]);
  k.portal({ x: 15, y: 0, z: -6.8 }, { x: -22.6, y: 0, z: 18 }, 'Chui đường ống giao hàng');
  // Sàn
  k.floor('rest/floor_kitchen', { x0: 0, z0: -20, x1: 12, z1: -8 }); slab(12, -20, 14, -6, 0xe9e2d6, 'tile'); slab(0, -8, 12, -6, 0xe9e2d6, 'tile');
  slab(14, -20, 24, -8, 0xa9d8f0, 'tile'); slab(14, -8, 24, 6, 0x9a8a78, 'stone'); slab(-24, 6, 24, 20, 0xb9a58c, 'stone');
  for (let x = -23; x < 24; x += 4) for (let z = 8; z < 20; z += 4) slab(x - 1, z - 1, x + 1, z + 1, 0xa89277, 'stone', 0.03);
  slab(-20, -2, -6, 4, 0x9e3b44);
  // Tường
  k.wall(['rest/wall', 'rest/wall_window_closed'], -24, -20.2, 0, -20.2, { tint: W });
  k.wall(['rest/wall', 'rest/wall_window_closed', 'rest/wall'], 0, -20.2, 12, -20.2); k.wall('rest/wall_half', 12, -20.2, 14, -20.2);
  k.wall(['rest/wall', 'rest/wall', 'rest/wall_half'], 14, -20.2, 24, -20.2, { tint: C });
  k.wall(['rest/wall', 'rest/wall_window_open', 'rest/wall', 'rest/wall_window_closed', 'rest/wall', 'rest/wall_window_open', 'rest/wall_half'], -24.2, 6, -24.2, -20, { tint: W });
  low(24.2, -20, 24.2, 6); low(24.2, 6, 24.2, 20, 0x6e4a36); low(-24.2, 6, -24.2, 20, 0x6e4a36); low(-24, 20.2, -4, 20.2, 0x6e4a36); low(4, 20.2, 24, 20.2, 0x6e4a36);
  // Vách: bếp ↔ phòng ăn
  k.wall('rest/wall', 0, -20, 0, -16, { tint: W }); k.wall('rest/wall_doorway', 0, -16, 0, -12, { tint: W }); k.wall('rest/wall', 0, -12, 0, -8, { tint: W }); k.wall('rest/wall_half', 0, -8, 0, -6, { tint: W });
  k.wall('rest/wall_orderwindow', 0, -6, 4, -6); k.wall('rest/wall_doorway', 4, -6, 8, -6); k.wall('rest/wall_orderwindow', 8, -6, 12, -6); k.wall('rest/wall_half', 12, -6, 14, -6);
  // Kho lạnh
  k.wall('rest/wall', 14, -20, 14, -16, { tint: C }); k.wall('rest/wall_doorway', 14, -16, 14, -12, { tint: C }); k.wall('rest/wall', 14, -12, 14, -8, { tint: C });
  k.wall('rest/wall_doorway', 14, -8, 18, -8, { tint: C }); k.wall('rest/wall', 18, -8, 22, -8, { tint: C }); k.wall('rest/wall_half', 22, -8, 24, -8, { tint: C });
  // Vách thấp kho hàng và sân hiên
  low(14, -6, 14, -3); low(14, 1, 14, 6);
  low(-24, 6, -16, 6); low(-12.8, 6, -3, 6); low(3, 6, 14, 6); low(14, 6, 18, 6); low(21, 6, 24, 6);
  for (const x of [-16, -12.8, -3, 3]) k.put('rest/pillar_B', x, 6);
  const d1 = k.door('rest/door_A', 0, -14, 90), d2 = k.door('rest/door_B', 6, -6, 0), d3 = k.door('rest/door_A', 14, -14, 90), d4 = k.door('rest/door_B', 16, -8, 0);
  void d1; void d2; void d3; void d4;

  // Phòng ăn: bàn tròn
  const meals = ['rest/food_burger', 'rest/food_dinner', 'rest/food_stew', 'rest/food_vegetableburger'];
  const round = (x: number, z: number, n: number, dec: boolean) => {
    const t = k.put(dec ? 'rest/table_round_A_decorated' : 'rest/table_round_A', x, z, k.pick([0, 90, 180, 270]));
    if (!dec) { k.on(t, k.pick(meals), -0.6, 0.2); k.on(t, 'rest/plate', 0.6, -0.3); k.on(t, k.pick(['rest/ketchup', 'rest/mustard', 'gear/mug_full']), 0.1, 0.6); }
    for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n + Math.PI / 4; if (k.chance(0.92)) k.put(k.pick(['rest/chair_A', 'rest/chair_A', 'rest/chair_B']), x + Math.sin(a) * 2.1, z + Math.cos(a) * 2.1, (a * 180) / Math.PI + 180 + k.range(-12, 12)); }
  };
  round(-16.5, 1, 4, true); round(-9.5, 1, 4, false); round(-12.5, -5.5, 4, false); round(-5, -10, 4, true); round(7, 0.5, 4, false);
  // Ghế bao dọc tường tây và vách bắc
  for (const z of [-4, 2.6]) {
    k.put('furn/couch', -23, z, 90); const t = k.put('rest/kitchentable_A', -20.6, z);
    k.on(t, k.pick(meals), 0, 0.4); k.on(t, 'rest/menu', 0.4, -0.5); k.on(t, 'gear/mug_full', -0.5, -0.2);
    k.put('rest/chair_B', -18.9, z, 270);
  }
  for (const x of [-11.5, -6]) {
    k.put('furn/couch_pillows', x, -19, 0); const t = k.put('furn/table_low', x, -16.6);
    k.on(t, 'rest/plate_small', -0.6, 0); k.on(t, 'rest/food_dinner', 0.5, 0); k.put('rest/chair_stool', x, -15);
  }
  // Quầy bar trước cửa gọi món + tiếp tân
  for (const x of [1.2, 2.8, 9.2, 10.8, 12.4]) k.put('rest/chair_stool', x, -4.4);
  const bar = k.put('furn/cabinet_medium', -2, -3, 90); k.on(bar, 'furn/lamp_table', -0.4, 0); k.on(bar, 'rest/menu', 0.5, 0);
  k.put('furn/lamp_standing', -23, -7.5); k.put('furn/lamp_standing', -2, -19); k.put('furn/cactus_medium_A', -15, -19); k.put('furn/cactus_medium_B', -1.2, 4.8); k.put('furn/cactus_medium_A', 1.4, 4.8);
  k.put('furn/pictureframe_large_A', -23.8, -1, 90, { y: 1.8 }); k.put('furn/pictureframe_large_B', -8.8, -19.8, 0, { y: 2.1 }); k.put('furn/pictureframe_medium', -23.8, 0.8, 90, { y: 1.9 });
  const sb = k.put('furn/cabinet_medium_decorated', 13, 1.8, 270); void sb; k.put('furn/cabinet_small_decorated', 13.1, 4.2, 270);

  // Gác VIP (cao 1,2m) + dốc
  k.block({ x: -20.5, z: -15, w: 7, h: 1.2, d: 10, color: 0x7c3f33, mat: 'wood' });
  slab(-23.6, -19.6, -17.4, -10.4, 0x2f6b6a, 'matte', 1.23);
  k.block({ shape: 'ramp', x: -15, z: -12.5, r: 270, w: 3, h: 1.2, d: 4, color: 0x9a5a40, mat: 'wood' });
  const vip = k.put('rest/table_round_B', -20.5, -16, 0, { y: 1.2 });
  k.on(vip, 'rest/food_dinner', -0.6, 0); k.on(vip, 'rest/food_burger', 0.6, 0.2); k.on(vip, 'hall/candle_triple', 0, -0.6);
  for (const [x, z, r] of [[-22.6, -16, 90], [-18.4, -16, 270], [-20.5, -18.3, 0], [-20.5, -13.7, 180]] as const) k.put('rest/chair_B', x, z, r, { y: 1.2 });
  k.put('furn/cactus_medium_A', -23.2, -19.2, 0, { y: 1.2 }); k.put('furn/lamp_standing', -18, -19.2, 0, { y: 1.2 });

  // Bếp
  ['rest/kitchencounter_straight_A_decorated', 'rest/kitchencounter_sink_backsplash', 'rest/stove_multi_decorated', 'rest/stove_multi', 'rest/kitchencounter_straight_B_backsplash', 'rest/oven'].forEach((m, i) => k.put(m, 1.4 + i * 2.1, -18.8));
  k.put('rest/extractorhood', 7.7, -19.1, 0, { y: 2.3 });
  const isl = k.put('rest/kitchentable_A_large', 6, -12.6);
  k.on(isl, 'rest/cuttingboard', -0.6, 0); k.on(isl, 'rest/food_ingredient_tomato', -1.2, 0.5); k.on(isl, 'rest/pot_A_stew', 0.9, 0.2); k.on(isl, 'rest/food_ingredient_onion', 0.2, -0.6); k.on(isl, 'rest/jar_A_small', 0.2, 0.6);
  const p1 = k.put('rest/kitchentable_A', 11.6, -12.6); k.on(p1, 'rest/dishrack_plates'); k.put('rest/kitchentable_sink', 12.8, -18.8);
  const p2 = k.put('rest/kitchentable_B', 1.3, -9, 90); k.on(p2, 'rest/food_ingredient_ham', 0, 0); k.on(p2, 'rest/bowl', 0.5, 0.5);
  k.put('rest/crate_potatoes', 12.8, -7.4); k.put('rest/crate_onions', 10.7, -7.4); k.put('rest/pot_large', 1.4, -7, 0);
  k.scatter(['rest/jar_A_large', 'rest/jar_B_medium', 'rest/jar_C_large', 'proto/Can_A', 'med/sack', 'med/bucket_water', 'rest/pot_B'], 9, { x0: 0.6, z0: -17.6, x1: 4.5, z1: -10 });

  // Kho lạnh: thùng đồ xanh xao
  ['rest/crate_ham', 'rest/crate_steak', 'rest/crate_cheese', 'rest/crate_lettuce'].forEach((m, i) => k.put(m, 15.6 + i * 2.2, -18.8, k.pick([0, 90])));
  k.put('rest/fridge_B', 22.8, -15.4, 270); k.put('rest/fridge_A', 22.8, -13.2, 270); k.put('rest/crate_carrots', 22.8, -10);
  const ct = k.put('rest/kitchentable_A', 19, -13); k.on(ct, 'rest/food_ingredient_steak', 0, 0.3); k.on(ct, 'rest/food_ingredient_cheese', 0, -0.4);
  k.scatter(['rest/crate', 'med/crate_A_small', 'rest/jar_D_large', 'med/barrel'], 6, { x0: 15, z0: -17.2, x1: 21, z1: -9 });

  // Kho hàng
  for (const z of [-5, -2.8]) k.put(k.pick(['rest/crate_buns', 'rest/crate_tomatoes', 'rest/crate_carrots', 'rest/crate']), 22.9, z);
  const st = k.put('rest/crate', 22.9, 0); k.on(st, 'med/crate_A_small'); k.on(st, 'rest/crate_lid', 0, 0.01, 8, { solid: false, y: 2, prop: false });
  k.put('med/crate_long_A', 17, 4.9); k.put('med/crate_long_B', 19.2, 4.9); const cl = k.put('med/crate_long_C', 21.4, 4.9); k.on(cl, 'med/crate_B_small', 0.4, 0);
  k.put('dun/barrel_small_stack', 19.4, -6.8); k.put('proto/Pallet_Small_Decorated_A', 22.6, 2.6, 0, { prop: false });
  for (const [x, z] of [[20, -6.6], [21.2, -6.6], [15.2, 4.6]] as const) k.put('med/barrel', x, z, 0, { explosive: true, tint: 0xff7766 });
  k.scatter(['med/crate_A_big', 'med/crate_B_big', 'dun/box_small', 'proto/Box_A', 'proto/Box_B', 'proto/Box_C', 'med/sack', 'city/box_B', 'dun/trunk_medium_A', 'med/bucket_empty'], 16, { x0: 15.5, z0: -5, x1: 21.5, z1: 3 }, { snap: true, gap: 0.45 });

  // Sân hiên
  const patio = (x: number, z: number) => {
    const t = k.put('rest/table_round_A_small_decorated', x, z, k.range(0, 360));
    void t; for (const [dx, r] of [[-1.4, 90], [1.4, 270]] as const) k.put(k.pick(['rest/chair_A', 'furn/chair_A_wood', 'furn/chair_B_wood']), x + dx, z, r);
  };
  patio(-18, 10.5); patio(-11, 10.5); patio(-18, 16); patio(-11, 16); patio(9, 11); patio(16, 15);
  for (let x = -22.8; x <= 23; x += 3.8) if (Math.abs(x) > 4) k.put('city/bush', x, 19.2, k.range(0, 360));
  for (const [x, z] of [[-23, 8], [-23, 13], [23, 8], [23, 13], [-5.5, 12], [5.5, 12]] as const) k.put('city/bush', x, z, k.range(0, 360));
  for (const [x, z] of [[-14.5, 13.2], [-3.6, 18.6], [3.6, 18.6], [12.5, 13]] as const) { k.put('city/streetlight', x, z, x < 0 ? 0 : 180); k.light(x, 3.6, z, 0xffcf7a, 8, 10, { group: 'hien' }); }
  k.put('city/bench', -3.8, 8, 0); k.put('city/bench', 3.8, 8, 0); k.put('city/trash_A', 6, 7); k.put('city/firehydrant', 22.8, 18);
  const bbq = k.put('furn/table_medium', 21, 10.5); k.on(bbq, 'rest/stove_single_countertop'); k.put('med/barrel', 22.8, 10.5, 0, { explosive: true, tint: 0xff7766 });
  k.put('med/wheelbarrow', -6.5, 18, 100); k.put('med/sack', -7.9, 18.6, 40);
  k.scatter(['city/box_A', 'med/crate_A_small', 'med/barrel', 'hall/pumpkin_orange', 'furn/cactus_medium_B', 'furn/chair_stool_wood', 'med/bucket_water', 'proto/Can_B'], 11, { x0: -22, z0: 7, x1: -2.6, z1: 18.5 });
  k.scatter(['city/box_A', 'med/crate_A_small', 'med/barrel', 'hall/pumpkin_yellow', 'furn/cactus_medium_B', 'med/bucket_water'], 9, { x0: 2.6, z0: 7, x1: 22, z1: 18.5 });
  k.scatter(['rest/chair_stool', 'furn/cactus_small_A', 'proto/Box_A', 'med/bucket_empty', 'rest/chair_A', 'furn/pillow_A'], 11, { x0: -22, z0: -9, x1: 12, z1: 4.5 }, { gap: 0.5 });

  // Đèn
  for (const [x, z] of [[-16, -1], [-6, -4], [-10, -14], [7, 1]] as const) k.light(x, 3.2, z, 0xffd2a8, 5.5, 13, { group: 'an' });
  k.light(7, 3.4, -13, 0xfff0d0, 9, 13, { group: 'bep' }); k.light(19, 3, -14, 0x66bbff, 11, 12); k.light(19, 3, 0, 0xffd9a0, 6, 10); k.light(-20, 4, -15, 0xff9a70, 6, 8, { group: 'an' });
  // Tương tác
  k.use({ kind: 'light', x: -1, z: -11, y: 1.2, label: 'Đèn phòng ăn', group: 'an', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 3.4, z: -7, y: 1.2, label: 'Đèn bếp', group: 'bep', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: -2, z: 7, y: 1.2, label: 'Đèn sân hiên', group: 'hien', init: 1, sound: 'switch' });
  k.use({ kind: 'toggle', x: 7.7, z: -18.4, y: 1.2, label: 'Bật bếp lớn', sound: 'stove', autoOff: 12, fx: { kind: 'fire', dx: 0, dy: 0.1, dz: 0 } });
  k.use({ kind: 'toggle', x: 3.5, z: -18.4, y: 1, label: 'Mở vòi nước', sound: 'tap', autoOff: 10, fx: { kind: 'water', dx: 0, dy: 0.3, dz: 0 } });
  k.use({ kind: 'toggle', x: 21, z: 10.5, y: 1.2, label: 'Nướng thịt', sound: 'stove', autoOff: 14, fx: { kind: 'smoke', dx: 0, dy: 0.4, dz: 0 } });
  k.use({ kind: 'sound', x: -2, z: -3, y: 1, label: 'Gõ chuông gọi món', sound: 'bell', cooldown: 2 });
  k.use({ kind: 'sound', x: 13, z: 1.8, y: 1, label: 'Bật nhạc', sound: 'radio', autoOff: 15, fx: { kind: 'music', dx: 0, dy: 1.6, dz: 0 } });
  k.use({ kind: 'sound', x: 11.6, z: -12.6, y: 1, label: 'Làm vỡ chồng đĩa', sound: 'anvil', cooldown: 8 });
  k.use({ kind: 'heal', x: 22.4, z: -13.2, y: 1, label: 'Ăn vụng tủ lạnh', sound: 'heal', cooldown: 25, reach: 3.2 });
  k.mover({ m: 'med/wheelbarrow', s: 1, path: [[-1.4, 9.8], [-1.4, 16.5], [1.4, 16.5], [1.4, 9.8]], speed: 3.5, knock: 9, dmg: 5, sound: 'engine' });
  k.pad(-6.5, 14, 13); k.zone('ice', 19, -11, 5, 3);

  return k.build();
}
export const entry: MapEntry = { id: 'restaurant', name: 'Nhà hàng', desc: 'Bếp nghi ngút, kho lạnh xanh lơ và sân hiên đón gió chiều', icon: 'pot', color: '#E4574B', build };
