// Hầm ngục: đại sảnh cột cờ, kho báu sau cổng, quán rượu, trại lính, hành lang chông, kênh dung nham, ban công đá.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

export const ENV: Env = {
  skyTop: 0x160f1e, skyBottom: 0x4a2a2e, fog: { color: 0x2e1d22, near: 85, far: 190 },
  sun: { color: 0xffd9b8, power: 2.5, dir: [0.45, 1, 0.5] }, hemi: { sky: 0xb9b0e0, ground: 0x7a4a38, power: 1.35 },
  exposure: 1.16, saturation: 0.02, contrast: 0.06, ambient: 'embers', base: { side: 0x4c3a3a, top: 0x6b625e, mat: 'stone' }, music: 'adventure', step: 'concrete', floor: 'polish',
};
export function build(seed: number): MapData {
  const k = new MapKit('dungeon', 'Hầm ngục', 'Kho báu, quán rượu, hành lang chông và kênh dung nham', seed, { w: 52, d: 44 }, ENV);
  // Điểm sinh, cổng: khai báo trước để rải đồ né ra
  k.hunterSpawn([-3, 18], [-1.4, 18], [0.2, 18], [-3, 19.8], [-1.4, 19.8], [0.2, 19.8]);
  k.propSpawn([-23, -18], [-12, -18], [-22, -8], [0, -10], [4, 0], [-10, 2], [-20, 10], [-13, 20], [19, -18], [22, -11], [18, 1], [16.5, 15], [10, -10]);
  k.pickup([-6, -20, 4.05], [20, -4], [-18, -10], [-22, 17], [23, 9], [8, 6], [19, 2]);
  k.portal({ x: -24, y: 0, z: 2 }, { x: 24, y: 0, z: 17.5 }, 'Cổng phép thuật');

  // Sàn
  k.floor('dun/floor_tile_large', { x0: -8, z0: -12, x1: 12, z1: 12 });
  const slab = (x0: number, z0: number, x1: number, z1: number, color: number, mat: 'stone' | 'wood' | 'matte' = 'stone', top = 0.02) =>
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: top - 0.04, w: x1 - x0, h: 0.04, d: z1 - z0, color, mat, solid: false });
  slab(-26, -22, -8, -5, 0x8a5a3c, 'wood'); slab(-26, 6, -9, 22, 0x776a62); slab(15, -22, 26, -6, 0x9c8450); slab(15, -6, 26, 22, 0x6a6470);
  slab(-3, -11, 3, 16, 0x8a4346, 'matte', 0.04);
  // Tường ngoài
  const wm = ['dun/wall', 'dun/wall', 'dun/wall_archedwindow_gated', 'dun/wall', 'dun/wall_cracked'];
  k.wall(wm, -26, -22.2, 26, -22.2); k.wall(wm, -26.2, 22, -26.2, -22);
  const low = (x: number, z: number, w: number, d: number, h = 1.1) => k.block({ x, z, w, d, h, color: 0x55505c, mat: 'stone' });
  low(26.2, 0, 0.6, 44); low(0, 22.2, 52, 0.6);
  // Vách trong (thấp ở phía gần camera)
  low(-8, -19, 0.8, 6, 2); low(-8, -8.5, 0.8, 7, 2); low(-23, -5, 6, 0.8); low(-13, -5, 8, 0.8);
  low(-22.5, 6, 7, 0.8); low(-12, 6, 6, 0.8); low(-9, 9, 0.8, 6); low(-9, 18, 0.8, 5);
  for (const [x, z] of [[-8, -22], [-8, -16], [-8, -12], [-8, -5], [-19.5, -5], [-9, 6], [-19, 6], [-9, 12], [-9, 15.5]] as const) k.put('dun/column', x, z);

  // Đại sảnh: cột, cờ, đuốc
  for (const x of [-6, 8]) for (const z of [-7, 1, 9]) {
    k.put(z === 1 ? 'dun/pillar_decorated' : 'dun/pillar', x, z);
    k.put('dun/torch_mounted', x + (x < 0 ? 1.05 : -1.05), z, x < 0 ? 90 : 270, { y: 1.8, solid: false });
    k.light(x + (x < 0 ? 1.5 : -1.5), 2.8, z, 0xff9038, 7, 9, { flicker: true, group: 'sanh' });
  }
  for (const [x, c] of [[-5, 'red'], [-1.5, 'blue'], [5.5, 'blue'], [9, 'red']] as const) k.put(`dun/banner_shield_${c}`, x, -15.85, 0, { y: 0.6, solid: false });
  for (const [x, m] of [[-22, 'banner_patternA_green'], [-12, 'banner_patternB_brown'], [18, 'banner_thin_yellow'], [23, 'banner_thin_yellow']] as const) k.put(`dun/${m}`, x, -21.5, 0, { y: 0.8 });
  for (const z of [-2, 12]) k.put('dun/banner_patternC_red', -25.6, z, 90, { y: 0.8 });
  k.put('dun/sword_shield_gold', 2, -15.8, 0, { y: 1.6 });
  for (const [x, z] of [[-3.8, -10.5], [5.8, -10.5], [-3.8, 12.5], [5.8, 12.5]] as const) { k.put('dun/barrier_column', x, z, 0, { s: 0.6 }); k.put('dun/candle_triple', x, z, 0, { y: 0.84, solid: false }); }

  // Ban công đá cao 4m + hai cầu thang
  k.block({ x: 2, z: -19, w: 19.2, h: 4.05, d: 6, color: 0x6c6672, mat: 'stone', occlude: true });
  slab(-1, -22, 5, -16, 0x8e2f35, 'matte', 4.08);
  k.put('dun/stairs', -4.5, -14, 0); k.put('dun/stairs', 8.5, -14, 0);
  const th = k.put('dun/chest_gold', 2, -20.8, 0, { y: 4.05 }); void th;
  for (const [m, x, z] of [['dun/candle_lit', 0, -20.8], ['dun/candle_lit', 4, -20.8], ['dun/barrel_small', -6.8, -21], ['dun/box_small', 10.6, -21], ['dun/trunk_large_B', -3, -21.1], ['dun/plate_stack', 7.5, -21], ['dun/stool', 6, -17], ['dun/keg', -0.5, -21]] as const) k.put(m, x, z, 0, { y: 4.05 });
  k.light(2, 6, -18, 0xffc060, 8, 10, { flicker: true });

  // Quán rượu
  for (const x of [-23.5, -20.5]) k.put('dun/keg', x, -20.8, 0);
  k.put('dun/keg_decorated', -16.2, -20.8, 0); k.put('dun/barrel_large', -10, -20.8, 0); k.put('dun/barrel_small_stack', -12.4, -21, 0);
  const plates = ['dun/plate_food_A', 'dun/plate_food_B', 'dun/bottle_A_labeled_green', 'dun/bottle_B_brown', 'dun/bottle_C_green', 'dun/plate_stack', 'gear/mug_full'];
  for (const x of [-21, -13]) {
    const t = k.put(k.pick(['dun/table_long', 'dun/table_long_tablecloth']), x, -12.5);
    for (const dz of [-1.3, 0, 1.3]) k.on(t, k.pick(plates), k.range(-0.3, 0.3), dz);
    for (const dz of [-1.2, 1.2]) for (const dx of [-1.8, 1.8]) if (k.chance(0.9)) k.put(k.pick(['dun/stool', 'dun/chair']), x + dx, -12.5 + dz, dx < 0 ? 90 : 270);
  }
  const bar = k.put('dun/table_medium_tablecloth', -17, -17); k.on(bar, 'dun/bottle_A_brown', -0.5, 0); k.on(bar, 'gear/mug_empty', 0.4, 0.2); k.on(bar, 'dun/candle_lit', 0.7, -0.6);
  k.put('dun/shelves', -25.4, -15, 90); k.put('dun/shelves', -25.4, -10, 90);
  k.light(-20, 3, -14, 0xffb050, 8, 11, { flicker: true, group: 'quan' }); k.light(-12, 3, -16, 0xffb050, 7, 10, { flicker: true, group: 'quan' });
  k.scatter(['dun/barrel_small', 'dun/stool', 'dun/bottle_A_green', 'dun/box_small', 'med/sack', 'med/bucket_empty'], 10, { x0: -25, z0: -18.5, x1: -9, z1: -6 });

  // Trại lính
  for (let i = 0; i < 4; i++) k.put(k.pick(['dun/bed_frame', 'dun/bed_floor', 'dun/bed_frame']), -24.3, 8.6 + i * 3.4, 90);
  for (const x of [-18, -15.4]) k.put('dun/bed_decorated', x, 19.8, 180, { s: 0.85 });
  for (let i = 0; i < 4; i++) k.put(k.pick(['dun/trunk_small_A', 'dun/trunk_medium_A', 'dun/trunk_small_C']), -21.7, 8.6 + i * 3.4, 90);
  for (const x of [-12.4, -11]) k.put('med/weaponrack', x, 7.2);
  k.put('med/target', -11, 21, 180); const t2 = k.put('dun/table_medium', -15.5, 12.5); k.on(t2, 'gear/crossbow_1handed', -0.4, 0); k.on(t2, 'gear/dagger', 0.5, 0, 90, { solid: false }); k.on(t2, 'dun/candle_lit', 0.6, 0.6);
  k.put('dun/chair', -15.5, 14.2, 180); k.put('dun/chair', -15.5, 10.8, 0);
  k.light(-18, 3, 13, 0xff9a48, 8, 12, { flicker: true, group: 'trai' });
  k.scatter(['gear/shield_round', 'gear/shield_square', 'gear/quiver', 'dun/box_small', 'med/bucket_water', 'gear/arrow_bundle', 'dun/barrel_small', 'gear/shield_badge_color', 'med/crate_B_small', 'bone/Skeleton_Shield_Large_B'], 14, { x0: -20, z0: 8.5, x1: -11.5, z1: 17 });

  // Hành lang tây: kho tiếp tế
  for (const z of [-2.5, 3]) k.put('dun/shelves', -25.4, z, 90);
  for (const [m, x, z] of [['dun/crates_stacked', -20.5, -3.4], ['dun/barrel_small_stack', -16.5, -3.9], ['dun/trunk_large_B', -12, -3.9], ['dun/keg', -20.5, 4.4]] as const) k.put(m, x, z);
  k.scatter(['dun/box_small', 'med/sack', 'dun/barrel_small', 'med/crate_A_small', 'dun/trunk_small_A'], 7, { x0: -22, z0: -3, x1: -10, z1: 4.5 });
  k.light(-17, 3, 0, 0xff9a48, 6, 10, { flicker: true });

  // Kho báu sau cổng
  for (const [x, z, w, d] of [[15.2, -19.25, 0.8, 5.5], [15.2, -9.5, 0.8, 6], [17.8, -6.5, 5.2, 0.8], [25.2, -6.5, 1.6, 0.8]] as const) low(x, z, w, d, 2);
  const g1 = k.door('dun/wall_gated', 15.2, -14.5, 90, { motion: 'slide', sound: 'gate', label: 'Cổng kho báu', reach: 1.2 });
  k.door('dun/wall_gated', 22.4, -6.5, 0, { motion: 'slide', sound: 'gate', label: 'Cổng sau kho', init: 1, reach: 2.2 }); // tầm đủ rộng để đứng ngoài khung cửa mà bấm
  k.use({ kind: 'lever', m: 'bone/Skeleton_Staff', x: 14, z: -9.5, label: 'Gạt cổng kho báu', targets: [g1], sound: 'lever' });
  for (const [m, x, z, r] of [['chest_gold', 18, -20.8, 0], ['chest', 24.8, -16, 270], ['chest_gold', 24.8, -12.8, 270], ['coin_stack_large', 24.4, -20.4, 0], ['coin_stack_medium', 22.8, -20.8, 40], ['coin_stack_small', 21.4, -21, 10], ['coin_stack_medium', 25, -18.4, 0], ['trunk_large_A', 16.8, -8, 0], ['trunk_large_C', 18.8, -8, 15], ['box_stacked', 15, -22, 0]] as const) k.put(`dun/${m}`, x, z, r);
  const tt = k.put('dun/table_medium_tablecloth', 20, -14); k.on(tt, 'dun/coin_stack_small', -0.4, 0); k.on(tt, 'dun/candle_triple', 0.5, 0.4); k.on(tt, 'dun/keyring', 0.3, -0.5);
  k.light(20, 3.4, -15, 0xffd050, 10, 11);
  k.scatter(['dun/coin_stack_small', 'dun/coin_stack_medium', 'dun/trunk_small_B', 'dun/trunk_medium_B', 'dun/bottle_C_brown', 'gear/shield_spikes_color'], 10, { x0: 16.5, z0: -19, x1: 24, z1: -8 });

  // Kênh dung nham + 2 cầu
  for (const [z0, z1] of [[-6, -2], [1, 9], [12, 22]] as const) {
    slab(12, z0, 15, z1, 0xff6a20, 'matte', 0.05);
    k.block({ x: 13.5, z: (z0 + z1) / 2, y: 0.02, w: 2.8, h: 0.05, d: z1 - z0, color: 0xff7a28, mat: 'lava', solid: false });
    k.zone('hurt', 13.5, (z0 + z1) / 2, 3, z1 - z0, 14);
    k.light(13.5, 1.2, (z0 + z1) / 2, 0xff5a10, 7, 8, { flicker: true });
  }
  for (const z of [-0.5, 10.5]) { k.block({ x: 13.5, z, w: 4, h: 0.16, d: 3, color: 0x8a7a70, mat: 'stone', solid: false }); for (const dz of [-1.6, 1.6]) for (const x of [11.7, 15.3]) k.put('dun/column', x, z + dz, 0, { s: 0.7, prop: false }); }

  // Hành lang chông
  for (const z of [6, 13.4]) low(21.6, z, 7, 0.8);
  for (const x of [18.8, 22.8]) { k.put('dun/floor_tile_big_spikes', x, 9.7, 0, { y: -0.95, s: 0.85, solid: false, prop: false }); }
  k.zone('hurt', 20.8, 9.7, 7, 3, 10);
  k.put('bone/Skeleton_Blade', 24.8, 7.2, 30); k.put('hall/skull', 17, 7.1, -30); k.put('hall/ribcage', 25, 12.4, 60); k.put('hall/bone_C', 16.8, 12.5, 20);
  // Xà lim / kho phía đông
  for (const [m, x, z] of [['crates_stacked', 24.4, 20.4], ['box_large', 17, 20.8], ['barrel_large', 24.6, -4], ['box_small_decorated', 24.7, 2]] as const) k.put(`dun/${m}`, x, z);
  for (const [x, z] of [[18, 16], [19.3, 16.4], [25, -1.4]] as const) k.put('dun/barrel_small', x, z, 0, { explosive: true, tint: 0xff6655 });
  const t3 = k.put('dun/table_medium_broken', 21, -1); void t3;
  k.scatter(['dun/box_small', 'dun/barrel_small', 'hall/skull', 'med/crate_A_big', 'bone/Skeleton_Shield_Small_A', 'hall/bone_A', 'med/rock_single_C'], 9, { x0: 16, z0: -2.9, x1: 25, z1: 4.5 });
  k.scatter(['dun/box_small', 'dun/trunk_medium_C', 'med/crate_A_small', 'med/barrel', 'bone/Skeleton_Axe', 'med/rock_single_D'], 6, { x0: 16, z0: 14.5, x1: 23, z1: 21 });
  k.light(21, 3, 17, 0xff8a40, 7, 10, { flicker: true }); k.light(21, 3, 0, 0xa070ff, 6, 10, { flicker: true });
  // Sảnh trước
  k.scatter(['dun/barrel_small', 'dun/box_small', 'med/rock_single_B', 'dun/stool', 'med/crate_B_big', 'dun/trunk_small_A'], 8, { x0: -8, z0: 13.5, x1: -4.5, z1: 21.5 });
  k.scatter(['dun/barrel_small', 'dun/box_small', 'gear/shield_round_barbarian', 'med/crate_A_small', 'gear/sword_1handed', 'dun/candle_melted'], 9, { x0: 3, z0: 13.5, x1: 11, z1: 21.5 });

  // Tương tác
  k.use({ kind: 'light', x: -3.6, z: 14, y: 1.2, label: 'Đuốc đại sảnh', group: 'sanh', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: -9, z: -6, y: 1.2, label: 'Đèn quán rượu', group: 'quan', init: 1, sound: 'switch' });
  k.use({ kind: 'sound', x: -17, z: -17, y: 1, label: 'Gõ chuông gọi rượu', sound: 'bell', cooldown: 4 });
  k.use({ kind: 'toggle', x: -23.5, z: -20, y: 1, label: 'Mở vòi thùng rượu', sound: 'tap', autoOff: 10, reach: 3, fx: { kind: 'water', dx: 0, dy: 0.6, dz: 0.4 } });
  k.put('med/resource_stone', -13.5, 8); k.use({ kind: 'sound', x: -13.5, z: 8, y: 1, label: 'Đập đe rèn', sound: 'anvil', cooldown: 3, reach: 3, fx: { kind: 'spark', dx: 0, dy: 0.6, dz: 0 }, autoOff: 3 });
  k.use({ kind: 'heal', x: -23, z: 20.5, y: 1, label: 'Nghỉ trên giường', sound: 'heal', cooldown: 25 });
  k.mover({ m: 'dun/barrel_large', s: 0.8, path: [[-3.4, -5], [5.4, -5], [5.4, 6], [-3.4, 6]], speed: 4.5, knock: 12, dmg: 8, sound: 'engine' });
  k.pad(10, 17, 14, 0xffa040);
  return k.build();
}
export const entry: MapEntry = { id: 'dungeon', name: 'Hầm ngục', desc: 'Kho báu, quán rượu, hành lang chông và kênh dung nham', icon: 'torch', color: '#8A6B4F', build };
