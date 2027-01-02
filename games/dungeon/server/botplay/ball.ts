// Bot chơi quả cầu: mở cổng, đánh cầu vào đám quái hay vào hố hội, cướp cầu lúc Đô Vật gồng, và giải Đưa Cầu. Trả true là đã lo xong lượt này.
import { shotsOf, speedOf, struckBy, trace } from '../../shared/ball.ts';
import { BALL, CLASSES, ENEMIES, MOVE } from '../../shared/config.ts';
import { angDiff, yawTo } from '../../shared/shapes.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, V2 } from '../../shared/types.ts';
import type { Balls, Play } from '../ball.ts';
import { helpless } from '../foes.ts';
import type { Bot } from '../bots.ts';
import type { Game } from '../game.ts';

/** Cách chơi khi đo (tools/ball.ts): play = biết đánh cầu, none = coi như không có quả cầu. */
export const TACTIC: { mode: 'play' | 'none' } = { mode: 'play' };
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** đứng cách tâm cầu chừng này để đánh; giây nghĩ lại một lần, giây theo một cú, giây nghỉ sau một cú; lệch tay tối đa (rad) */
const ARM = BALL.r + 0.85, LOOK = 0.35, CHASE = 2.2, REST = [0.5, 1.4], WOBBLE = 0.12, /** giây mới kịp thấy Đô Vật gồng */ REACT = 0.3;

interface Plan { look: number; until: number; yaw: number | null; stand: V2 | null; at: V2 }
const plans = new WeakMap<Bot, Plan>();
const ruleOf = (g: Game) => g.parts.list.find((x) => x.constructor.name === 'Balls') as Balls;

/** Vùng cầu đỏ sắp quét qua, để bot né như né vùng báo. */
export function hotZone(g: Game): { x: number; z: number; shape: { k: 'line'; l: number; w: number }; yaw: number; sec: (p: V2) => number } | null {
  if (!g.ball || !g.floor.ball) return null;
  const h = ruleOf(g).live()?.hot;
  return h ? { x: g.ball.x, z: g.ball.z, yaw: h.yaw, shape: { k: 'line', l: h.left + BALL.r, w: BALL.r * 2 + 0.2 }, sec: (p) => dist(p, g.ball!) / BALL.hot.speed } : null;
}

export function play(b: Bot): boolean {
  const g = b.g, p = b.p;
  if (!g.floor.ball || p.life !== 'up') return false;
  const r = g.active;
  if (!r) return teach(b);
  if (r.puzzle?.kind === 'putt') { putt(b, r); return true; }
  return false;
}

/** Cổng còn khoá: người đầu tiên đánh cầu vào hố, người khác đứng tránh. */
function teach(b: Bot): boolean {
  const g = b.g, B = g.floor.ball!;
  if (B.gate < 0 || g.obj(B.gate).st === 0 || g.done.size) return false;
  const ball = ruleOf(g).of(B.rooms[0])!, hole = ball.goals[0];
  if (b.team()[0] !== b.p || ball.back) { b.go(ball.home.x + (b.p.id % 2 ? 1 : -1), ball.room.z0 + 2, 1); return true; }
  drive(b, ball, yawTo(ball.x, ball.z, hole.x, hole.z));
  return true;
}
/** tướng bắn xa đang thấy cầu trên đúng đường này: bắn luôn từ chỗ đứng */
export const lined = (b: Bot, ball: Play, yaw: number): boolean => {
  const c = CLASSES[b.p.cls], m = b.p.m, d = dist(m, ball);
  return !c.melee && d < (c.skills.a.range ?? 14) - 1 && Math.abs(angDiff(yawTo(m.x, m.z, ball.x, ball.z), yaw)) < 0.1 && b.g.world.los(m, ball);
};
/** có quái còn đánh được trong `r` m quanh chỗ này */
const risky = (g: Game, at: V2, r: number): boolean => [...g.foes.values()].some((f) => !f.dead && !helpless(f, g.now) && dist(f, at) < r + f.r);
/** tới đứng sau cầu rồi đánh về hướng `yaw` */
export function drive(b: Bot, ball: Play, yaw: number, arm = ARM): void {
  const at = { x: ball.x - Math.sin(yaw) * arm, z: ball.z - Math.cos(yaw) * arm }, m = b.p.m, w = b.g.world;
  // sát vách thì đứng cạnh, miễn cầu còn trong tầm vung
  const ok = w.free(at.x, at.z, MOVE.radius), to = ok ? at : { x: ball.x - Math.sin(yaw + 1) * arm, z: ball.z - Math.cos(yaw + 1) * arm };
  const inArc = dist(m, ball) < BALL.r + 1.5 && Math.abs(angDiff(yawTo(m.x, m.z, ball.x, ball.z), yaw)) < (CLASSES[b.p.cls].melee ? 0.7 : 0.25);
  if (!inArc && !lined(b, ball, yaw) && !b.go(to.x, to.z, 0.35)) {
    // đi vòng, đừng đẩy cầu chạy trước mũi chân
    const o = b.out, dx = ball.x - m.x, dz = ball.z - m.z, d = Math.hypot(dx, dz) || 1;
    if (d < BALL.r + MOVE.radius + 0.5 && o.mx * dx + o.mz * dz > 0) { const s = o.mx * dz - o.mz * dx > 0 ? 1 : -1; o.mx = (dz / d) * s - dx / d * 0.3; o.mz = (-dx / d) * s - dz / d * 0.3; }
    return;
  }
  if (speedOf(ball) > 3 && Math.abs(angDiff(Math.atan2(ball.vx, ball.vz), yaw)) < 0.3) return;
  b.face(m.x + Math.sin(yaw) * 8, m.z + Math.cos(yaw) * 8);
  b.out.b |= BTN.A;
}

/** Trong trận: cú nào đáng thì đánh. true = lượt này lo quả cầu. */
export function strike(b: Bot, r: FloorRoom): boolean {
  const g = b.g, p = b.p, now = g.now;
  // trận Hồ Tinh: botplay/fox.ts lo
  if (TACTIC.mode === 'none' || r.boss || !g.floor.ball?.rooms.includes(r.id) || p.held) return false;
  const ball = ruleOf(g).of(r.id)!;
  let q = plans.get(b);
  if (!q) plans.set(b, (q = { look: 0, until: 0, yaw: null, stand: null, at: { x: 0, z: 0 } }));
  const stop = () => { q.yaw = null; q.look = now + REST[0] + b.roll() * (REST[1] - REST[0]); };
  if (ball.back) { q.yaw = null; return false; }
  if (q.yaw !== null && (now > q.until || p.hp < p.mhp * 0.3 || ball.touched > q.until - CHASE || dist(ball, q.at) > 2 || (!CLASSES[p.cls].melee && !lined(b, ball, q.yaw) && risky(g, p.m, 3)))) stop();
  if (q.yaw === null) {
    // Đô Vật đang gồng thì khỏi đợi hết nghỉ: đánh cầu đi trước khi hắn ra tay
    const rob = [...g.foes.values()].find((f) => !f.dead && f.ai.aim !== undefined && f.room === r.id && now - f.ai.from > REACT);
    if (now < q.look && !rob) return false;
    q.look = now + LOOK;
    // chỉ người gần cầu nhất lo, người khác đánh quái
    const d = dist(p.m, ball);
    const near = d <= 9 && b.team().every((o) => o === p || dist(o.m, ball) >= d - 0.4);
    if (!near && CLASSES[p.cls].melee) return false;
    const best = pick(b, ball, d, near);
    if (!best && !(rob && near)) return false;
    // cướp thì hướng nào cũng được, miễn nhanh
    q.yaw = (rob && near ? yawTo(p.m.x, p.m.z, ball.x, ball.z) : best!.yaw) + (b.roll() - 0.5) * 2 * WOBBLE;
    q.until = now + CHASE; q.at = { x: ball.x, z: ball.z };
  }
  drive(b, ball, q.yaw);
  return true;
}
/** Hướng đánh đáng nhất: đếm quái bị đè trên đường lăn, cộng thưởng nếu vào hố hội, trừ nếu vào hố cáo. */
function pick(b: Bot, ball: Play, far: number, near: boolean): { yaw: number } | null {
  const g = b.g, m = b.p.m, heavy = CLASSES[b.p.cls].melee && b.p.combo === (CLASSES[b.p.cls].combo ?? 0) - 2, push = BALL.push * (heavy ? BALL.heavy : 1);
  const live = [...g.foes.values()].filter((f) => !f.dead && f.room === ball.room.id && f.spawn <= g.now + 0.5 && !f.held);
  if (!live.length) return null;
  const yaws = [yawTo(m.x, m.z, ball.x, ball.z)];
  if (near) yaws.push(...live.map((f) => yawTo(ball.x, ball.z, f.x, f.z)));
  if (near) for (const h of ball.goals) if (h.v === 0) { const y = yawTo(ball.x, ball.z, h.x, h.z); yaws.push(y, y + 0.06, y - 0.06); }
  // đang bị áp sát thì bỏ đi đánh cầu là ăn đòn oan; tướng bắn xa chỉ lại gần cầu lúc vắng
  const press = live.filter((f) => dist(f, m) < 3 + f.r).length, walkable = near && (CLASSES[b.p.cls].melee || !(risky(g, m, 5) || risky(g, ball, 4)));
  let best: { yaw: number } | null = null, top = 1.2;
  for (const yaw of yaws) {
    const from = { x: ball.x, z: ball.z, vx: ball.vx, vz: ball.vz };
    struckBy(from, yaw, push);
    const shoot = lined(b, ball, yaw);
    if (!shoot && !walkable) continue;
    const walk = shoot ? 0 : Math.max(0, dist(m, { x: ball.x - Math.sin(yaw) * ARM, z: ball.z - Math.cos(yaw) * ARM }) - 0.5) / MOVE.speed, seen = new Set<number>();
    const path = trace(ball.pitch, ball.goals, from, 99, (s, t) => {
      if (speedOf(s) < BALL.hit.from) return;
      const wait = Math.min(0.9, walk + 0.2 + t);
      for (const f of live) if (!seen.has(f.id) && Math.hypot(f.x + f.vx * wait - s.x, f.z + f.vz * wait - s.z) < BALL.r + f.r * 0.6) seen.add(f.id);
    });
    let n = 0;
    for (const f of live) if (seen.has(f.id)) n += ENEMIES[f.kind].mass >= 2 ? 1.3 : 1;
    if (path.goal?.v === 0) n += Math.min(9, live.length * 0.9);
    if (path.goal?.v === 1) n -= 3;
    n -= walk * 0.7 + (shoot ? 0 : far * 0.03 + press * 0.4);
    if (n > top) { top = n; best = { yaw }; }
  }
  return best;
}

/** Đưa Cầu: một người đánh theo đường đã dò, người khác đứng ngoài. */
function putt(b: Bot, r: FloorRoom): void {
  const g = b.g, z = r.puzzle!;
  if (z.kind !== 'putt') return;
  const ball = ruleOf(g).of(r.id)!, me = b.team().indexOf(b.p);
  if (me > 0) { b.go(ball.home.x + (me - 2) * 2, ball.home.z + Math.sign(ball.home.z - (r.z0 + r.z1) / 2) * 2.6, 0.6); return; }
  const s = shotsOf(g.floor, r.id, z).find((q) => g.obj(q.goal).st !== 1);
  if (s && ball.o.st === 0 && !ball.vx && !ball.vz) drive(b, ball, s.yaw);
}
