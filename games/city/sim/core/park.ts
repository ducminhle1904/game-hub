// Chỗ đậu xe. Xe sắp tới nơi nào thì giữ trước ô trống gần nơi đó nhất, tính theo đường đi bộ. Một lượt lái xe vì vậy là ba chuyến nối nhau: theo vỉa hè ra xe, lái từ ô này tới ô kia, rồi đi bộ vào cửa.
// Quanh đó hết ô thì xe vào sân: `bay` là -1, người lên xuống xe ngay trước cửa.
import type { Bay, Place, Trip, World } from './types.ts';
import { metres } from './city.ts';
import { trace } from './world.ts';

/** đi bộ từ xe vào cửa nhiều nhất bấy nhiêu mét */
const FAR = 100;
/** các ô quanh một nơi, gần trước. Bản đồ không đổi nên nhớ lại được */
const ROUND = new WeakMap<World, Map<number, [id: number, d: number][]>>();
const round = (w: World, pl: Place): [id: number, d: number][] => {
  let c = ROUND.get(w); if (!c) ROUND.set(w, (c = new Map())); let l = c.get(pl.id);
  if (!l) c.set(pl.id, (l = [...w.map.bays.values()].map((b): [number, number] => [b.id, metres(w.map, pl, b)]).filter((x) => x[1] < FAR).sort((a, b) => a[1] - b[1] || a[0] - b[0]))); return l;
};
/** ước số mét từ ô đậu vào cửa một nơi, khi chưa biết ô nào còn trống */
export const parkM = (w: World, pl: Place): number => { const l = round(w, pl); return l.length ? l[Math.min(2, l.length - 1)][1] : 0; };
export const bayOf = (w: World, car: number): Bay | undefined => w.map.bays.get(w.cars[car].bay);
/** giữ ô cho xe ở nơi sắp tới, trả ô đang đậu. Rời hẳn thành phố thì không tìm chỗ đậu */
export const keep = (w: World, car: number, to: number, trip = -1, gone = false): void => {
  const c = w.cars[car], used = new Set<number>(); for (const x of w.cars) if (x.cond > 0 && x !== c) used.add(x.bay);
  c.bay = (gone ? undefined : round(w, w.places[to]).find(([id]) => !used.has(id)))?.[0] ?? -1; trace(w, 'car', car, c.bay, trip);
};
/** đặt xe xuống một nơi mà không lái tới: xe mới mua, xe kéo về, xe đẩy vào lề */
export const putCar = (w: World, car: number, to: number): void => { const c = w.cars[car]; c.at = to; w.places[to].car.push(car); keep(w, car, to); };
/** đang ra xe thì có chuyện, không lái nữa: xe vẫn đậu ở ô cũ */
export const leaveCar = (w: World, t: Trip): void => { if (t.then < 0) return; const c = w.cars[t.then]; c.trip = -1; c.at = t.from; w.places[t.from].car.push(c.id); t.then = -1; };
