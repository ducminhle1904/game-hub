// Bày đồ dọc tường: mỗi đoạn tường một cụm nhỏ kể chuyện hầm mộ. Đồ chỉ lấn tối đa 2 m nên lối giữa luôn thông.
import { CANDLE, TORCH } from './kit.ts';
import type { Kit, Room, Slot } from './kit.ts';

const DEG = 180 / Math.PI;
/** Đặt theo toạ độ của đoạn tường: t dọc tường, d lùi vào phòng. rot cộng thêm vào hướng nhìn vào phòng. */
function at(k: Kit, s: Slot) {
  const yaw = Math.atan2(s.nx, s.nz) * DEG;
  const x = (t: number, d: number) => s.x + s.nz * t + s.nx * d, z = (t: number, d: number) => s.z - s.nx * t + s.nz * d;
  return {
    put(m: string, t: number, d: number, o: { y?: number; s?: number; rot?: number; solid?: boolean; wall?: boolean } = {}) {
      k.prop(m, x(t, d), z(t, d), yaw + (o.rot ?? 0), o);
    },
    light(t: number, d: number, y: number, color: number, power: number, range: number) { k.light(x(t, d), y, z(t, d), color, power, range); },
  };
}
type Cluster = (k: Kit, p: ReturnType<typeof at>) => void;

const torch: Cluster = (_k, p) => { p.put('dun/torch_mounted', 0, 0.3, { y: 1.7, s: 1.2, wall: true }); p.light(0, 0.9, 2.9, TORCH, 6.5, 12); };
const BANNERS = ['dun/banner_patternA_red', 'dun/banner_patternB_blue', 'dun/banner_shield_red', 'dun/banner_thin_blue', 'dun/banner_patternC_green', 'dun/banner_red'];
const CLUSTERS: Record<string, Cluster> = {
  banner: (k, p) => { p.put(k.pick(BANNERS), 0, 0.17, { y: 0.65, wall: true }); p.put('dun/candle_triple', -1.3, 0.35); p.put('dun/candle_thin', 1.35, 0.3); },
  coffin: (k, p) => {
    p.put(k.rand() < 0.5 ? 'hall/coffin_decorated' : 'hall/coffin', 0, 0.95, { s: 0.85, rot: 90, solid: true });
    p.put('hall/candle_melted', -1.65, 0.35); p.put('hall/skull', 1.6, 0.6, { s: 0.55, rot: k.range(-40, 40) });
  },
  graves: (k, p) => {
    for (const t of [-1.05, 1.05]) p.put(k.pick(['hall/gravestone', 'hall/gravemarker_A', 'hall/gravemarker_B']), t, 0.4, { rot: k.range(-8, 8), solid: true });
    p.put('hall/candle_triple', 0, 0.5); p.put('hall/bone_A', 0.3, 1.2, { rot: k.range(0, 360) }); p.light(0, 0.9, 1.3, CANDLE, 2, 5.5);
  },
  crates: (k, p) => {
    p.put('dun/box_stacked', -0.6, 0.95, { s: 0.55, solid: true });
    p.put('dun/box_small', 0.95, 0.6, { rot: k.range(-15, 15), solid: true }); p.put('dun/bottle_A_green', 0.95, 0.6, { y: 1, s: 0.8 });
  },
  barrels: (k, p) => {
    p.put('dun/barrel_large', -0.95, 0.9, { s: 0.9, solid: true }); p.put('dun/barrel_small_stack', 0.85, 0.55, { solid: true });
    if (k.rand() < 0.5) p.put('dun/keg', 0.3, 1.5, { s: 0.6, rot: 90 });
  },
  bones: (k, p) => {
    p.put('hall/ribcage', k.range(-0.8, 0.8), 0.7, { rot: k.range(-60, 60) });
    for (let i = 0; i < 4; i++) p.put(k.pick(['hall/bone_A', 'hall/bone_B', 'hall/bone_C']), k.range(-1.6, 1.6), k.range(0.25, 1.5), { rot: k.range(0, 360) });
    p.put('hall/skull', k.range(-1.4, 1.4), k.range(0.4, 1.1), { s: 0.55, rot: k.range(-90, 90) });
    p.put('bone/Skeleton_Blade', 1.5, 0.25, { rot: 90 });
  },
  shrine: (_k, p) => { p.put('hall/shrine_candles', 0, 0.65, { solid: true }); p.put('hall/skull_candle', -1.25, 0.5, { s: 0.7 }); p.put('hall/candle_thin', 1.15, 0.35); p.light(0, 1.2, 2.1, CANDLE, 3, 7); },
  shelves: (k, p) => {
    p.put('dun/shelf_small_candles', -0.9, 0.27, { y: 1.5, wall: true }); p.put('dun/shelves', 0.95, 0.27, { y: 0.9, wall: true });
    p.put('dun/trunk_medium_A', -0.8, 0.55, { rot: k.range(-10, 10), solid: true }); p.put('dun/trunk_small_B', 0.6, 0.45, { rot: k.range(-30, 30) });
    p.light(-0.9, 0.9, 2.2, CANDLE, 2, 5.5);
  },
  books: (k, p) => {
    p.put('furn/cabinet_medium_decorated', -0.4, 0.55, { solid: true }); p.put('furn/shelf_B_large_decorated', -0.4, 0.27, { y: 2.1, wall: true });
    p.put('furn/book_set', 1.2, 0.5, { rot: k.range(-40, 40) }); p.put('furn/book_single', 1.5, 1.1, { rot: k.range(0, 360) });
  },
  table: (k, p) => {
    p.put('dun/table_medium_broken', -0.3, 1, { s: 0.85, rot: k.range(-12, 12), solid: true });
    p.put('furn/chair_A_wood', 1.3, 1, { rot: -90 + k.range(-30, 30) }); p.put('dun/plate_stack', -1.6, 0.5); p.put('gear/mug_empty', 1.4, 0.35);
  },
  rubble: (k, p) => { p.put('dun/rubble_half', 0, 0.55, { s: 0.45, rot: k.range(-10, 10), solid: true }); p.put('dun/floor_dirt_small_A', 0.2, 1.7, { y: -0.14, rot: k.range(0, 360) }); },
  arms: (_k, p) => {
    p.put('dun/sword_shield', 0, 0.2, { y: 1.8, wall: true }); p.put('bone/Skeleton_Shield_Large_A', -1.3, 0.45, { rot: 8 });
    p.put('bone/Skeleton_Axe', 1.2, 0.35, { rot: 12 }); p.put('dun/trunk_large_A', 0, 0.75, { solid: true });
  },
};
export const THEMES = {
  tomb: ['coffin', 'graves', 'bones', 'banner', 'coffin', 'rubble'],
  fight: ['bones', 'crates', 'barrels', 'coffin', 'rubble', 'arms', 'banner', 'table'],
  shrine: ['shrine', 'banner', 'shelves', 'books', 'graves', 'shrine'],
  camp: ['barrels', 'crates', 'table', 'shelves', 'books'],
  throne: ['banner', 'arms', 'bones', 'coffin', 'shrine', 'banner'],
  store: ['crates', 'barrels', 'shelves', 'books'],
} satisfies Record<string, (keyof typeof CLUSTERS)[]>;

/** Phòng tách riêng: tối, không đuốc, thưa đồ mộ, vài ngọn nến. */
export function gloom(k: Kit, r: Room, slots: Slot[]): void {
  const list = THEMES.tomb;
  let n = Math.floor(k.rand() * list.length);
  slots.forEach((s, i) => {
    if (s.used || i % 3) return;
    CLUSTERS[list[n++ % list.length]](k, at(k, s));
    if (i % 2 === 0) at(k, s).light(0, 0.9, 1.8, CANDLE, 2.5, 7);
  });
}

/** Đuốc cách đoạn, giữa hai đuốc là một cụm đồ. */
export function dress(k: Kit, r: Room, slots: Slot[], theme: keyof typeof THEMES): void {
  const list = THEMES[theme];
  let n = Math.floor(k.rand() * list.length);
  // xếp theo vòng quanh phòng để đuốc đều
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  slots.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
  slots.forEach((s, i) => {
    if (s.used) return;
    if (i % 2 === 0) torch(k, at(k, s));
    if (i % 2 === 1 || k.rand() < 0.45) CLUSTERS[list[n++ % list.length]](k, at(k, s));
  });
  // vụn xương rải sát tường và góc
  for (let i = 0; i < Math.round(((r.x1 - r.x0) * (r.z1 - r.z0)) / 45); i++) {
    const x = k.range(r.x0 + 2, r.x1 - 2), z = k.range(r.z0 + 2, r.z1 - 2);
    if (r.cut && Math.abs(x - cx) + Math.abs(z - cz) > (r.x1 - r.x0) * 0.62) continue;
    k.prop(k.pick(['hall/bone_A', 'hall/bone_B', 'hall/bone_C', 'bone/Skeleton_Arrow_Broken', 'bone/Skeleton_Arrow_Broken_Half']), x, z, k.range(0, 360), { y: -0.04, s: 0.8 });
  }
}
