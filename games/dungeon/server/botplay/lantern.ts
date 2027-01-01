// Bot chơi Đường Rước Đèn: phá bóng ở cổng, châm và treo đèn, đánh quanh đèn, xếp bóng in cửa. Trả true là đã lo xong lượt này.
import { USE_RANGE } from '../../shared/config.ts';
import { shadowSolution } from '../../shared/lantern.ts';
import { BTN } from '../../shared/types.ts';
import type { V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
export function play(b: Bot): boolean {
  const g = b.g, p = b.p, lamp = g.lamp;
  // có người gục thì trả về cho phần cứu thường
  if (!lamp || p.life !== 'up' || g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const o = [...g.objs.values()].find((q) => q.kind === 'lantern')!, team = b.team(), carrying = p.carry === o.id;
  const room = g.active, gate = g.floor.rooms[0];
  if (b.dodge()) return true;
  const use = (at: V2, stop = USE_RANGE - 0.1) => { if (b.go(at.x, at.z, stop)) { b.face(at.x, at.z); b.tap(BTN.USE); } };
  // đèn tắt: người gần nhất chạy lại châm
  if (lamp.r === 0 && o.st !== 1 && dist(p.m, o) < 9 && !team.some((q) => dist(q.m, o) < dist(p.m, o))) { use(o); return true; }
  if (!g.done.has(gate.id)) {
    const shade = [...g.foes.values()].find((f) => f.kind === 'shade');
    if (!shade) return true;
    if (team[0] === p && carrying) { if (b.go(shade.x, shade.z, 3.5)) b.tap(BTN.USE); }
    else if (team[0] === p && dist(o, shade) > 5.5) use(o);
    else b.fight(gate);
    return true;
  }
  if (carrying && !room) { b.tap(BTN.USE); return true; }
  if (!room) return false;
  const z = room.puzzle;
  if (z?.kind === 'shadow') {
    const sol = shadowSolution(g.floor, z), placed = o.st !== 1 && dist(o, sol.lamp) < 0.6;
    const carrier = team[0], stander = team[1] ?? carrier;
    if (p === carrier && !placed) {
      if (!carrying) use(o, 1.4);
      // đặt xuống thì đèn nằm trước mặt chừng 1 m
      else if (b.go(sol.lamp.x, sol.lamp.z + 1, 0.12)) { b.face(sol.lamp.x, sol.lamp.z); b.tap(BTN.USE); }
    } else if (p === stander && placed) b.go(sol.stand.x, sol.stand.z, 0.15);
    else b.go(sol.lamp.x, sol.lamp.z + 4 + team.indexOf(p), 0.5);
    return true;
  }
  // phòng đánh: không còn con nào trong sáng thì người đứng đầu khiêng đèn tới con đứng trong tối; có con để đánh thì đặt đèn xuống (sát cột thì tự treo)
  // nhấc đèn đi soi khi mọi con đều trong tối, và khiêng tới khi có con đứng hẳn trong sáng: hai ngưỡng khác nhau để khỏi nhấc lên đặt xuống ở mép sáng
  const foes = [...g.foes.values()].filter((f) => !f.dead && f.spawn <= g.now);
  const lit = foes.some((f) => !f.immune && (!carrying || f.kind === 'moth' || dist(f, o) < lamp.r - 1.5 || !g.world.los(p.m, f)));
  const hunt = !lit && foes.length ? foes.reduce((a, c) => (dist(c, o) < dist(a, o) ? c : a)) : null;
  if (carrying) {
    if (hunt && dist(p.m, hunt) > 4) b.go(hunt.x, hunt.z, 4);
    else b.tap(BTN.USE); // đặt luôn, sát cột thì server tự treo: đi tìm cột dễ làm con đang soi tối lại
    return true;
  }
  if (team[0] === p && hunt && lamp.r > 0) { use(o); return true; }
  // cột đá chắn giữa thì đi vòng cho thấy mặt, phần đánh chung chỉ đứng chờ
  const f = lit ? b.pickFoe() : null;
  if (f && !g.world.los(p.m, f)) { b.go(f.x, f.z, 0.5); return true; }
  if (lit) return false;
  // quái còn đứng cả trong tối: đợi trong quầng sáng
  b.go(o.x, o.z, 2.5);
  return true;
}
