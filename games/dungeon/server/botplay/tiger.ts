// Bot ở Hang Cọp: dồn vào Ma Trành đang chỉ tay, né như thường, và bỏ phiếu cho con cọp. Trả true là đã lo xong lượt này.
import { CLASSES, MOVE, TIGER } from '../../shared/config.ts';
import { trunkBox } from '../../shared/fell.ts';
import { BTN, EF } from '../../shared/types.ts';
import type { Fate, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';
import { Tranh } from '../tranh.ts';

/** đường của nhóm bot: theo tham số máy đo, không thì xen kẽ theo hạt */
export const wish = (b: Bot): Fate => b.vote ?? (b.g.seed % 2 ? 'saved' : 'slain');

/** Chỗ nấp gần nhất: phía bên kia cây đứng hay thân nằm so với cọp. */
function cover(b: Bot, king: Foe): V2 | null {
  const g = b.g, m = b.p.m;
  let best: V2 | null = null, near = 7;
  for (const d of g.floor.objs) {
    if (d.kind !== 'tree' || d.room !== king.room) continue;
    const o = g.obj(d.id);
    if (o.st !== 0 && o.st !== 3) continue;
    const c = o.st === 3 ? trunkBox(g.floor, o, o.v) : o, l = Math.hypot(c.x - king.x, c.z - king.z) || 1, to = { x: c.x + ((c.x - king.x) / l) * 1.5, z: c.z + ((c.z - king.z) / l) * 1.5 }, far = Math.hypot(to.x - m.x, to.z - m.z);
    if (far < near && l > 3 && g.world.free(to.x, to.z, MOVE.radius)) { near = far; best = to; }
  }
  return best;
}

export function play(b: Bot): boolean {
  const g = b.g, p = b.p;
  if (g.active?.boss !== 'tiger' || p.life !== 'up') return false;
  const foes = [...g.foes.values()], king = foes.find((f) => f.kind === 'tiger');
  if (king && (king.ai.efx ?? 0) & EF.FELLED) {
    const kind = wish(b) === 'saved' ? 'bone' : 'blade', o = [...g.objs.values()].find((q) => q.kind === kind && q.st === 0);
    if (!o) return true;
    if (b.go(o.x, o.z, TIGER.vote.reach - 0.7)) { b.face(o.x, o.z); b.out.b |= BTN.USE; }
    return true;
  }
  // biết nấp: lúc cọp còn rình hay gầm gừ thì đứng khuất sau cây, vẫn đánh với qua được thì đánh
  if (b.hide && king && !(king.leap && g.now < king.leap.t1) && king.stun <= g.now && Math.hypot(king.x - p.m.x, king.z - p.m.z) > 5.5 && king.ai.state === 'idle') {
    const at = cover(b, king);
    if (at) {
      if (b.dodge()) return true;
      b.go(at.x, at.z, 0.3); b.face(king.x, king.z);
      if (!CLASSES[p.cls].melee && g.world.los(p.m, king)) b.out.b |= BTN.A;
      return true;
    }
  }
  // thấy dải sáng thì người đánh xa, hoặc người ở gần, quay sang ngắt
  const guide = foes.find((f) => f.kind === 'tranh' && !f.dead && Tranh.pointing(f));
  if (!guide || b.dodge()) return !!guide;
  const d = Math.hypot(guide.x - p.m.x, guide.z - p.m.z), melee = !!CLASSES[p.cls].melee, reach = melee ? 2.2 : 11;
  if (melee && d > 9) return false;
  if (d > reach || !g.world.los(p.m, guide)) b.go(guide.x, guide.z, reach);
  b.face(guide.x, guide.z);
  if (d <= reach + 0.5) b.out.b |= BTN.A;
  return true;
}
