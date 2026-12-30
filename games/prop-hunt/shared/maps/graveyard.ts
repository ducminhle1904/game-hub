// Nghĩa địa đêm Halloween: hầm mộ, hàng mộ có rào, ruộng bí, rừng chết, nhà nguyện đổ. Trăng xanh + đèn ấm.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

export const ENV: Env = {
  skyTop: 0x0c1030, skyBottom: 0x3a3670, fog: { color: 0x2c2f5c, near: 85, far: 200 },
  sun: { color: 0xaec4ff, power: 2.6, dir: [-0.35, 1, 0.55] }, hemi: { sky: 0x8f9cff, ground: 0x6a7a58, power: 2 },
  exposure: 1.22, saturation: 0.03, contrast: 0.05, ambient: 'fireflies', base: { side: 0x4a3b56, top: 0x4f6654, mat: 'grass' }, music: 'spooky', step: 'grass', floor: 'wet', clouds: 0.4, flowers: [0xaebcff, 0xc9a9ff], mist: { color: 0x3a4a78, density: 0.3 },
};
export function build(seed: number): MapData {
  const k = new MapKit('graveyard', 'Nghĩa địa', 'Hầm mộ, ruộng bí ngô và nhà nguyện đổ dưới ánh trăng', seed, { w: 52, d: 44 }, ENV);
  const lantern = (x: number, z: number, y = 0, c = 0xffa040, power = 7) => {
    k.put('hall/lantern_standing', x, z, k.range(0, 360), { y }); k.light(x, y + 1.3, z, c, power, 8, { flicker: true, group: 'den' });
  };
  // Điểm sinh, cổng: khai báo trước để rải đồ né ra
  k.hunterSpawn([-20, 17], [-18.4, 17], [-16.8, 17], [-20, 18.8], [-18.4, 18.8], [-16.8, 18.8]);
  k.propSpawn([-21, -16], [-14, -15], [-18.25, -2], [-11.2, 3], [-7.6, 7], [1, -7], [5, 3], [17, -7], [22.5, -6], [14, 4], [21.8, 15], [11, 18], [-2, 17], [-24, 1]);
  k.pickup([-20, -13], [-7.5, -6], [8, -19], [19, -13, 1.2], [23, 6], [18.5, 15], [2, 10]);
  k.portal({ x: -23, y: 0, z: 13.2 }, { x: 23.5, y: 0, z: -1 }, 'Chui vào quan tài');

  // Nền: lối đá, đất, sân nhà nguyện
  const slab = (x0: number, z0: number, x1: number, z1: number, color: number, mat: 'stone' | 'dirt', top = 0.02) =>
    k.block({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: top - 0.04, w: x1 - x0, h: 0.04, d: z1 - z0, color, mat, solid: false });
  slab(-6, -12, 6, 12, 0x77694f, 'dirt'); slab(-26, 11, 12, 15, 0x77694f, 'dirt', 0.025); slab(-7, -18, 7, -12, 0x77758c, 'stone', 0.03);
  slab(8, 6, 25, 21, 0x5a3f34, 'dirt'); slab(9, -21, 25, -3, 0x6f6c86, 'stone');
  for (let z = -11; z < 21; z += 2.2) k.put(k.pick(['hall/path_A', 'hall/path_B', 'hall/path_C']), k.range(-0.4, 0.4), z, k.pick([0, 90, 180, 270]), { y: 0.02, solid: false, prop: false });
  for (let x = -22; x < -5; x += 2.2) k.put(k.pick(['hall/path_B', 'hall/path_D']), x, 13 + k.range(-0.3, 0.3), 90, { y: 0.02, solid: false, prop: false });

  // Rào sắt quanh mép
  k.wall(['hall/fence', 'hall/fence', 'hall/fence_broken'], -26, -21.7, 26, -21.7);
  k.wall('hall/fence', -26, 21.7, 26, 21.7); k.wall(['hall/fence', 'hall/fence_broken'], -25.7, 22, -25.7, -22); k.wall('hall/fence', 25.7, 22, 25.7, -22);

  // Hầm mộ (điểm nhấn)
  k.put('hall/crypt', 0, -17, 0);
  for (const x of [-4.4, 4.4]) { k.put('hall/post_skull', x, -13.4, 0); lantern(x, -11.8); k.put('hall/shrine_candles', x * 1.35, -18.5, 0); }
  k.light(0, 3, -11.5, 0x66ffaa, 6, 9, { flicker: true });
  for (const [m, x, z] of [['hall/skull_candle', -3.3, -12.6], ['hall/candle_triple', 3.3, -12.6], ['hall/candle', -2.6, -12.4], ['hall/candle_melted', 2.7, -12.5], ['hall/skull', 5.4, -14]] as const) k.put(m, x, z, k.range(-30, 30));

  // Khu mộ có rào + 2 cổng kéo bằng cần gạt
  k.wall('hall/fence', -22, -8, -18, -8); k.wall('hall/fence', -14, -8, -10, -8); k.wall('hall/fence', -22, 9, -18, 9); k.wall('hall/fence', -14, 9, -10, 9);
  k.wall('hall/fence', -6, -8, -6, -4); k.wall('hall/fence', -6, 1, -6, 5);
  for (const [x, z] of [[-22, -8], [-10, -8], [-22, 9], [-10, 9], [-6, -8], [-6, -4], [-6, 1], [-6, 5]] as const) k.put('hall/fence_pillar', x, z, 0, { prop: false });
  const g1 = k.door('hall/fence_seperate', -16, -8, 0, { motion: 'slide', sound: 'gate', label: 'Cổng sắt bắc', init: 0, reach: 0.9 });
  const g2 = k.door('hall/fence_seperate', -16, 9, 0, { motion: 'slide', sound: 'gate', label: 'Cổng sắt nam', init: 0, reach: 0.9 });
  k.use({ kind: 'lever', m: 'bone/Skeleton_Staff', x: -9.3, z: -9, label: 'Gạt cổng bắc', targets: [g1], sound: 'lever' });
  k.use({ kind: 'lever', m: 'bone/Skeleton_Staff', x: -9.3, z: 10, label: 'Gạt cổng nam', targets: [g2], sound: 'lever' });
  for (const z of [-4.5, 0.5, 5.5]) for (const x of [-20, -16.5, -13, -9.5]) {
    const g = k.pick(['hall/grave_A', 'hall/grave_B', 'hall/grave_A', 'hall/gravestone', 'hall/grave_A_destroyed']);
    k.put(g, x, z - 0.8, k.range(-5, 5));
    k.block({ x, z: z + 0.8, w: 1.2, h: 0.14, d: 1.8, color: 0x4b3a33, mat: 'dirt', solid: false });
    if (k.chance(0.75)) k.put(k.pick(['hall/candle_thin', 'hall/candle', 'hall/pumpkin_orange_small', 'hall/skull', 'hall/bone_A', 'hall/candle_triple']), x + k.pick([-1.1, 1.1]), z + k.range(0, 0.8), k.range(0, 360));
  }
  lantern(-22.5, -2); lantern(-7.5, 3); lantern(-18, 2.5);
  for (const z of [-3, 3]) k.put('hall/bench_decorated', -24.4, z, 90);

  // Rừng chết + cây thông cam
  for (const [m, x, z] of [['hall/tree_pine_orange_large', -23, -19], ['hall/tree_dead_large', -18, -18], ['hall/tree_pine_orange_medium', -12, -19], ['hall/tree_dead_medium', -23, -13], ['hall/tree_dead_large_decorated', -15, -12], ['hall/tree_pine_yellow_small', -8, -15], ['hall/tree_dead_small', -19, -11], ['hall/tree_pine_orange_small', -9, -20], ['hall/tree_pine_orange_medium', 23.5, 2], ['hall/tree_dead_medium', -24, 7], ['hall/tree_pine_yellow_medium', -9.4, 19.4], ['hall/tree_dead_large', 4, 19.5], ['hall/tree_pine_orange_small', 8, -9]] as const) k.put(m, x, z, k.range(0, 360));
  slab(-20, -16, -15, -13, 0x35503f, 'dirt', 0.05); k.zone('mud', -17.5, -14.5, 5, 3);
  k.scatter(['med/rock_single_B', 'med/rock_single_C', 'med/rock_single_D', 'hall/pumpkin_orange', 'hall/bone_C', 'med/tree_single_B_cut', 'med/tree_single_A_cut', 'hall/ribcage', 'bone/Skeleton_Shield_Small_A', 'med/rock_single_E'], 18, { x0: -25, z0: -21, x1: -7, z1: -9 });

  // Nhà nguyện đổ + bệ thờ
  const stone = (x: number, z: number, w: number, d: number, h: number) => k.block({ x, z, w, d, h, color: 0x8d88a8, mat: 'stone', occlude: h > 2.3 });
  stone(11, -20.4, 4, 0.8, 3.4); stone(17, -20.4, 3, 0.8, 1.8); stone(23, -20.4, 3, 0.8, 2.8); stone(9.4, -18, 0.8, 4, 2.6); stone(9.4, -8, 0.8, 3, 1.2);
  stone(24.4, -16, 0.8, 4, 1.6); stone(12, -3.4, 4, 0.8, 1.1); stone(21, -3.4, 4, 0.8, 1.1);
  for (const [x, z] of [[9.6, -13], [9.6, -5], [24.2, -11], [24.2, -5]] as const) k.put('hall/pillar', x, z, 0);
  stone(17, -17, 8, 6, 1.2); k.block({ shape: 'ramp', x: 17, z: -12, r: 180, w: 4, h: 1.2, d: 4, color: 0x77728f, mat: 'stone' });
  k.put('hall/shrine', 17, -19, 0, { y: 1.2 }); k.put('hall/plaque_candles', 14.2, -17.5, 90, { y: 1.2 }); k.put('hall/skull_candle', 19.6, -19, -20, { y: 1.2 }); k.put('hall/candle_triple', 15.4, -19.2, 0, { y: 1.2 });
  k.put('hall/candle_thin', 20.3, -15.2, 0, { y: 1.2 });
  k.light(17, 3.6, -17, 0xffb050, 10, 11, { flicker: true, group: 'den' }); lantern(11, -11); lantern(22.5, -9);
  for (const z of [-9, -6.2]) for (const x of [13.5, 20]) k.put(k.chance(0.7) ? 'hall/bench' : 'hall/bench_decorated', x, z, 180);
  k.put('hall/arch', 17, -3.4, 0);
  k.scatter(['med/rock_single_A', 'med/rock_single_B', 'hall/candle_melted', 'hall/skull', 'dun/trunk_small_B', 'hall/bone_B', 'dun/candle_lit'], 9, { x0: 10.5, z0: -14, x1: 24, z1: -4.5 });

  // Ruộng bí ngô
  for (let x = 10.5; x <= 23; x += 3.2) for (let z = 8; z <= 20; z += 2.8) {
    if (!k.chance(0.82)) continue;
    k.put(k.pick(['hall/pumpkin_orange', 'hall/pumpkin_yellow', 'hall/pumpkin_orange', 'hall/pumpkin_orange_small', 'hall/pumpkin_yellow_small', 'hall/pumpkin_orange_jackolantern', 'hall/pumpkin_yellow_jackolantern']), x + k.range(-0.4, 0.4), z + k.range(-0.3, 0.3), k.range(-40, 40));
  }
  for (const [x, z] of [[9, 7.5], [24, 19.5], [9, 19.5]] as const) lantern(x, z);
  k.put('med/wheelbarrow', 24, 10, 0); k.put('med/sack', 24.3, 12, 20); k.put('med/crate_open', 24, 14.2, 90); k.put('med/bucket_empty', 24.4, 16);
  for (const [x, z] of [[9.2, 10], [9.2, 11.6], [15, 7]] as const) k.put('med/barrel', x, z, 0, { explosive: true, tint: 0xff6655 });
  k.light(16, 2.5, 13, 0xff8a30, 7, 11, { flicker: true });

  // Góc quan tài (nơi thợ săn xuất phát)
  k.put('hall/coffin', -23, 16, 0); k.put('hall/coffin_decorated', 23.5, 1.5 - 5.5, 0); k.put('hall/coffin_decorated', -13, 19.5, 90); k.put('hall/coffin', -6, 19, 30);
  k.put('hall/post_lantern', -14.8, 15.6, 270); k.put('hall/post_lantern', -22, 15.6, 90);
  k.light(-18.4, 3, 17, 0xffb060, 9, 11, { flicker: true, group: 'den' });
  k.put('hall/bench', -10, 16, 180); k.put('dun/chest', -3.5, 20, 180);
  k.scatter(['med/crate_A_small', 'med/crate_B_small', 'hall/pumpkin_orange_small', 'hall/gravemarker_A', 'hall/gravemarker_B', 'bone/Skeleton_Shield_Large_A', 'dun/trunk_medium_C', 'med/barrel', 'hall/bone_A', 'dun/barrel_small', 'med/bucket_water', 'hall/candle_triple', 'gear/spellbook_closed', 'hall/bench'], 19, { x0: -12, z0: 15.5, x1: 7.5, z1: 21 });
  k.scatter(['hall/gravemarker_A', 'hall/gravemarker_B', 'hall/gravestone', 'hall/pumpkin_orange', 'bone/Skeleton_Axe', 'med/rock_single_D', 'hall/candle', 'proto/Box_C', 'bone/Skeleton_Staff', 'dun/keg', 'med/crate_long_C'], 14, { x0: 4.2, z0: -10, x1: 9, z1: 6 });
  k.scatter(['hall/gravemarker_A', 'hall/skull', 'hall/pumpkin_yellow_small', 'med/rock_single_C', 'bone/Skeleton_Shield_Small_B', 'hall/candle_thin'], 9, { x0: 8, z0: -2, x1: 22, z1: 6 });

  // Tương tác
  k.use({ kind: 'light', x: -15, z: 15.2, y: 1.2, label: 'Thắp / tắt đèn lồng', group: 'den', init: 1, sound: 'switch' });
  k.use({ kind: 'sound', x: 0, z: -12.6, y: 1, label: 'Đàn ống trong hầm mộ', sound: 'organ', autoOff: 12, reach: 3.2, fx: { kind: 'glow', dx: 0, dy: 1.4, dz: 0 } });
  k.use({ kind: 'sound', x: 11, z: -6, y: 1, label: 'Rung chuông nhà nguyện', sound: 'bell', cooldown: 6 });
  k.use({ kind: 'sound', x: -13, z: 18, y: 1, label: 'Gõ nắp quan tài', sound: 'ghost', cooldown: 5, fx: { kind: 'smoke', dx: 0, dy: 1, dz: 0 }, autoOff: 6 });
  k.put('dun/barrel_small', 6, 12.8, 0, { prop: false }); k.use({ kind: 'toggle', x: 6, z: 12.8, y: 1, label: 'Đốt lò than', sound: 'stove', autoOff: 20, fx: { kind: 'fire', dx: 0, dy: 0.2, dz: 0 } });
  k.use({ kind: 'heal', x: 17, z: -18, y: 1.2, label: 'Cầu nguyện ở bệ thờ', sound: 'heal', cooldown: 25 });
  k.mover({ m: 'hall/coffin', s: 0.6, y: 0.15, path: [[-3.4, -7], [3, -7], [3, 8], [-3.4, 8]], speed: 4, knock: 11, dmg: 6, sound: 'ghost' });
  k.pad(21, 4, 14, 0x9b6bff);
  return k.build();
}
export const entry: MapEntry = { id: 'graveyard', name: 'Nghĩa địa', desc: 'Hầm mộ, ruộng bí ngô và nhà nguyện đổ dưới ánh trăng', icon: 'ghost', color: '#7A5CC2', build };
