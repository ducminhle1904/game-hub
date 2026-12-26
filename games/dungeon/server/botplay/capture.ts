// Bot chơi: Bịt Mắt, quan tài, hầm nến. Trả true là đã lo xong lượt này, bot.ts bỏ qua phần thường.
import { USE_RANGE } from '../../shared/config.ts';
import { BLIND } from '../../shared/tricks.ts';
import { BTN } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import { Capture } from '../tricks/capture.ts';
import { Coffin } from '../tricks/coffin.ts';
import { Crypt } from '../tricks/crypt.ts';

/** tỉ lệ nhớ đúng cổng */
const RECALL = 0.8;
const picks = new WeakMap<Bot, { round: number; gate: number }>();

export function play(b: Bot): boolean {
  const p = b.p, g = b.g;
  if (p.life !== 'up') return false;
  if (p.mind.hold === 'coffin') { b.tap(BTN.A); return true; }
  if (p.mind.hold) return true;
  const list = g.parts.list;
  if (p.realm) {
    const capture = list.find((x) => x instanceof Capture) as Capture | undefined;
    const crypt = list.find((x) => x instanceof Crypt) as Crypt | undefined;
    if (capture?.victim === p) cell(b, capture);
    else if (crypt?.victim === p) candles(b);
    else return false;
    return true;
  }
  const coffin = list.find((x) => x instanceof Coffin) as Coffin | undefined;
  if (!coffin?.on || coffin.knocked < 0) return false;
  const o = g.obj(coffin.knocked);
  if (o.st !== 0 || b.dodge()) return o.st === 0;
  if (b.go(o.x, o.z, 1.8)) { b.face(o.x, o.z); b.tap(BTN.A); }
  return true;
}

const foeNear = (b: Bot, room: number, r: number) => [...b.g.foes.values()].some((f) => !f.dead && f.room === room && Math.hypot(f.x - b.p.m.x, f.z - b.p.m.z) < r);

function cell(b: Bot, t: Capture): void {
  const g = b.g, c = g.floor.pockets.cell!;
  if (b.dodge()) return;
  if (t.phase === 'cell') {
    if (foeNear(b, c.room, Infinity)) b.fight(g.room(c.room));
    else if (g.obj(c.door).st === 0) b.go(c.mazeAt.x, c.mazeAt.z, 0);
    return;
  }
  let pick = picks.get(b);
  if (pick?.round !== t.round) {
    // bot chỉ nhớ tiếng đã nghe: dò cổng mang đúng tiếng, thỉnh thoảng nhớ lộn
    const want = t.cues[BLIND.cues - 1 - t.passed], glow = c.gates.find((id) => g.obj(id).st === 2);
    const right = glow ?? c.gates.find((id) => g.obj(id).v === want)!, wrong = c.gates.filter((id) => id !== right);
    const roll = ((t.round * 7919 + b.p.id * 104729 + want * 31) % 101) / 101;
    picks.set(b, (pick = { round: t.round, gate: roll < RECALL ? right : wrong[t.round % wrong.length] }));
  }
  const lit = c.gates.find((id) => g.obj(id).st === 2), o = g.obj(lit ?? pick.gate);
  b.go(o.x, o.z, 0.5);
}

function candles(b: Bot): void {
  const g = b.g, c = g.floor.pockets.crypt!, m = b.p.m;
  if (b.dodge()) return;
  if (foeNear(b, c.room, 3.5)) return b.fight(g.room(c.room));
  const lit = c.candles.map((id) => g.obj(id)).filter((o) => o.st === 1).sort((x, y) => Math.hypot(x.x - m.x, x.z - m.z) - Math.hypot(y.x - m.x, y.z - m.z))[0];
  if (lit && b.go(lit.x, lit.z, USE_RANGE - 0.3)) { b.face(lit.x, lit.z); hold(b); }
}
/** giữ E liên tục (tap thì nhả giữa hai lần) */
function hold(b: Bot): void { (b as unknown as { out: { b: number } }).out.b |= BTN.USE; }
