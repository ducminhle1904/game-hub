// Lưu và nạp. Thế giới là dữ liệu trần nên chỉ cần đổi Map sang mảng; bảng đường đi thì tính lại.
import type { Person, Rel, World } from './types.ts';
import { reroute } from './city.ts';
export const pack = (w: World): string => JSON.stringify({ ...w, trips: [...w.trips], incs: [...w.incs], people: w.people.map((p) => ({ ...p, rel: [...p.rel] })), map: { ...w.map, dist: 0, next: 0 } });
export const unpack = (s: string): World => {
  const o = JSON.parse(s), n = o.map.nodes.length;
  o.trips = new Map(o.trips); o.incs = new Map(o.incs); for (const p of o.people as (Person & { rel: unknown })[]) p.rel = new Map(p.rel as unknown as [number, Rel][]);
  o.map.dist = new Float64Array(n * n); o.map.next = new Int16Array(n * n); reroute(o.map); return relink(o as World);
};
/** JSON chép đôi những vật đang được trỏ tới từ hai chỗ (buổi nhậu vừa là việc đang làm vừa là buổi gần nhất): nối lại */
const relink = (w: World): World => { for (const p of w.people) if (p.sess && p.booze && p.sess.act === 'drink' && p.sess.t === p.booze.t && p.sess.at === p.booze.at) p.sess = p.booze; return w; };
