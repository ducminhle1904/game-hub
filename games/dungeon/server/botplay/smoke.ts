// Bot chơi khói hoá gà: dụ quái tới lư hương rồi đánh nó, ra khỏi vòng, quay lại đánh đàn gà; sắp gục thì đứng lại trong khói để thoát; và giải Chui Lỗ.
import { CLASSES, ENEMIES, MOVE, SMOKE } from '../../shared/config.ts';
import { inSmoke, isHen, smoking } from '../../shared/smoke.ts';
import { yawTo } from '../../shared/shapes.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, ObjDef, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import { helpless } from '../foes.ts';
import type { Game } from '../game.ts';
import type { Foe } from '../sim.ts';

/** Cách chơi khi đo (tools/smoke.ts): play = biết dùng lư hương, none = không bao giờ cố ý đánh lư. Cả hai đều biết tránh khói. */
export const TACTIC: { mode: 'play' | 'none' } = { mode: 'play' };
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** né vùng báo chừa thêm 0,7 m, mà khói chỉ xét tâm người: trừ bớt để đứng sát mép */ const EDGE = 0.55;
/** đứng cách tâm lư chừng này để đánh; giây nghĩ lại một lần; giây dụ tối đa; giây nghỉ sau một lần */
const ARM = 1.75, LOOK = 0.25, LURE = 1.1, REST = [0.6, 1.6], /** máu thấp hơn phần này thì đứng lại trong khói */ LOW = 0.3;

/** đứng xa đánh, không chạy theo mồi */
const FAR: ReadonlySet<Foe['kind']> = new Set(['shooter', 'singer', 'caster', 'vixen']);

interface Plan { look: number; until: number; pot: ObjDef | null }
const plans = new WeakMap<Bot, Plan>();
const pots = (g: Game, room: number): ObjDef[] => [...g.objs.values()].filter((o) => o.kind === 'censer' && o.room === room);
const feather = (f: Foe, now: number) => (f.hen ?? 0) > now;
/** con này còn hoá gà được lúc khói phun */
const ripe = (f: Foe, now: number) => !f.dead && !f.immune && !f.held && f.spawn <= now + SMOKE.delay && !ENEMIES[f.kind].boss && now + SMOKE.delay >= (f.henAt ?? -99) + SMOKE.again;
const pressed = (b: Bot, r: number) => [...b.g.foes.values()].filter((f) => !f.dead && !helpless(f, b.g.now) && !feather(f, b.g.now) && dist(f, b.p.m) < r + f.r).length;
/** đang nguy: thà làm gà bốn giây không ai nhắm còn hơn đứng lại đánh */
const flee = (b: Bot) => b.p.hp < b.p.mhp * LOW && pressed(b, 5) > 0 && (b.team().length > 1 || !!heart(b));
const heart = (b: Bot): ObjDef | undefined => [...b.g.objs.values()].filter((o) => o.kind === 'heart' && o.st !== 2 && dist(o, b.p.m) < 14).sort((x, y) => dist(x, b.p.m) - dist(y, b.p.m))[0];

/** Vòng khói sắp phun hay đang phun mà bot này muốn tránh, để né như né vùng báo. */
export function puffs(b: Bot): { x: number; z: number; shape: { k: 'circle'; r: number }; yaw: number; t1: number }[] {
  const g = b.g, now = g.now;
  if (!g.floor.smoke || isHen(b.p.m)) return [];
  const z = g.active?.puzzle;
  if (z?.kind === 'burrow' && b.team()[0] === b.p) return [];
  const out: ReturnType<typeof puffs> = [];
  for (const o of g.objs.values()) {
    if (o.kind !== 'censer' || !(o.st === 1 || smoking(o))) continue;
    const t1 = o.st === 1 ? o.v : now;
    if (o.st === 1 ? t1 < b.p.henAt + SMOKE.again - SMOKE.stay : now + 0.5 < b.p.henAt + SMOKE.again - SMOKE.stay) continue;
    if (flee(b) && inSmoke(o, b.p.m)) continue;
    out.push({ x: o.x, z: o.z, shape: { k: 'circle', r: SMOKE.r - EDGE }, yaw: 0, t1 });
  }
  return out;
}
/** đàn gà đáng đánh trước: ăn đòn đau hơn mà không đánh trả; con sắp hết làm gà thì thôi */
export const beat = (b: Bot, f: Foe): number => (feather(f, b.g.now) && f.hen! - b.g.now > 0.4 ? 5 : 0);

/** Việc ngoài trận: mở cửa Cửa Hang, giải Chui Lỗ, và lúc mình đang là gà. */
export function play(b: Bot): boolean {
  const g = b.g, p = b.p, S = g.floor.smoke;
  if (!S || p.life !== 'up') return false;
  if (g.active?.puzzle?.kind === 'burrow') { hole(b, g.active); return true; }
  if (isHen(p.m)) { scurry(b); return true; }
  return !g.active && teach(b);
}
function teach(b: Bot): boolean {
  const g = b.g, S = g.floor.smoke!, r = g.room(S.rooms[0]), pot = pots(g, r.id)[0];
  if (g.done.size || b.p.m.z < r.z0 || b.p.m.z > r.z1) return false;
  const row = [...g.foes.values()].filter((f) => !f.dead && f.room === r.id);
  if (g.obj(S.gate).st === 0) { if (!row.length) return false; if (!b.dodge()) b.fight(r); return true; }
  if (b.dodge()) return true;
  if (b.team()[0] !== b.p || pot.st !== 0) { b.go(g.floor.spawn[0].x + (b.p.id % 2 ? 1 : -1), g.floor.spawn[0].z, 1); return true; }
  hit(b, pot);
  return true;
}
/** chạy tới quả hồi máu, không thì tránh xa quái còn đánh được */
function scurry(b: Bot): void {
  const g = b.g, m = b.p.m, h = b.p.hp < b.p.mhp * 0.9 ? heart(b) : undefined;
  if (b.dodge()) return;
  if (h) { b.go(h.x, h.z, 0.2); return; }
  let x = 0, z = 0;
  for (const f of g.foes.values()) { const d = dist(f, m); if (!f.dead && !feather(f, g.now) && d < 7) { x += (m.x - f.x) / (d * d + 0.1); z += (m.z - f.z) / (d * d + 0.1); } }
  const l = Math.hypot(x, z), r = g.active;
  if (l < 0.05 || !r) return;
  const to = { x: m.x + (x / l) * 3 + ((r.x0 + r.x1) / 2 - m.x) * 0.25, z: m.z + (z / l) * 3 + ((r.z0 + r.z1) / 2 - m.z) * 0.25 };
  b.go(to.x, to.z, 0.3);
}

/** đánh trúng lư từ chỗ đứng được không */
function reach(b: Bot, pot: ObjDef): boolean {
  const c = CLASSES[b.p.cls], d = dist(b.p.m, pot);
  if (c.melee) return d < ARM + 0.35;
  return d < (c.skills.a.range ?? 14) - 1 && b.g.world.los(b.p.m, pot);
}
/** tới tầm rồi đánh vào lư; tướng bắn xa bắn từ ngoài vòng khói */
export function hit(b: Bot, pot: ObjDef): void {
  if (!reach(b, pot)) { b.go(pot.x, pot.z, CLASSES[b.p.cls].melee ? ARM : 7); return; }
  b.face(pot.x, pot.z);
  b.out.b |= BTN.A;
}
/** số quái sẽ đứng trong vòng lúc khói phun */
function catchOf(b: Bot, pot: ObjDef, wait: number): number {
  const g = b.g, now = g.now;
  let n = 0;
  for (const f of g.foes.values()) {
    if (!ripe(f, now)) continue;
    const t = Math.min(0.7, wait + 0.35), x = f.x + f.vx * t, z = f.z + f.vz * t;
    // Cáo Con thấy khói là chạy: vẫn có ích vì lúc đó nó thôi đánh
    if (Math.hypot(x - pot.x, z - pot.z) < SMOKE.r - 0.1) n += f.kind === 'vixen' ? 0.6 : f.kind === 'guard' ? 1.8 : 1;
  }
  for (const q of b.team()) if (q !== b.p && !isHen(q.m) && dist(q.m, pot) < SMOKE.r - 1) n -= 0.35;
  return n;
}
/** Quái sẽ chạy theo mình qua chỗ cái lư: mọi con đánh gần đang nhắm mình, và mọi con khác đang ở sẵn gần lư. */
const packOf = (b: Bot, live: Foe[], pot: ObjDef): number => live.reduce((n, f) => n + ((f.ai.target === b.p.id && !FAR.has(f.kind) && dist(f, b.p.m) < 11) || dist(f, pot) < SMOKE.r ? 1 : 0), 0);
/** đã có người khác đang dụ quái tới lư này chưa; sổ chung của cả phòng vì bot không nói chuyện được với nhau */
const taken = new WeakMap<ObjDef, { who: Bot; until: number }>();
const luring = (b: Bot, o: ObjDef): boolean => { const t = taken.get(o); return !!t && t.who !== b && t.until > b.g.now; };
/** Trong trận: true = lượt này lo lư hương. */
export function strike(b: Bot, r: FloorRoom): boolean {
  const g = b.g, p = b.p, m = p.m, now = g.now;
  if (TACTIC.mode === 'none' || r.boss || !g.floor.smoke?.rooms.includes(r.id) || p.held) return false;
  let q = plans.get(b);
  if (!q) plans.set(b, (q = { look: 0, until: 0, pot: null }));
  const ready = pots(g, r.id).filter((o) => o.st === 0), melee = !!CLASSES[p.cls].melee, live = [...g.foes.values()].filter((f) => ripe(f, now));
  if (!ready.length || !live.length) { q.pot = null; return false; }
  // sắp gục: tới lư gần nhất, đánh rồi đứng lại trong khói
  if (flee(b) && now >= p.henAt + SMOKE.again) { const o = ready.find((c) => dist(c, m) < 6); if (o) { if (!melee && dist(o, m) > SMOKE.r - 0.8) b.go(o.x, o.z, 2); else hit(b, o); return true; } }
  // đáng đánh ngay thì đánh: gom được phần lớn số con sẽ tới, hay đang bị gồng đánh mà đã có vài con trong vòng
  const wound = live.some((f) => f.ai.state === 'wind' && dist(f, m) < 3.2);
  let best: ObjDef | null = null, top = 0;
  for (const o of ready) {
    const walk = reach(b, o) ? 0 : melee ? Math.max(0, dist(m, o) - ARM) / MOVE.speed : 9;
    if (walk > 0.7) continue;
    const n = catchOf(b, o, walk) - walk * 0.5, pack = packOf(b, live, o), need = live.length === 1 ? 0.9 : Math.max(Math.min(4, Math.max(2.4, live.length * 0.3)), pack * (wound || (q.pot && now > q.until - 1) ? 0.5 : 0.75));
    if (n >= need && n > top) { top = n; best = o; }
  }
  if (best) { q.pot = best; q.until = Math.max(q.until, now + 1); hit(b, best); return true; }
  // đang có gà thì lo đánh gà trước khi chúng hết phép
  if ([...g.foes.values()].some((f) => !f.dead && beat(b, f) > 0 && dist(f, m) < 9)) { q.pot = null; return false; }
  // dụ: người đang bị nhiều con đuổi nhất đứng sang bên kia lư, để đàn quái chạy ngang qua nó
  if (q.pot && (q.pot.st !== 0 || now > q.until)) { q.pot = null; q.look = now + REST[0] + b.roll() * (REST[1] - REST[0]); }
  if (!q.pot) {
    if (now < q.look) return false;
    q.look = now + LOOK;
    const mine = (id: number) => live.filter((f) => f.ai.target === id && !FAR.has(f.kind)).length, n = mine(p.id);
    if (n < 2) return false;
    // mỗi lư một người dụ: người gần nó nhất trong số đang bị đuổi
    const o = ready.sort((x, y) => dist(x, m) - dist(y, m)).find((c) => dist(c, m) < 8 && !luring(b, c) && !b.team().some((w) => w !== p && mine(w.id) >= 2 && dist(w.m, c) < dist(m, c)));
    if (!o) return false;
    q.pot = o; q.until = now + LURE;
  }
  const pot = q.pot, pack = live.filter((f) => f.ai.target === p.id);
  taken.set(pot, { who: b, until: now + 0.3 });
  if (!pack.length) { q.pot = null; return false; }
  const cx = pack.reduce((s, f) => s + f.x, 0) / pack.length, cz = pack.reduce((s, f) => s + f.z, 0) / pack.length, yaw = yawTo(cx, cz, pot.x, pot.z), arm = melee ? ARM - 0.1 : SMOKE.r + 0.9;
  const to = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map((t) => ({ x: pot.x + Math.sin(yaw + t) * arm, z: pot.z + Math.cos(yaw + t) * arm })).find((c) => c.x > r.x0 + 0.6 && c.x < r.x1 - 0.6 && c.z > r.z0 + 0.6 && c.z < r.z1 - 0.6 && g.world.free(c.x, c.z, MOVE.radius));
  if (!to) { q.pot = null; return false; }
  const there = b.go(to.x, to.z, 0.35), f = b.pickFoe();
  // vừa dụ vừa đánh con trong tầm, miễn đường bắn không trúng chính cái lư
  if (f && g.world.los(m, f)) {
    const d = dist(m, f), a = yawTo(m.x, m.z, f.x, f.z), clear = pots(g, r.id).every((o) => { const s = (o.x - m.x) * Math.sin(a) + (o.z - m.z) * Math.cos(a), w = Math.abs((o.x - m.x) * Math.cos(a) - (o.z - m.z) * Math.sin(a)); return s < 0 || s > d || w > 1.3; });
    if (melee ? d < 2.4 + f.r * 0.6 : clear) { b.face(f.x, f.z); b.out.b |= BTN.A; }
    else if (there) b.face(f.x, f.z);
  }
  return true;
}

/** Chui Lỗ: người đầu đánh lư, đứng lại trong khói, chui lỗ rồi giẫm phiến; người khác đứng ngoài vòng. */
function hole(b: Bot, r: FloorRoom): void {
  const g = b.g, p = b.p, m = p.m, z = r.puzzle!;
  if (z.kind !== 'burrow') return;
  const pot = g.obj(z.censer), gap = g.obj(z.burrow), plate = g.obj(z.plate), far = Math.sign(plate.z - gap.z), past = (m.z - gap.z) * far > 0, mouth = SMOKE.hole.hz + 0.6;
  const team = b.team(), lead = team.find((q) => (q.m.z - gap.z) * far > 0) ?? team.find((q) => isHen(q.m)) ?? team[0];
  const steer = (x: number, zz: number) => { const d = Math.hypot(x - m.x, zz - m.z) || 1; b.out.mx = (x - m.x) / d; b.out.mz = (zz - m.z) / d; b.face(x, zz); };
  if (past && Math.abs(m.z - gap.z) > mouth - 0.3) { b.go(plate.x, plate.z, 0.3); return; }
  // đang ở trong lỗ thì cứ đi thẳng
  if (isHen(m) && Math.abs(m.x - gap.x) < SMOKE.hole.mouth && Math.abs(m.z - gap.z) < mouth + 0.3) { steer(gap.x, gap.z + far * (mouth + 0.6)); return; }
  if (isHen(m)) { b.go(gap.x, gap.z - far * mouth, 0.12); return; }
  if (p !== lead) { b.go(pot.x + Math.sign(pot.x - gap.x) * -(SMOKE.r + 1.6), pot.z - far * 1.2 + b.p.id % 2, 0.5); return; }
  if (pot.st === 0) hit(b, pot);
  if (pot.st !== 0 || !CLASSES[p.cls].melee) b.go(pot.x - far * 0.1, pot.z - far * 1.9, 0.5);
  if (pot.st === 0 && dist(m, pot) < SMOKE.r - 0.6) { b.face(pot.x, pot.z); b.out.b |= BTN.A; }
}
