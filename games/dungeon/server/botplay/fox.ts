// Bot đánh Hồ Tinh chỉ bằng thứ thấy trên màn hình: lăn quả tú cầu vào nó lúc nó đang gồng, đẩy kiệu tới bệ, đánh lư hương lúc nó đứng cạnh. Là gà thì chạy khỏi vùng báo. Trả true là đã lo xong lượt này.
import { BALL, CLASSES, KIEU, MOVE, SMOKE } from '../../shared/config.ts';
import { speedOf } from '../../shared/ball.ts';
import { isHen, smoking } from '../../shared/smoke.ts';
import { yawTo } from '../../shared/shapes.ts';
import type { V2 } from '../../shared/types.ts';
import type { Balls } from '../ball.ts';
import type { Bot } from '../bots.ts';
import { helpless } from '../foes.ts';
import type { Fox } from '../fox.ts';
import type { Foe } from '../sim.ts';
import { drive, lined } from './ball.ts';
import { hit } from './smoke.ts';

/** Cách chơi khi đo (tools/fox.ts): play = làm việc của đoạn, body = chỉ đánh thân. */
export const TACTIC: { mode: 'play' | 'body' } = { mode: 'play' };
/** giây từ lúc nó gồng hay đáp xuống tới lúc người chơi kịp nhận ra */ const NOTICE = 0.25;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active;
  if (r?.boss !== 'fox' || TACTIC.mode === 'body' || p.life !== 'up' || isHen(p.m) || b.fallen()) return false;
  const boss = g.parts.list.find((x) => x.constructor.name === 'Fox') as Fox, k = boss.king;
  if (!k) return false;
  if (boss.phase === 3 && !boss.debt.busy && leave(b, boss)) return true;
  if (!boss.ready || boss.open) return false;
  if (boss.phase === 1) return roll(b, boss, k);
  return boss.phase === 3 ? smoke(b, boss, k) : escort(b, boss);
}

/** Người gần quả cầu nhất đứng sau nó, chờ cáo đứng lại gồng thì đánh; nó ở gần thì đánh luôn. */
function roll(b: Bot, boss: Fox, k: Foe): boolean {
  const g = b.g, p = b.p, ball = (g.parts.list.find((x) => x.constructor.name === 'Balls') as Balls).of(k.room)!;
  if (!boss.inPlay || speedOf(ball) > BALL.hit.from) return false;
  const yaw = yawTo(ball.x, ball.z, k.x, k.z), far = (m: V2) => dist(m, { x: ball.x - Math.sin(yaw) * 1.6, z: ball.z - Math.cos(yaw) * 1.6 });
  const mine = far(p.m);
  if (!lined(b, ball, yaw) && b.team().some((q) => q !== p && far(q.m) < mine - 0.3)) return false;
  if (b.dodge()) return true;
  const still = helpless(k, g.now) || (k.ai.state !== 'idle' && g.now > (k.ai.seen ?? 0) + NOTICE), near = dist(k, ball) < 5.5;
  drive(b, ball, yaw);
  // đang đứng sẵn mà nó còn chạy thì nhịn
  if (!still && !near) b.out.b = 0;
  return true;
}

/** Người bắn xa (không có thì người đầu) đứng cạnh kiệu; bóng giả ra thì ai cũng đánh bóng giả trước, xem `lure`. */
function escort(b: Bot, boss: Fox): boolean {
  const g = b.g, k = g.kieu;
  if (!k || boss.bride.home || boss.bride.list.length) return false;
  const team = b.team(), rank = (q: typeof b.p) => (CLASSES[q.cls].melee ? 1 : 0), guard = [...team].sort((x, y) => rank(x) - rank(y) || x.id - y.id)[0];
  if (guard !== b.p || dist(b.p.m, k) < KIEU.near - 1) return false;
  if (b.dodge()) return true;
  b.go(k.x, k.z, KIEU.near - 1.4);
  return true;
}
/** điểm trừ khi chọn quái: bóng giả đang níu kiệu thì đánh trước */
export function lure(b: Bot, f: Foe): number { return TACTIC.mode === 'play' && b.g.active?.boss === 'fox' && f.kind === 'singer' ? 14 : 0; }

/** Lư sắp phun hay đang phun mà mình đứng trong vòng: bước ra, không thì thành gà đúng lúc nó hở. */
function leave(b: Bot, boss: Fox): boolean {
  const p = b.p.m, pot = boss.hall.pots.map((id) => b.g.obj(id)).find((o) => (o.st === 1 || smoking(o)) && dist(o, p) < SMOKE.r + 0.3);
  if (!pot) return false;
  if (b.dodge()) return true;
  const a = yawTo(pot.x, pot.z, p.x, p.z), to = [0, 0.6, -0.6, 1.2, -1.2, 2, -2].map((d) => ({ x: pot.x + Math.sin(a + d) * (SMOKE.r + 1), z: pot.z + Math.cos(a + d) * (SMOKE.r + 1) })).find((q) => b.g.world.free(q.x, q.z, MOVE.radius));
  if (to) b.go(to.x, to.z, 0.3);
  return !!to;
}
/** Nó vừa nhảy tới cạnh một cái lư sẵn sàng: người gần nhất đánh lư, rồi ra khỏi vòng khói. */
function smoke(b: Bot, boss: Fox, k: Foe): boolean {
  const g = b.g, p = b.p;
  if (boss.flying(k)) return false;
  const pot = boss.hall.pots.map((id) => g.obj(id)).find((o) => o.st === 0 && dist(o, k) < SMOKE.r - 0.2);
  if (!pot) return false;
  const c = (q: typeof p) => Math.max(0, dist(q.m, pot) - (CLASSES[q.cls].melee ? 1.8 : 11)) / MOVE.speed, mine = c(p);
  if (b.team().some((q) => q !== p && !isHen(q.m) && (c(q) < mine - 0.05 || (c(q) <= mine && q.id < p.id)))) return false;
  if (b.dodge()) return true;
  hit(b, pot);
  return true;
}
