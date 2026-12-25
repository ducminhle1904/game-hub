// Tra cứu 801 model: kích thước, hình va chạm, có được giả dạng không, máu.
import raw from '@hub/assets/kaykit.json' with { type: 'json' };
import hits from './hitboxes.json' with { type: 'json' };
import { HUMAN } from './config.ts';
import { viName } from './labels.ts';

export interface ModelInfo { /** kích thước w,h,d (m) */ s: [number, number, number]; /** tam giác */ t: number }
export const CATALOG = raw as unknown as Record<string, ModelInfo>;
export const sizeOf = (id: string): [number, number, number] => {
  const c = CATALOG[id];
  if (!c) throw new Error(`Không có model "${id}" trong catalog`);
  return c.s;
};

/** Hộp va chạm cục bộ: tâm (x,z), từ y0 tới y1, nửa cạnh hx,hz. ramp = cầu thang, bậc thấp ở mặt trước (+z), cao dần về -z. */
export interface Shape { x: number; z: number; y0: number; y1: number; hx: number; hz: number; ramp?: boolean }
const box = (w: number, h: number, d: number, y0 = 0, x = 0, z = 0): Shape => ({ x, z, y0, y1: y0 + h, hx: w / 2, hz: d / 2 });

const NO_COLLIDE = /rug_|path_|^\w+\/floor_(dirt|tile|wood|kitchen)|Floor|road_|banner|hex_|cloud|waterlily|waterplant|building_dirt|building_grain|coin$|key|bone_|arrow|food_ingredient_.*(slice|rings|pieces)|pictureframe_(large|medium|small)|^city\/base$|med\/tree.*_cut$/;
const TREE = /tree_|trees_/;
const POLE = /streetlight|trafficlight|lamp_standing|med\/flag|torch|post(_|$)|^dun\/candle|hall\/candle|windturbine/;
const TABLE = /table_|kitchentable/;
const DOORWAY = /wall_doorway(_scaffold)?$|Wall_Doorway$|wall_open_scaffold|Primitive_Doorway/;

/** Các hộp trúng đạn khít hình [x0,y0,z0,x1,y1,z1], gốc ở tâm đáy (sinh bằng tools/build-hitboxes.mjs). */
export const hitBoxesOf = (id: string): number[][] | undefined => (hits as unknown as Record<string, number[][]>)[id];

const cache = new Map<string, Shape[]>();
export function shapesOf(id: string): Shape[] {
  let r = cache.get(id);
  if (!r) cache.set(id, (r = makeShapes(id)));
  return r;
}
function makeShapes(id: string): Shape[] {
  const [w, h, d] = sizeOf(id);
  if (NO_COLLIDE.test(id)) return [];
  if (TREE.test(id)) return [box(Math.min(0.9, w * 0.22), h * 0.8, Math.min(0.9, d * 0.22))];
  if (POLE.test(id)) return [box(Math.min(w, 0.5), h, Math.min(d, 0.5))];
  if (/table_low/.test(id)) return [box(w, h, d)];
  if (TABLE.test(id)) { const top = id.includes('proto/table_medium') && !id.includes('long') ? 0.8 : 1; return [box(w, 0.22, d, top - 0.22), box(0.3, top - 0.22, 0.3)]; }
  if (/chair_|\/chair$/.test(id) && !id.includes('stool')) return [box(w * 0.9, h * 0.45, d * 0.9)];
  if (/stairs/.test(id) && !/landing/.test(id)) return [{ x: 0, z: 0, y0: 0, y1: h * (h > 5 ? 0.8 : 1), hx: w / 2, hz: d / 2, ramp: true }];
  if (DOORWAY.test(id)) { const gap = 1.9, j = (w - gap) / 2; return [box(j, h, d, 0, -(gap + j) / 2), box(j, h, d, 0, (gap + j) / 2), box(gap, h - 2.9, d, 2.9)]; }
  if (/hall\/arch/.test(id)) return [box(0.8, h, d, 0, -w / 2 + 0.4), box(0.8, h, d, 0, w / 2 - 0.4)];
  if (/fence_gate/.test(id)) return [box(0.9, h, d, 0, -w / 2 + 0.45), box(0.9, h, d, 0, w / 2 - 0.45)];
  if (/_gate$|gated/.test(id) && /med\//.test(id)) return [box(w * 0.3, h, d, 0, -w * 0.35), box(w * 0.3, h, d, 0, w * 0.35)];
  if (/building_/.test(id)) return [box(w * 0.86, h * 0.9, d * 0.86)];
  return [box(w * 0.96, h, d * 0.96)];
}

const NOT_PROP = /wall|floor|Floor|door|Door|pillar|Pillar|column|road|building|terrain|hex_|mountain|hill|cloud|tunnel|tree|stairs|rubble|barrier|fence|arch|crypt|rug_|path_|banner|basemodule|landingpad|roofmodule|cargodepot|structure|drill|cabinet_corner|kitchencabinet|extractorhood|shelf_|pictureframe_(large|medium|small)|Primitive|Cube_|foundation|windturbine|base$|watertower|streetlight|trafficlight|waterlily|post|sword_shield|torch_mounted|keyring_hanging|towelrail|lantern_hanging|Skeleton_Arrow|^gear\/arrow$|slice|rings/;
export function canBeProp(id: string): boolean {
  if (NOT_PROP.test(id)) return false;
  const [w, h, d] = sizeOf(id);
  const m = Math.max(w, h, d);
  return m >= 0.35 && m <= 5 && w * h * d >= 0.02 && h <= 3.4;
}
/** Vỡ khi bị bắn. */
export const FRAGILE = /bottle|jar_|plate|bowl|pumpkin|crate|box_|Box_|cactus|lamp_table|keg|barrel|Barrel|pot_|trash|candle|dishrack|target|cargo_[AB]$|ketchup|mustard|bucket|sack|skull|gravemarker|menu|stool/;
/** Vật cao cần khoét mờ khi che người chơi. */
export const isOccluder = (id: string): boolean => sizeOf(id)[1] >= 2.3;

export function hpOf(id: string): number {
  const [w, h, d] = sizeOf(id);
  return Math.round(Math.min(220, Math.max(35, 30 + 45 * w * h * d)));
}
/** Trụ va chạm khi di chuyển. */
export function bodyOf(disguise: string | null): { radius: number; height: number } {
  if (!disguise) return HUMAN;
  const [w, h, d] = sizeOf(disguise);
  return { radius: Math.min(1, Math.max(0.18, (w + d) * 0.22)), height: Math.max(0.25, h) };
}
export const packOf = (id: string): string => id.slice(0, id.indexOf('/'));
/** Tên hiển thị tiếng Việt; chưa dịch thì lấy tên file cho dễ đọc. */
export const labelOf = (id: string): string => { const n = id.slice(id.indexOf('/') + 1); return viName(n) || n.replace(/_/g, ' '); };
