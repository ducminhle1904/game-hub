// Bot chơi: kẻ giả dạng, ảo giác, mất giác quan. Trả true là đã lo xong lượt này, bot.ts bỏ qua phần thường.
import { CLASSES, USE_RANGE } from '../../shared/config.ts';
import { SENSES } from '../../shared/tricks.ts';
import { BTN, PF } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';

/** nghi ngờ sau 2..5 giây thấy người về; số đòn bot phí vào ảo giác */
const DOUBT = 0.6, WASTE = 4;
interface Memo { fake: number; at: number; glass: boolean; dreams: number; waste: number }
const memos = new WeakMap<Bot, Memo>();
/** số 0..1 cố định theo cặp, không đụng ngẫu nhiên của game */
const dice = (a: number, b: number) => (((a * 2654435761) ^ (b * 40503)) >>> 7) % 1000 / 1000;

/** Bot không được thấy thứ người thật không thấy: con giả trông như đồng đội, mắt mù thì chỉ thấy gần. */
function wrap(b: Bot): Memo {
  let m = memos.get(b);
  if (m) return m;
  memos.set(b, (m = { fake: 0, at: 0, glass: false, dreams: 0, waste: 0 }));
  const pick = b.pickFoe.bind(b);
  b.pickFoe = () => {
    const g = b.g, p = b.p, blind = !!(p.fx & PF.BLIND);
    const hide: Foe[] = [...g.fakes.values()].filter((f) => !f.dead);
    if (blind) for (const f of g.foes.values()) if (!f.dead && Math.hypot(f.x - p.m.x, f.z - p.m.z) > SENSES.sight) hide.push(f);
    for (const f of hide) f.dead = true;
    const best = pick();
    for (const f of hide) f.dead = false;
    return best;
  };
  return m;
}

function attack(b: Bot, f: Foe): void {
  const p = b.p, d = Math.hypot(f.x - p.m.x, f.z - p.m.z), reach = CLASSES[p.cls].melee ? 2.2 : (CLASSES[p.cls].skills.a.range ?? 10) * 0.6;
  if (d > reach || !b.g.world.los(p.m, f)) b.go(f.x, f.z, reach);
  b.face(f.x, f.z);
  if (d <= reach + 0.5) b.tap(BTN.A);
}

export function play(b: Bot): boolean {
  const m = wrap(b), g = b.g, p = b.p;
  if (!p.active) return false;
  for (const [id, f] of g.fakes) {
    if (id === p.id || f.dead) continue;
    if (m.fake !== f.id) { m.fake = f.id; m.at = dice(f.id, p.id) < DOUBT ? g.now + 2 + dice(p.id, f.id) * 3 : Infinity; m.glass = dice(f.id + 7, p.id) < 0.5; }
    if (g.now < m.at) continue;
    if (b.dodge()) return true;
    const glass = [...g.objs.values()].find((o) => o.kind === 'glass' && o.st === 1 && o.v === id);
    if (m.glass && glass) { if (b.go(glass.x, glass.z, USE_RANGE - 0.4)) b['out'].b |= BTN.USE; } else attack(b, f);
    return true;
  }
  const dreams = g.dreams.get(p.id);
  if (!dreams) { m.waste = 0; return false; }
  const f = dreams[0];
  if (!f || m.waste >= WASTE || Math.hypot(f.x - p.m.x, f.z - p.m.z) > 6) return false;
  if (b.dodge()) return true;
  if (g.now >= p.cd.a) m.waste++;
  attack(b, f);
  return true;
}
