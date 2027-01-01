// Vòng chạy: lấy việc sớm nhất trong hàng đợi, đặt đồng hồ, làm. Gọi `run` tới giờ nào cũng được, chia nhỏ bao nhiêu lần cũng ra cùng lịch sử.
import type { World } from './types.ts';
import { YEAR } from './types.ts';
import { canon } from './frame.ts';
import { pop, type Job } from './queue.ts';
import { KIND_NO } from './kinds.ts';
import { actEnd, carry, tripEnd } from './life.ts';
import { crash } from './crash.ts';
import { burn, pull, rebuild, rescueTrapped, save } from './fire.ts';
import { release } from './crime.ts';
import { birth, birthday, collapse, turnSick, unSick, wardEnd, well } from './health.ts';
import { cityDay, maim, orgDay } from './money.ts';
import { bleed, fixed, look, unitStep } from './rescue.ts';
import { wed } from './social.ts';
import { J, living } from './world.ts';
import { bury, contest } from './warm.ts';
import { inquire } from './crime.ts';
import { gathered } from './daily.ts';

/** việc làm thêm mỗi cuối năm (chụp ảnh, cắt sổ). Không được đổi trạng thái sống */
export const onYear = new WeakMap<World, (w: World) => void>();
const job: Job = { t: 0, k: 0, a: 0, b: 0 };
export const run = (w: World, until: number): number => {
  let n = 0;
  for (;;) {
    // cuối năm là một mốc của thế giới: làm tròn trạng thái ở đúng giây đó, dù người gọi chia nhỏ `run` thế nào
    if (w.yearEnd <= until && !(w.q.t[0] <= w.yearEnd)) { w.t = w.yearEnd; w.yearEnd += YEAR; canon(w); onYear.get(w)?.(w); continue; }
    if (!w.q.t.length || w.q.t[0] > until) break;
    pop(w.q, job); w.t = job.t; step(w, job.k, job.a, job.b); n++;
  }
  w.t = Math.max(w.t, until);
  return n;
};
const step = (w: World, k: number, a: number, b: number): void => {
  const p = w.people[a];
  switch (k) {
    case J.act: if (p.tok === b && living(p) && p.at >= 0) actEnd(w, p); break;
    case J.trip: tripEnd(w, a); break;
    case J.bday: birthday(w, p); break;
    case J.org: orgDay(w, w.orgs[a]); break;
    case J.city: cityDay(w); inquire(w); break;
    case J.birth: birth(w, p); break;
    case J.wed: wed(w, p, w.people[b]); break;
    case J.collapse: collapse(w, p); break;
    case J.bleed: bleed(w, p, b); break;
    case J.found: { const i = w.incs.get(a); if (i) look(w, i); break; }
    case J.unit: { const u = w.units[a]; if (b >= 0 || u.state === 'work') unitStep(w, u, b); break; }
    case J.save: save(w, p, b); break;
    // số âm: cả đội vừa dìu người ra tới cửa, vào lượt nữa
    case J.pull: { const u = w.units[a]; if (b >= 0) pull(w, u, b); else { const i = w.incs.get(-1 - b); if (i && u.inc === i.id && u.state === 'work') rescueTrapped(w, i, u); } break; }
    case J.fire: { const i = w.incs.get(a); if (i) burn(w, i); break; }
    case J.sick: if (b >= 0) turnSick(w, p, b); else unSick(w, p, -b - 1); break;
    case J.well: well(w, p, b); break;
    case J.carry: carry(w, p, b); break;
    case J.ward: if (p.tok === b && p.act === 'patient') wardEnd(w, p); break;
    case J.free: release(w, p); break;
    case J.crash: crash(w, a); break;
    case J.maim: if (p.tok === b && living(p) && p.org >= 0 && p.at === w.orgs[p.org].at) maim(w, p); break;
    case J.car: fixed(w, a); break;
    case J.bury: bury(w, a, b); break;
    case J.contest: contest(w, a); break;
    case J.meet: gathered(w); break;
    case J.rebuild: rebuild(w, w.places[a]); break;
  }
};
/** mã băm của toàn bộ sổ sự kiện và trạng thái: hai ván giống nhau tới từng giây thì mới bằng nhau */
export const digest = (w: World): string => {
  let a = 0x811c9dc5, b = 0x1b873593;
  const f = (x: number) => { const i = Math.round(x * 100) | 0; a = Math.imul(a ^ i, 0x01000193); b = Math.imul(b ^ i ^ (a >>> 11), 0x85ebca6b); b ^= b >>> 13; };
  for (const e of w.log) { if (!e) continue; f(e.id); f(e.t); f(KIND_NO[e.k]); f(e.at); f(e.x); for (const x of e.who) f(x); for (const x of e.by) f(x); }
  for (const i of w.alive) { const p = w.people[i]; f(p.at); f(p.stress); f(p.need.food); f(p.need.rest); f(p.rel.size); f(p.te); f(p.addict); f(p.step ? p.step.t1 : 0); }
  for (const h of w.hhs) f(h.money); f(w.q.t.length); f(w.town.cash);
  for (const s of w.steps) { f(s.at); f(s.ev); for (const c of JSON.stringify(s.step)) f(c.charCodeAt(0)); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
};
