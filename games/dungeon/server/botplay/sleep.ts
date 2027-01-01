// Bot chơi: Điện Ngủ. Lén tới chỗ chìa (tránh vùng nhìn), có con dậy thì đánh; câu đố thì gây tiếng dụ lính canh rồi né sang bên.
// Trả true là đã lo xong lượt này, bot.ts bỏ qua phần thường.
import { angDiff, yawTo } from '../../shared/shapes.ts';
import { CLASSES, SLEEP } from '../../shared/config.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, Puzzle, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';

type Lure = Extract<Puzzle, { kind: 'lure' }>;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
const wrapped = new WeakSet<Bot>();
/** giờ bắt đầu phải đứng chờ lính canh đi qua */ const waiting = new WeakMap<Bot, number>();

/** bot không đánh thức kẻ đang ngủ, không phí đạn vào thứ không đụng được */
function wrap(b: Bot): void {
  if (wrapped.has(b)) return;
  wrapped.add(b);
  const pick = b.pickFoe.bind(b);
  b.pickFoe = () => {
    const hide: Foe[] = [...b.g.foes.values()].filter((f) => !f.dead && (f.ai.ward || f.ai.sleep));
    for (const f of hide) f.dead = true;
    const best = pick();
    for (const f of hide) f.dead = false;
    return best;
  };
}

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active;
  if (p.life !== 'up' || !r || !(r.sleep || r.puzzle?.kind === 'lure')) return false;
  wrap(b);
  if (r.puzzle?.kind === 'lure') { lure(b, r, r.puzzle); return true; }
  if (b.dodge()) return true;
  if (g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const foes = [...g.foes.values()].filter((f) => !f.dead && f.room === r.id);
  // lính canh đang gõ mõ ở gần: ngắt cho kịp
  const drum = foes.find((f) => f.ai.drum && dist(f, p.m) < 6);
  if (drum) {
    b.face(drum.x, drum.z);
    if (CLASSES[p.cls].melee) { if (b.ready('q')) b.tap(BTN.Q); else { b.go(drum.x, drum.z, 1.8); b.tap(BTN.A); } } else b.tap(BTN.A);
    return true;
  }
  if (foes.some((f) => !f.ai.hold || (f.kind === 'general' && !f.ai.sleep))) { b.fight(r); return true; }
  const key = [...g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id && (o.st === 0 || o.st === 1));
  if (!key) return false;
  // mỗi lúc chỉ người đầu đi lấy chìa, còn lại đứng yên gần cửa cho đỡ lộ
  if (b.team()[0] !== p) return true;
  if (key.st === 0 && dist(p.m, key) <= SLEEP.steal.range - 0.3) { b.face(key.x, key.z); b.out.b |= BTN.USE; return true; }
  sneak(b, key, foes.filter((f) => f.kind === 'watch' && f.ai.hold), key.st === 0 ? 1 : 0.4);
  return true;
}
function seenBy(b: Bot, w: Foe, at: V2): boolean {
  const d = dist(w, at);
  return d < SLEEP.view.r + 1 && Math.abs(angDiff(yawTo(w.x, w.z, at.x, at.z), w.yaw)) < SLEEP.view.a / 2 + 0.25 && b.g.world.los(w, at);
}
function sneak(b: Bot, to: V2, watches: Foe[], stop: number): void {
  const g = b.g, m = b.p.m, since = waiting.get(b) ?? Infinity;
  b.go(to.x, to.z, stop);
  // chờ lâu quá thì cứ đi, lộ thì đánh
  if (g.now - since > 14) { if (g.now - since > 18) waiting.delete(b); return; }
  const next = { x: m.x + b.out.mx * 1.6, z: m.z + b.out.mz * 1.6 };
  const now = watches.find((w) => seenBy(b, w, m));
  if (now) {
    // đang trong vùng nhìn: bước ngang ra
    const fx = Math.sin(now.yaw), fz = Math.cos(now.yaw), side = (m.x - now.x) * fz - (m.z - now.z) * fx > 0 ? 1 : -1;
    b.out.mx = fz * side; b.out.mz = -fx * side;
    if (!g.world.free(m.x + b.out.mx, m.z + b.out.mz, 0.45)) { b.out.mx = -b.out.mx; b.out.mz = -b.out.mz; }
  } else if (watches.some((w) => seenBy(b, w, next))) {
    b.out.mx = b.out.mz = 0;
    if (since === Infinity) waiting.set(b, g.now);
  } else waiting.delete(b);
}
function lure(b: Bot, r: FloorRoom, z: Lure): void {
  const g = b.g, p = b.p, grate = g.obj(z.grates[0]);
  const lit = z.plates.map((id) => g.obj(id)).find((o) => o.st !== 2);
  const guard = [...g.foes.values()].find((f) => f.ai.tame && f.room === r.id);
  if (!lit || !guard) return;
  /** phía người chơi của song */
  const s = Math.sign((r.z0 + r.z1) / 2 - grate.z);
  const aside = { x: lit.x + (lit.x > (r.x0 + r.x1) / 2 ? -4.5 : 4.5), z: grate.z + s * 2.4 };
  if (b.team()[0] !== p) { b.go((r.x0 + r.x1) / 2 + (p.id % 2 ? 6 : -6), grate.z + s * 8, 0.6); return; }
  // đã gọi nó, hay nó đang đứng đó: nép sang bên
  if (guard.ai.goal || guard.ai.drum) { b.go(aside.x, aside.z, 0.4); return; }
  const reach = CLASSES[p.cls].melee ? 1.6 : 2.6;
  if (Math.abs(guard.x - lit.x) > reach + 1.2) { b.go(aside.x, aside.z, 0.4); return; }
  if (!b.go(lit.x, grate.z + s * 0.9, 0.35)) return;
  b.face(lit.x, grate.z - s * 3);
  if (Math.abs(guard.x - lit.x) <= reach) b.tap(BTN.A);
}
