// Nhà kho huấn luyện: kệ hai tầng, băng chuyền, bến bốc hàng, góc văn phòng, trường bắn, hố bóng, sàn catwalk.
import type { Env, MapData } from '../types.ts';
import { MapKit } from '../mapkit.ts';
import type { MapEntry } from './index.ts';

const ENV: Env = {
  skyTop: 0xbfe3ff, skyBottom: 0xffe6c4, fog: { color: 0xf3e3cf, near: 85, far: 185 },
  sun: { color: 0xfff6e6, power: 2.5, dir: [0.5, 1, 0.45] }, hemi: { sky: 0xdcecff, ground: 0xc2a98c, power: 1.3 },
  exposure: 1, saturation: 0.06, contrast: 0.06, ambient: 'dust', base: { side: 0x6f7785, top: 0xbfc3c9, mat: 'stone' }, music: 'cozy', step: 'concrete', floor: 'polish',
};
const YEL = 0xffcf33, BLUE = 0x3f8fe0, RED = 0xe8574a, GRN = 0x46b978, STEEL = 0x6d7686;
export function build(seed: number): MapData {
  const k = new MapKit('warehouse', 'Nhà kho', 'Kho huấn luyện: kệ cao, băng chuyền, trường bắn và hố bóng', seed, { w: 48, d: 40 }, ENV);
  const paint = (x: number, z: number, w: number, d: number, color: number, y = 0) => k.block({ x, z, w, d, y, h: 0.03, color, mat: 'matte', solid: false });
  // Vạch sơn khối màu
  paint(-13, -5, 17, 14, 0x9fc4ea); paint(14, -10, 17, 13, 0xf2a79c); paint(14, 11, 17, 15, 0xf5dc8a); paint(-14.5, 12, 15, 13, 0xa8ddbc);
  for (const x of [-4.2, 4.2]) paint(x, 1, 0.3, 32, YEL, 0.01);
  for (const z of [2.6, 3.4]) paint(0, z, 46, 0.25, YEL, 0.012);
  for (let i = 0; i < 8; i++) paint(0, -9 + i * 1.6 + 8, 0.5, 0.8, 0xffffff, 0.014);

  // Tường
  k.wall(['proto/Wall', 'proto/Wall_Window_Closed', 'proto/Wall', 'proto/Wall_Window_Open'], -24, -20.25, 24, -20.25);
  k.wall(['proto/Wall', 'proto/Wall_Window_Open', 'proto/Wall', 'proto/Wall_Window_Closed'], -24.25, 20, -24.25, -20);
  for (const [x, z, w, d] of [[0, 20.2, 48, 0.4], [24.2, 0, 0.4, 40]] as const) { k.block({ x, z, w, d, h: 1.1, color: STEEL, mat: 'metal' }); k.block({ x, z, w, d, y: 1.1, h: 0.14, color: YEL, solid: false }); }

  k.hunterSpawn([-2, 16], [0, 16], [2, 16], [-2, 18], [0, 18], [2, 18]);
  k.propSpawn([-21, -12], [-15, -1.5], [-9, -8.5], [-21, 1], [8, -13], [22.3, -7.2], [-22.3, 15.4], [-9, 8], [11, 7.6], [22, 19], [8, -2], [17.2, 13.6]);
  k.pickup([-22.5, -17.3], [-6, -12], [22.5, -18], [22, 0.5], [-22.5, 6], [-6, 18.5], [7, 8], [13, -2]);
  k.pad(-6.5, -13.5, 12, 0xff5fb0); k.zone('wind', -13.5, 4.9, 12, 1.6, 3, { dx: 1, dz: 0, y1: 1 }); k.zone('wind', 13.5, 1.1, 11, 1.6, 3, { dx: -1, dz: 0, y1: 1 });
  k.portal({ x: -22.5, y: 0, z: -15 }, { x: 22.5, y: 0, z: 6 }, 'Chui ống gió');
  for (const [x, z] of [[-22.5, -15], [22.5, 6]]) k.block({ shape: 'cyl', x, z, y: 0.03, w: 1.6, h: 0.08, d: 1.6, color: 0x8b5cf6, mat: 'glow', solid: false });
  // Băng chuyền
  for (const [x, z, w] of [[-13.5, 4.9, 12], [13.5, 1.1, 11]]) {
    k.block({ x, z, w, h: 0.3, d: 1.6, color: 0x3a3f4a, mat: 'metal' });
    for (const dz of [-0.85, 0.85]) k.block({ x, z: z + dz, w, h: 0.4, d: 0.14, color: YEL, mat: 'metal', solid: false });
    for (let i = 0; i < 4; i++) k.put(k.pick(['proto/Box_A', 'proto/Box_B', 'proto/Box_C', 'med/crate_A_small', 'proto/Can_B']), x - w / 2 + 1.2 + i * (w - 2.4) / 3, z, k.range(-20, 20), { y: 0.3, solid: false });
  }

  // Sàn catwalk phía bắc + hai dốc
  k.block({ x: -14, z: -18, w: 10, h: 2.4, d: 3.6, color: STEEL, mat: 'metal' }); paint(-14, -16.3, 10, 0.3, YEL, 2.4);
  k.block({ shape: 'ramp', x: -6.5, z: -18, r: 270, w: 3.6, h: 2.4, d: 5, color: 0x8d97a8, mat: 'metal' });
  for (let i = 0; i < 6; i++) k.put(k.pick(['proto/Box_A', 'proto/Barrel_A', 'proto/Can_A', 'med/crate_A_small', 'med/sack']), -18.2 + i * 1.6, -18.6, k.range(0, 90), { y: 2.4 });

  // Kệ hai tầng (tây bắc)
  const low = ['proto/Box_A', 'proto/Box_B', 'proto/Box_C', 'med/crate_A_small', 'med/crate_B_small', 'proto/Barrel_A', 'proto/Barrel_B', 'dun/box_small', 'rest/crate_lid', 'med/sack'];
  for (const z of [-10.5, -4]) {
    for (const x of [-19, -12]) {
      for (const dx of [-2.6, 2.6]) for (const dz of [-0.8, 0.8]) k.block({ x: x + dx, z: z + dz, w: 0.22, h: 3.2, d: 0.22, color: BLUE, mat: 'metal' });
      for (const y of [1.6, 3.1]) k.block({ x, z, y, w: 5.4, h: 0.12, d: 1.7, color: 0xf09a3e, mat: 'metal', solid: false, occlude: true });
      k.solid(x, z, 5.4, 1.7, 0, 3.2);
      for (let i = 0; i < 4; i++) { k.put(k.pick(low), x - 1.9 + i * 1.27, z, k.range(-12, 12), { y: 0 }); if (k.chance(0.75)) k.put(low[(i * 3 + (x < -15 ? 1 : 5)) % low.length], x - 1.9 + i * 1.27, z, 0, { y: 1.72 }); }
    }
  }
  k.scatter(['med/crate_B_big', 'proto/Barrel_C', 'med/crate_long_B', 'dun/box_small', 'med/sack'], 4, { x0: -23, z0: -2.5, x1: -6, z1: 2 }, { gap: 0.9, snap: true });

  // Trường bắn (đông bắc)
  for (const x of [8, 11.5, 15, 18.5]) {
    k.put(x % 2 ? 'proto/target_stand_B' : 'proto/target_stand_A', x, -18);
    k.put('proto/target_wall_large_A', x, -19.9, 0, { y: 1.2, prop: false, solid: false });
    k.put('proto/table_medium', x, -10.6); k.put(x < 12 ? 'gear/crossbow_1handed' : 'gear/crossbow_2handed', x, -10.6, 180, { y: 0.8 });
  }
  for (const x of [6.3, 9.75, 13.25, 16.75, 20.2]) paint(x, -14.5, 0.2, 7, 0xffffff, 0.01);
  k.put('proto/Dummy_Base', 22, -15, 270); k.put('proto/Dummy_Base', 22, -11.5, 270);
  k.put('med/target', 6, -18, 10); k.put('med/target', 21, -18.6, -15); k.put('gear/quiver', 9.4, -9.6); k.put('med/bucket_arrows', 13.2, -9.4); k.put('gear/arrow_bundle', 16.6, -9.6); k.put('gear/shield_round_color', 20.6, -9.8);
  for (let i = 0; i < 6; i++) k.put(k.pick(['proto/target_small', 'proto/target_pieces_B', 'proto/target_pieces_E']), 7.5 + i * 2.4, -16, k.range(-20, 20));

  // Góc văn phòng (đông, giữa)
  k.block({ x: 16.5, z: -5.6, w: 9, h: 1.1, d: 0.3, color: STEEL }); k.block({ x: 12, z: -3.6, w: 0.3, h: 1.1, d: 3.6, color: STEEL });
  const d1 = k.put('furn/table_medium_long', 14.6, -4.4); k.on(d1, 'furn/lamp_table', -1, 0); k.on(d1, 'furn/book_set', 0.2, 0); k.on(d1, 'gear/mug_full', 1, 0.2);
  const d2 = k.put('furn/table_medium', 19, -4.4); k.on(d2, 'furn/pictureframe_standing_B', -0.4, -0.2); k.on(d2, 'gear/spellbook_closed', 0.4, 0.2);
  k.put('furn/chair_C', 14.6, -2.6, 180); k.put('furn/chair_A', 19, -2.6, 180); k.put('furn/cabinet_medium', 23.2, -3.6, 270); k.put('furn/cactus_medium_A', 23.2, -1.6); k.put('furn/shelf_A_big', 16.8, -4.9, 0, { y: 0 });

  // Bến bốc hàng (đông nam)
  k.put('city/car_stationwagon', 20, 17, 270, { s: 1.25, prop: false }); k.put('city/car_hatchback', 20.5, 11.5, 270);
  for (const [x, z] of [[9, 11], [14, 11], [9, 16], [14, 16]]) {
    k.put('proto/Pallet_Small', x, z, 0, { solid: false, prop: false });
    k.put(k.pick(['med/crate_A_big', 'med/crate_B_big', 'space/cargo_A']), x - 0.55, z - 0.35, k.range(-8, 8), { y: 0.5 });
    k.put(k.pick(['proto/Box_C', 'proto/Box_B', 'med/crate_A_small']), x + 0.55, z - 0.4, k.range(-8, 8), { y: 0.5 });
    k.put(k.pick(['proto/Barrel_B', 'proto/Box_A', 'dun/box_small']), x + 0.3, z + 0.5, 0, { y: 0.5 });
    k.solid(x, z, 2, 2, 0, 1.6);
  }
  k.put('space/cargo_B_stacked', 11.5, 19); k.put('dun/keg', 6.4, 12.6, 90); k.put('dun/crates_stacked', 23, 8.6);
  k.scatter(['med/pallet', 'med/crate_long_A', 'med/crate_open', 'space/containers_A', 'dun/trunk_large_B', 'med/barrel', 'proto/Box_A'], 8, { x0: 6, z0: 4.5, x1: 18, z1: 8.6 }, { gap: 0.8 });

  // Hố bóng + khu thùng phuy (tây nam)
  for (const [x, z, w, d] of [[-18.5, 9, 5, 0.3], [-10.5, 9, 3, 0.3], [-14, 17, 14, 0.3], [-21, 13, 0.3, 8], [-9, 14.5, 0.3, 5]] as const) k.block({ x, z, w, d, h: 0.5, color: GRN, mat: 'matte' });
  for (let i = 0; i < 90; i++) k.block({ shape: 'cyl', x: k.range(-20.4, -9.6), z: k.range(9.6, 16.4), w: 0.5, h: k.range(0.2, 0.42), d: 0.5, color: [RED, BLUE, YEL, GRN][i % 4], solid: false });
  for (const [x, z] of [[-18, 11], [-12, 12], [-16, 15]]) k.put('furn/pillow_A', x, z, k.range(0, 360), { y: 0.35, s: 1, solid: false });
  k.put('furn/pillow_B', -11, 15.4, 30, { y: 0.35, solid: false }); k.put('furn/pillow_B', -19, 14, 80, { y: 0.35, solid: false });
  for (let i = 0; i < 5; i++) { k.put(i % 2 ? 'proto/Barrel_B' : 'proto/Barrel_C', -23.4, 8 + i * 1.15); k.put('proto/Barrel_A', -19 + i * 1.15, 19.3, 0, { explosive: i < 2, tint: i < 2 ? 0xff6655 : undefined }); }
  for (const [x, z] of [[-6, -2], [22.5, 2.8]]) k.put('proto/Barrel_C', x, z, 0, { explosive: true, tint: 0xff6655 });
  k.put('dun/barrel_small_stack', -23, 18.6, 90); k.put('dun/barrel_large', -7, 11.5); k.put('dun/box_stacked', -22, -6.5, 0, { s: 0.8, prop: false });
  k.scatter(['dun/barrel_small', 'med/barrel', 'proto/Can_A', 'proto/Can_B', 'med/bucket_empty', 'med/crate_B_small', 'furn/chair_stool'], 7, { x0: -8.6, z0: 6, x1: -5, z1: 19 }, { gap: 0.6 });

  // Hàng xếp ngăn nắp dọc tường
  for (let i = 0; i < 7; i++) k.put(i % 2 ? 'proto/Box_A' : 'proto/Box_B', -23.4, -11 + i * 0.8, 90);
  for (let i = 0; i < 5; i++) k.put(i % 2 ? 'med/crate_B_small' : 'med/crate_A_small', -3 + i * 0.85, -19.4);
  for (let i = 0; i < 5; i++) k.put(i % 2 ? 'med/sack' : 'proto/Can_B', 23.6, 13 + i * 0.9);
  for (let i = 0; i < 4; i++) k.put('proto/Box_C', 7 + i * 1.1, 19.5);

  for (let i = 0; i < 3; i++) { const p = k.put('med/crate_B_big', 4.6 + i * 1.2, -18.6); if (i !== 1) k.on(p, 'proto/Box_A'); k.put('proto/Barrel_B', -23.4 + i * 1.1, -19.3); }

  // Đèn + tương tác
  for (const [x, z, c, g] of [[-15, -7, 0xbfe0ff, 'ke'], [14, -12, 0xffd0c0, 'ban'], [15, 11, 0xffe29a, 'ben'], [-14, 12, 0xb8ffd0, 'bong']] as const) k.light(x, 4, z, c, 8, 13, { group: g });
  k.use({ kind: 'light', x: -5.6, z: -7, y: 1.2, label: 'Đèn khu kệ', group: 'ke', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 5.6, z: -9, y: 1.2, label: 'Đèn trường bắn', group: 'ban', init: 1, sound: 'switch' });
  k.use({ kind: 'light', x: 5.6, z: 9, y: 1.2, label: 'Đèn bến hàng', group: 'ben', init: 1, sound: 'switch' });
  k.use({ kind: 'sound', x: 19, z: -4.4, y: 0.9, label: 'Gọi điện thoại', sound: 'phone', autoOff: 8 });
  k.use({ kind: 'sound', x: 17.4, z: 17, y: 1.2, label: 'Bấm còi xe tải', sound: 'horn', reach: 3.4 });
  k.use({ kind: 'toggle', x: -7.6, z: 6, y: 1, label: 'Chạy máy trộn', sound: 'blender', autoOff: 10, fx: { kind: 'confetti', dx: -3, dy: 1, dz: 5 } });
  k.use({ kind: 'heal', x: 23, z: -3.6, y: 1, label: 'Hộp sơ cứu', sound: 'heal', cooldown: 25, reach: 3 });
  k.block({ x: -7.6, z: 6, w: 0.8, h: 1, d: 0.8, color: RED, mat: 'metal' });
  // Kho khoá: lưới chắn + cổng, mở bằng cần gạt
  k.block({ x: 15.4, z: 19, w: 0.3, h: 1.1, d: 2, color: STEEL, mat: 'metal' });
  const g = k.door('proto/Door_A', 5, 6, 0, { label: 'Cổng trượt', motion: 'slide', sound: 'gate' });
  for (const x of [3.95, 6.05]) k.block({ x, z: 6, w: 0.4, h: 3, d: 0.4, color: YEL, mat: 'metal' });
  k.block({ x: 9, z: 6, w: 5.6, h: 1.1, d: 0.25, color: STEEL, mat: 'metal' }); paint(9, 6, 5.6, 0.3, YEL, 1.1);
  k.use({ kind: 'lever', x: 6.8, z: 5.2, y: 1, label: 'Gạt cần cổng', targets: [g], sound: 'lever' });

  k.mover({ m: 'proto/Pallet_Small', path: [[-2.4, -13], [2.4, -13], [2.4, 12], [-2.4, 12]], speed: 4.5, knock: 12, dmg: 8, sound: 'engine' });
  k.mover({ m: 'proto/Barrel_C', s: 1.2, path: [[-22, 7], [-9, 7]], loop: false, speed: 4, knock: 10, dmg: 5 });
  return k.build();
}
export const entry: MapEntry = { id: 'warehouse', name: 'Nhà kho', desc: 'Kho huấn luyện: kệ cao, băng chuyền, trường bắn và hố bóng', icon: 'box', color: '#E0A030', build };
