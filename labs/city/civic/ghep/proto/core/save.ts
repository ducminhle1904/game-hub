// Lưu và nạp. Thế giới là dữ liệu trần nên chỉ cần đổi Map sang mảng. Bản đồ không lưu: sinh lại từ seed, phát lại các việc đã làm rồi tính lại bảng đường đi.
import type { Built, Person, Rel, World } from './types.ts';
import { fork, type Plan } from './plan.ts';
import { timetable } from './line.ts';
import { reroute } from './city.ts';
import { eraOf } from './world.ts';
export const pack = (w: World): string => JSON.stringify({ ...w, trips: [...w.trips], incs: [...w.incs], people: w.people.map((p) => ({ ...p, rel: [...p.rel] })), map: { blocked: w.map.blocked, onEdge: w.map.onEdge, lag: w.map.lag, held: w.map.held } });
export const unpack = (s: string, plan: Plan): World => {
  const o = JSON.parse(s);
  o.trips = new Map(o.trips); o.incs = new Map(o.incs); for (const p of o.people as (Person & { rel: unknown })[]) p.rel = new Map(p.rel as unknown as [number, Rel][]);
  o.map = { ...fork(plan, o.steps.map((s: Built) => s.step)), ...o.map }; reroute(o.map); timetable(o.map, o.S, eraOf(o as World)); return relink(o as World);
};
/** JSON chép đôi những vật đang được trỏ tới từ hai chỗ (buổi nhậu vừa là việc đang làm vừa là buổi gần nhất): nối lại */
const relink = (w: World): World => { for (const p of w.people) if (p.sess && p.booze && p.sess.act === 'drink' && p.sess.t === p.booze.t && p.sess.at === p.booze.at) p.sess = p.booze; return w; };
