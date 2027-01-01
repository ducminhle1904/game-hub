// Bot chơi: bắc cầu ở Dựng Lối, và đốn cây cho đổ vào đám quái khi thấy đáng.
import { CLASSES, ENEMIES, FELL, MOVE } from '../../shared/config.ts';
import { awayFrom, crushZone, fellYaw } from '../../shared/fell.ts';
import { inShape } from '../../shared/shapes.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, ObjDef, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** đứng cách gốc chừng này để chém */
const ARM = 1.7;
/** giây nghĩ lại một lần, giây theo một cây, giây nghỉ sau một cây, xác suất để ý tới cây mỗi lần nghĩ */
const LOOK = 0.5, CHASE = 3, REST = [2, 4.5], HEED = 0.7;

interface Plan { look: number; tree: ObjDef | null; stand: V2 | null; until: number }
const plans = new WeakMap<Bot, Plan>();

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active ?? g.floor.rooms.find((q) => (q.kind === 'fight' || q.kind === 'puzzle' || q.kind === 'boss') && !g.done.has(q.id)), z = r?.puzzle;
  if (!r || z?.kind !== 'ford' || p.life !== 'up') return false;
  const entry = g.obj(z.links[0].tree), back = Math.sign(entry.z - g.obj(z.links[1].tree).z), cx = (r.x0 + r.x1) / 2;
  // giữa phòng là nước: tụ ở bờ vào, lùi khỏi chỗ cây đổ
  const wait = () => b.go(cx - Math.sign(entry.x - cx) * (b.p.id % 2 ? 2 : 4), entry.z + back * 1.2, 0.8);
  if (!g.active) {
    // còn rương thì để phần đi lại chung lo
    if ([...g.objs.values()].some((o) => o.kind === 'chest' && o.st === 0 && g.done.has(o.room) && !b.skipped(o.id))) return false;
    wait();
    return true;
  }
  if (b.dodge()) return true;
  // có người gục thì để phần cứu thường lo
  if (g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const [first, second] = z.links, done = (n: number) => g.obj(n).st === 1, thorn = g.obj(z.thorn);
  const chopTo = (id: number, v: number) => swing(b, g.obj(id), { x: -Math.sin(fellYaw(v)), z: -Math.cos(fellYaw(v)) });
  if (b.team()[0] !== p) { wait(); return true; }
  if (!done(first.notch)) chopTo(first.tree, first.v);
  else if (thorn.st === 2) chopTo(second.tree, second.v);
  else {
    const o = g.obj(z.trees.find((id) => id !== first.tree && id !== second.tree)!);
    swing(b, o, { x: Math.sign(o.x - thorn.x), z: 0 });
  }
  return true;
}
/** Mấy mét đầu của lối tới (gx, gz), dò sát theo hộp chắn. Ở khe hẹp giữa hai thân cây, lưới tìm đường 1 m cứ bảo tới rồi lùi nên bot quay qua quay lại mãi; người thật thì lách qua được. */
export function wayOut(b: Bot, gx: number, gz: number, steps = 80): V2[] {
  const S = 0.2, w = b.g.world, m = b.p.m, from = new Map<string, string>([['0,0', '']]), q: [number, number][] = [[0, 0]];
  const far = (x: number, z: number) => Math.hypot(m.x + x * S - gx, m.z + z * S - gz);
  let best = '0,0', bd = far(0, 0);
  for (let i = 0; i < q.length && i < 400_000 && bd > 0.5; i++) {
    const [x, z] = q[i], k = `${x},${z}`, d = far(x, z);
    if (d < bd) { bd = d; best = k; }
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as const) {
      const n = `${nx},${nz}`;
      if (!from.has(n) && w.free(m.x + nx * S, m.z + nz * S, MOVE.radius - 0.05)) { from.set(n, k); q.push([nx, nz]); }
    }
  }
  // đi đường dài mà dò hết vẫn không tới: đích ở sau cửa còn khoá
  if (steps > 80 && bd > 3) return [];
  const way: V2[] = [];
  for (let k = best; k && k !== '0,0'; k = from.get(k)!) { const [x, z] = k.split(',').map(Number); way.unshift({ x: m.x + x * S, z: m.z + z * S }); }
  return way.slice(0, steps);
}
/** Tới đứng ở phía `side` của cây rồi đánh vào gốc. */
export function swing(b: Bot, o: ObjDef, side: V2): void {
  const at = { x: o.x + side.x * ARM, z: o.z + side.z * ARM };
  if (o.st !== 0) { b.go(at.x, at.z, 0.3); return; }
  if (b.go(at.x, at.z, 0.3)) { b.face(o.x, o.z); b.out.b |= BTN.A; }
}

/** Trong trận: cây nào đổ được vào từ hai quái trở lên (hay một con to) thì đốn. true = lượt này lo việc đốn. */
export function chop(b: Bot, r: FloorRoom): boolean {
  const g = b.g, p = b.p, now = g.now;
  // bốn cây quanh Mộc Tinh để dành đè rễ cái (botplay/treant.ts)
  if (!g.floor.fell?.rooms.includes(r.id) || r.boss === 'treant') return false;
  let q = plans.get(b);
  if (!q) plans.set(b, (q = { look: 0, tree: null, stand: null, until: 0 }));
  if (q.tree && (q.tree.st !== 0 || now > q.until || p.hp < p.mhp * 0.3)) { q.look = now + REST[0] + b.roll() * (REST[1] - REST[0]); q.tree = null; }
  if (!q.tree) {
    if (now < q.look) return false;
    q.look = now + LOOK;
    if (b.roll() > HEED) return false;
    const best = pick(b, r);
    if (!best) return false;
    q.tree = best.o; q.stand = best.stand; q.until = now + CHASE;
  }
  const o = q.tree;
  if (q.stand && !b.go(q.stand.x, q.stand.z, 0.4)) return true;
  b.face(o.x, o.z);
  b.out.b |= BTN.A;
  return true;
}
/** Số quái đáng kể sẽ nằm trong vùng đè, đoán chỗ chúng đi tới sau khi cây đổ xong. */
function worth(b: Bot, o: ObjDef, v: number, wait: number): number {
  const g = b.g, shape = crushZone(g.floor, o, v), yaw = fellYaw(v);
  let n = 0;
  for (const f of g.foes.values()) {
    if (f.dead || f.spawn > g.now || !inShape(shape, o.x, o.z, yaw, f.x + f.vx * wait, f.z + f.vz * wait, 0)) continue;
    n += ENEMIES[f.kind].elite || f.kind === 'boar' ? 2 : 1;
  }
  return n;
}
function pick(b: Bot, r: FloorRoom): { o: ObjDef; stand: V2 | null } | null {
  const g = b.g, m = b.p.m, c = CLASSES[b.p.cls], reach = c.melee ? 0 : (c.skills.a.range ?? 16) - 3;
  let best: { o: ObjDef; stand: V2 | null } | null = null, top = 1.5;
  for (const d of g.floor.objs) {
    if (d.kind !== 'tree' || d.room !== r.id || g.floor.fell!.hide.includes(d.id)) continue;
    const o = g.obj(d.id), far = dist(o, m);
    if (o.st !== 0 || far > 13) continue;
    const hits = ((FELL.hits - o.v) * c.skills.a.cd) + FELL.warn;
    const consider = (v: number, stand: V2 | null, walk: number) => {
      const n = worth(b, o, v, Math.min(1, (hits + walk) * 0.5)) - walk * 0.4;
      if (n > top) { top = n; best = { o, stand }; }
    };
    // đánh xa thì đốn luôn từ chỗ đang đứng
    if (far < reach && g.world.ray(m.x, m.z, (o.x - m.x) / far, (o.z - m.z) / far, far) > far - 0.8) consider(awayFrom(o, m), null, 0);
    if (far > 6) continue;
    for (const f of g.foes.values()) {
      if (f.dead || dist(f, o) > FELL.len) continue;
      const v = awayFrom(o, { x: o.x * 2 - f.x, z: o.z * 2 - f.z }), stand = { x: o.x - Math.sin(fellYaw(v)) * ARM, z: o.z - Math.cos(fellYaw(v)) * ARM };
      if (g.world.free(stand.x, stand.z, MOVE.radius)) consider(v, stand, dist(stand, m) / MOVE.speed);
    }
  }
  return best;
}
