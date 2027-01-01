// Bot đánh Kẻ Dắt Hồn chỉ bằng thứ thấy trên màn hình: mang đèn tới hắn rồi đặt, chia bóng thì soi từng hình tìm cái có vệt bóng. Trả true là đã lo xong lượt này.
import { CLASSES, USE_RANGE } from '../../shared/config.ts';
import { BTN, EF } from '../../shared/types.ts';
import type { V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** đang soi tới hình thứ mấy */ const turn = new WeakMap<Bot, number>();
export function play(b: Bot): boolean {
  const g = b.g, p = b.p, lamp = g.lamp;
  if (!lamp || p.life !== 'up' || !g.active || g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const figures = [...g.foes.values()].filter((f) => f.kind === 'keeper' && !f.dead && f.spawn <= g.now);
  if (!figures.length) return false;
  if (b.dodge()) return true;
  const o = [...g.objs.values()].find((q) => q.kind === 'lantern')!, team = b.team(), carrying = p.carry === o.id;
  // trị liệu giữ đèn trước, còn lại là người đứng đầu: người đánh mạnh rảnh tay
  const porter = team.find((q) => q.carry === o.id) ?? team.find((q) => CLASSES[q.cls].tie) ?? team[0];
  const use = (at: V2) => { if (b.go(at.x, at.z, USE_RANGE - 0.4)) { b.face(at.x, at.z); b.tap(BTN.USE); } };
  if (lamp.r === 0 && o.st !== 1 && p === porter) { use(o); return true; }
  const split = figures.length > 1, shown = figures.find((f) => f.ai.efx && f.ai.efx & EF.SHADOW);
  // đang chia bóng thì người khiêng soi lần lượt từng hình theo vòng quanh phòng, soi tới mà không có bóng thì sang hình kế
  const r = g.active, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const round = [...figures].sort((a, c) => Math.atan2(a.x - cx, a.z - cz) - Math.atan2(c.x - cx, c.z - cz));
  let i = turn.get(b) ?? 0;
  if (split && !shown && carrying && dist(o, round[i % round.length]) < 4) turn.set(b, ++i);
  const target: Foe = !split ? figures[0] : shown ?? round[i % round.length];
  const d = dist(o, target);
  if (p === porter) {
    if (carrying) {
      // đủ gần thì đặt xuống cho rảnh tay; một mình thì đây cũng là mồi
      if (dist(p.m, target) > 4.5) b.go(target.x, target.z, 4.5); else if (!split || shown) b.tap(BTN.USE); else b.go(target.x, target.z, 3.5);
      return true;
    }
    if (lamp.r > 0 && (split ? !shown : d > 6.5)) { use(o); return true; }
  }
  const attack = (f: Foe) => {
    const melee = !!CLASSES[p.cls].melee, m = p.m, gap = dist(m, f);
    const keep = melee ? f.r + 1.2 : 7;
    if (gap > (melee ? f.r + 1.8 : 11)) b.go(f.x, f.z, keep);
    b.face(f.x, f.z);
    if (gap > (melee ? f.r + 2.3 : 14)) return;
    b.tap(BTN.A);
    if (CLASSES[p.cls].elem && p.el !== 'fire') b.tap(BTN.B);
    for (const s of ['r', 'q'] as const) if (!CLASSES[p.cls].tie && b.ready(s) && CLASSES[p.cls].skills[s].dmg > 0) { b.tap(s === 'r' ? BTN.R : BTN.Q); break; }
  };
  if (split) {
    // chỉ đánh hình có bóng; chưa thấy thì đứng đợi cạnh đèn
    if (shown) attack(shown); else b.go(o.x, o.z, 3);
    return true;
  }
  if (target.stun > g.now) { attack(target); return true; }
  return false;
}
