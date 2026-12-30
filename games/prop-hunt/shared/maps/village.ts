// Làng cổ: chợ có giếng, quán rượu, lò rèn, nhà thờ, đồi cối xay, ruộng lúa, suối có cầu, thành đá, sân trại.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

const ENV: Env = {
  skyTop: 0x7ec8f2, skyBottom: 0xd9f2ff, fog: { color: 0xcfe9f5, near: 85, far: 190 },
  sun: { color: 0xfff0d0, power: 2.9, dir: [0.5, 1, 0.4] }, hemi: { sky: 0xcde6ff, ground: 0x7a9a55, power: 1.2 },
  exposure: 1, saturation: 0.06, contrast: 0.05, ambient: 'petals', base: { side: 0x8d6b48, top: 0x86b85a, mat: 'grass' }, music: 'adventure', step: 'grass', clouds: 0.34, flowers: [0xffffff, 0xffe27a, 0xff9fc4, 0xb7a6ff],
};
export function build(seed: number): MapData {
  const k = new MapKit('village', 'Làng cổ', 'Chợ giếng, quán rượu, cối xay gió, suối nhỏ và thành đá', seed, { w: 52, d: 44 }, ENV);
  const path = (x: number, z: number, w: number, d: number, color = 0xcbb08a, mat: 'dirt' | 'cobble' = 'dirt') => k.block({ x, z, w, d, h: 0.05, color, mat, solid: false });
  path(-1, -2, 14, 12, 0xbdb3a6, 'cobble'); path(-1, -12, 3.4, 9); path(-1, 13, 3.4, 18); path(-13, 2, 12, 3); path(12.5, -2, 14, 3); path(-12, 13, 20, 2.6);

  k.hunterSpawn([-2.5, 17], [-1, 17], [0.5, 17], [-2.5, 18.8], [-1, 18.8], [0.5, 18.8]);
  k.propSpawn([-13, -3], [-23, 10], [-11, -13], [-6, -9], [6, -13.5], [12, -15], [23, -4], [21, 4], [18.5, 14], [8.5, 4.5], [-8, 5]);
  k.pickup([-1, -15], [-12, -14.5], [-10, -6], [24, -16], [17, 16], [-13.5, 17.6], [9.8, -3.5], [4, 12]);
  k.pad(9, 1.5, 13);
  k.portal({ x: -24, y: 0, z: -2 }, { x: 24.6, y: 0, z: -1.5 }, 'Chui giếng cạn');

  // Thành đá phía bắc + cổng có cần gạt
  for (const x of [-21, -11, 9, 19]) k.put('med/wall_straight', x, -20, 0);
  k.put('med/wall_straight_gate', -1, -20, 0);
  k.put('med/building_tower_A_blue', -5.2, -19.4, 0, { s: 0.6, prop: false }); k.put('med/building_tower_A_blue', 3.2, -19.4, 0, { s: 0.6, prop: false });
  k.put('med/rock_single_E', 25, -20); k.put('med/rock_single_C', -25.2, -21);
  const g = k.door('dun/wall_gated', -1, -18, 0, { label: 'Cổng thành', motion: 'slide', sound: 'gate', init: 1, autoOff: 8 }); // tự mở lại để không nhốt ai trong cổng
  k.use({ kind: 'lever', x: 5.4, z: -16.8, y: 1, label: 'Gạt cần mở cổng thành', targets: [g], sound: 'lever' });
  for (const x of [-8.5, 7.5]) k.put('med/flag_blue', x, -17.4, 90);
  for (const x of [-14, -9, 11, 16]) { k.put('med/target', x, -17.3, 0); k.put('med/bucket_arrows', x + 1.4, -17.4); }
  k.put('med/weaponrack', -16.6, -17.4); k.put('med/weaponrack', 20, -17.4); k.put('med/projectile_catapult', 22.5, -16.8);

  // Đồi cối xay (tây bắc): sàn cỏ cao 1.6m + dốc
  k.block({ x: -20.5, z: -12.5, w: 9, h: 1.6, d: 8, color: 0x79ab4e, mat: 'grass' });
  k.block({ shape: 'ramp', x: -20.5, z: -6.3, r: 180, w: 3.4, h: 1.6, d: 4.4, color: 0xb89466, mat: 'dirt' });
  k.put('med/building_windmill_red', -21, -13, 0, { y: 1.6 });
  k.put('med/sack', -17.4, -10, 20, { y: 1.6 }); k.put('med/sack', -17, -11, 80, { y: 1.6 }); k.put('med/crate_A_small', -24, -9.4, 0, { y: 1.6 }); k.put('med/barrel', -17, -15, 0, { y: 1.6 });
  // Ruộng lúa
  // Lúa: luống đất với bụi lúa mảnh, đi xuyên để trốn
  for (let r = 0; r < 6; r++) {
    const z = -14.4 + r * 1.35;
    path(-10.5, z, 9, 0.7, 0xa9854f);
    for (let i = 0; i < 16; i++) k.block({ x: -14.7 + i * 0.56 + k.range(-0.1, 0.1), z: z + k.range(-0.15, 0.15), w: 0.2, h: k.range(0.7, 1.05), d: 0.2, color: i % 3 ? 0xf2c23c : 0xe0a526, solid: false });
  }
  for (let i = 0; i < 5; i++) k.put('med/sack', -13 + i * 0.9, -16, i * 50);
  k.put('med/wheelbarrow', -7.4, -7.6, 40);

  // Nhà thờ (đông bắc) và nhà dân
  k.put('med/building_church_blue', 17, -12.5, 0); k.put('med/building_home_B_red', 8.6, -10, 0); k.put('med/building_home_A_blue', 23.5, -11, 270);
  for (let i = 0; i < 4; i++) { k.put('hall/bench', 14.2, -7.6 + i * 1.5, 90, { s: 0.8, prop: false }); }
  for (const x of [13, 21]) { k.put('dun/candle_triple', x, -8.6); k.put('hall/shrine', x + 0.2, -15.6, 0, { s: 0.7, prop: false }); }

  // Quán rượu (tây)
  k.put('med/building_tavern_red', -22, 5, 90);
  for (const [x, z] of [[-16, 4.6], [-16, 9], [-11.5, 7]]) {
    const t = k.put('dun/table_medium', x, z);
    k.on(t, k.pick(['gear/mug_full', 'gear/mug_empty']), -0.6, 0.2); k.on(t, k.pick(['dun/bottle_A_green', 'dun/bottle_B_brown', 'dun/bottle_A_labeled_brown']), 0.1, -0.3); k.on(t, k.pick(['dun/plate_food_B', 'rest/food_stew', 'dun/plate_small']), 0.5, 0.3);
    k.put('dun/stool', x - 1.5, z, 90); k.put('dun/stool', x + 1.5, z, 270); if (k.chance(0.7)) k.put('dun/chair', x, z + 1.6, 180);
  }
  k.put('dun/keg', -23.8, -0.2, 90); for (let i = 0; i < 3; i++) k.put('dun/barrel_small', -18.6, 1 + i * 1.15, i * 40);

  // Lò rèn (tây nam)
  k.put('med/building_blacksmith_blue', -21, 16.5, 90);
  k.put('med/weaponrack', -16.4, 20.6, 180); k.put('gear/shield_round_color', -14.8, 20.8, 180); k.put('gear/shield_square', -13.6, 20.8, 180); k.put('gear/sword_2handed', -12.6, 21, 0); k.put('gear/axe_2handed', -11.4, 21, 0);
  const an = k.put('dun/table_small', -16, 15.5); k.on(an, 'gear/dagger', 0, 0);
  k.put('med/bucket_water', -16, 17); k.put('med/resource_stone', -10, 19.8); k.put('med/resource_lumber', -8, 16);
  for (let i = 0; i < 4; i++) k.put('med/barrel', -23.8 + i * 1.2, 21, 0, { explosive: i < 2, tint: i < 2 ? 0xff6655 : undefined });

  // Chợ: giếng giữa, sạp, hàng hoá
  k.put('med/building_well_blue', -1, -2, 0);
  k.put('med/building_market_red', 6.5, -6.5, 0, { s: 0.7, prop: false });
  const goods = ['rest/crate_tomatoes', 'rest/crate_carrots', 'rest/crate_cheese', 'rest/crate_lettuce', 'rest/crate_potatoes', 'rest/crate_ham'];
  [[-6.6, -5.5, 0xe4574b], [-6.6, 1.8, 0x4a7fd6], [4.8, 3.6, 0xf2b134]].forEach(([x, z, c]) => {
    const t = k.put('furn/table_medium_long', x, z);
    k.on(t, k.pick(goods), -0.8, 0); k.on(t, k.pick(goods), 0.8, 0); k.on(t, k.pick(['dun/bottle_C_green', 'rest/jar_B_large', 'hall/pumpkin_orange_small']), 0, 0.2);
    for (const dx of [-1.7, 1.7]) k.block({ x: x + dx, z: z - 0.9, w: 0.16, h: 2.8, d: 0.16, color: 0x7a5236, mat: 'wood' });
    k.block({ x, z: z - 0.5, y: 2.8, w: 3.8, h: 0.14, d: 1.6, color: c, solid: false, occlude: true });
    k.put(k.pick(goods), x + k.range(-1, 1), z - 1.6, k.range(-10, 10));
  });
  const loose = [...goods, 'med/crate_A_small', 'med/sack', 'hall/pumpkin_orange', 'hall/pumpkin_yellow', 'med/bucket_empty'];
  k.scatter(loose, 5, { x0: -6, z0: 3.2, x1: 2.5, z1: 8 }, { gap: 0.8, snap: true });
  k.scatter(loose, 4, { x0: 3.4, z0: -4, x1: 9.5, z1: 1.5 }, { gap: 0.8, snap: true });

  // Suối + cầu
  for (const [z, d] of [[-6.5, 7], [9.5, 19], [20.5, 3]] as const) k.block({ x: 12.5, z, w: 3, h: 0.06, d, color: 0x4fb7e0, mat: 'water', solid: false });
  k.block({ x: 12.5, z: -2, w: 3, h: 0.04, d: 3, color: 0x4fb7e0, mat: 'water', solid: false });
  k.zone('water', 12.5, -6.75, 3, 6.5); k.zone('water', 12.5, 11, 3, 22);
  k.block({ x: 12.5, z: -2, w: 4, h: 0.14, d: 2.8, color: 0x9a6b42, mat: 'wood', solid: false });
  for (const z of [-3.45, -0.55]) k.block({ x: 12.5, z, w: 4, h: 0.9, d: 0.18, color: 0x7a5236, mat: 'wood' });
  for (let i = 0; i < 18; i++) k.put(k.pick(['med/rock_single_A', 'med/rock_single_B', 'med/rock_single_D']), i % 2 ? 10.8 : 14.2, -9 + i * 1.7, i * 70, { s: 0.5, solid: false, prop: false });
  for (const [x, z] of [[12, -7], [13, 6], [12, 13], [13.2, 18]]) k.put(k.pick(['med/waterlily_A', 'med/waterlily_B']), x, z, k.range(0, 360), { y: 0.06 });
  for (const [x, z] of [[11.3, 3], [13.8, 9], [11.2, 16]]) k.put('med/waterplant_B', x, z, 0, { solid: false });

  // Sân trại (đông nam) rào đá
  for (const z of [8.9, 19.1]) k.put('med/fence_stone_straight', 25, z, 0);
  k.put('med/fence_stone_straight_gate', 16, 9, 0); k.put('med/fence_stone_straight', 16, 17.6, 0);
  k.put('med/fence_stone_straight', 19.5, 6, 90); k.put('med/building_home_A_red', 21.5, 17.5, 180);
  k.put('med/tent', 23.6, 10.6, 30); k.put('med/wheelbarrow', 23.4, 13, 150); k.put('med/crate_long_empty', 18, 20.6, 0); k.put('med/crate_open', 24.6, 21, 0);
  for (let i = 0; i < 4; i++) { const p = k.put('med/sack', 16.9, 12 + i * 0.95, 90); if (i % 2) k.on(p, 'hall/pumpkin_orange_small'); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.put((i + j) % 2 ? 'hall/pumpkin_orange' : 'hall/pumpkin_yellow', 19.4 + i * 1.5, 1.5 + j * 1.3, i * 40, { prop: true });
  k.scatter(['med/barrel', 'med/crate_B_small', 'med/crate_A_big', 'med/sack', 'med/bucket_water', 'dun/barrel_small', 'med/pallet', 'hall/pumpkin_yellow_small', 'dun/trunk_small_B'], 10, { x0: 18, z0: 9, x1: 25.5, z1: 15 }, { gap: 1 });

  // Cây, đá, hoa quanh làng
  for (const [x, z] of [[-25, -20], [-14.5, -21], [25, -15], [25, -7], [-25, 11], [-8.5, 11], [8, 9], [8, 20.5], [-25, -5], [25, 4], [4.5, -14], [-6, 20.5]])
    k.put(k.pick(['med/tree_single_A', 'med/tree_single_B', 'hall/tree_pine_orange_medium', 'hall/tree_pine_yellow_small']), x, z, k.range(0, 360));
  k.scatter(['med/rock_single_A', 'med/bucket_empty', 'dun/trunk_medium_A', 'med/crate_long_A', 'med/sack', 'dun/box_small', 'med/barrel', 'hall/pumpkin_orange_jackolantern', 'med/bucket_water', 'furn/chair_stool_wood'], 10, { x0: 2, z0: 6, x1: 10, z1: 21 }, { gap: 0.9 });
  k.scatter(['dun/box_small', 'med/crate_B_big', 'med/resource_lumber', 'med/rock_single_D', 'dun/trunk_large_A', 'med/barrel'], 5, { x0: -10, z0: 8, x1: -4, z1: 21 }, { gap: 1.2 });

  // Đống củi, thùng rượu cạnh đường
  for (let i = 0; i < 4; i++) { k.put('dun/box_small', 3 + i * 1.1, -11.6, i * 7); k.put(i % 2 ? 'med/sack' : 'med/crate_A_small', -5 + i * 0.9, 11.2, i * 30); }
  for (let i = 0; i < 3; i++) k.put('dun/barrel_small', -7.6, 15.4 + i * 1.15, i * 50);

  k.put('med/cloud_big', -36, -18, 0, { y: 6, solid: false, prop: false, occlude: false }); k.put('med/cloud_small', -12, -32, 0, { y: 4, solid: false, prop: false, occlude: false }); k.put('med/cloud_small', 34, -20, 90, { y: 3, solid: false, prop: false, occlude: false });

  // Đèn + tương tác
  k.light(-16, 3.2, 6, 0xffb45a, 8, 11, { group: 'quan', flicker: true }); k.light(17, 3.4, -8.5, 0xffd9a0, 7, 10, { group: 'tho' }); k.light(-16, 2.2, 16, 0xff7a3a, 9, 9, { flicker: true });
  k.use({ kind: 'light', x: -18.6, z: 6.4, y: 1.2, label: 'Đèn quán rượu', group: 'quan', init: 1, sound: 'switch' });
  k.use({ kind: 'sound', x: 17, z: -9.2, y: 1.2, label: 'Gõ chuông nhà thờ', sound: 'bell', cooldown: 4 });
  k.use({ kind: 'sound', x: 17, z: -15.6, y: 1, label: 'Chơi đàn ống', sound: 'organ', autoOff: 10, fx: { kind: 'music', dx: 0, dy: 1, dz: 0 } });
  k.use({ kind: 'toggle', x: -16, z: 15.5, y: 1, label: 'Quai búa lò rèn', sound: 'anvil', autoOff: 8, fx: { kind: 'spark', dx: 0, dy: 0.4, dz: 0 } });
  k.use({ kind: 'toggle', x: -1, z: -2, y: 1.4, label: 'Múc nước giếng', sound: 'tap', autoOff: 8, reach: 3.4, fx: { kind: 'water', dx: 0, dy: 0.6, dz: 0 } });
  k.use({ kind: 'heal', x: -18.6, z: 3.6, y: 1, label: 'Uống một ly ở quán', sound: 'heal', cooldown: 25 });
  k.use({ kind: 'toggle', x: 21, z: 11, y: 0.6, label: 'Nhóm lửa trại', sound: 'stove', autoOff: 15, fx: { kind: 'fire', dx: 0, dy: 0.1, dz: 0 } });

  k.mover({ m: 'med/wheelbarrow', path: [[-3.8, -5.6], [1.6, -5.6], [1.6, 1], [-3.8, 1]], speed: 4, knock: 10, dmg: 5 });
  return k.build();
}
export const entry: MapEntry = { id: 'village', name: 'Làng cổ', desc: 'Chợ giếng, quán rượu, cối xay gió, suối nhỏ và thành đá', icon: 'castle', color: '#5FA84A', build };
