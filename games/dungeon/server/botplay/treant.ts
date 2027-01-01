// Bot đánh Mộc Tinh chỉ bằng thứ thấy trên màn hình: rễ cái trồi lên che tim thì đốn cây cho đè trúng, quả gỗ rung bên nào thì gõ cho tre bên đó mọc. Trả true là đã lo xong lượt này.
import { TREANT, USE_RANGE } from '../../shared/config.ts';
import { rootAt, yardOf } from '../../shared/treant.ts';
import { BTN } from '../../shared/types.ts';
import type { ObjDef, V2 } from '../../shared/types.ts';
import type { Bamboo } from '../bamboo.ts';
import type { Bot } from '../bots.ts';
import type { Treant } from '../treant.ts';
import { swing } from './fell.ts';

/** Cách chơi khi đo (tools/treant.ts): play = làm việc của đoạn, trunk = chỉ đánh thân. */
export const TACTIC: { mode: 'play' | 'trunk' } = { mode: 'play' };
/** lệch quá chừng này thì ra lái, còn chừng này thì thôi (m) */ const HELM = [0.5, 0.2];
/** giây từ lúc quả bắt đầu rung tới lúc nhận ra phải gõ */
const NOTICE = 0.6;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (list: ObjDef[], to: V2) => list.reduce((a, o) => (dist(o, to) < dist(a, to) ? o : a));

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active;
  if (r?.boss !== 'treant' || TACTIC.mode === 'trunk' || p.life !== 'up' || g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const boss = g.parts.list.find((x) => x.constructor.name === 'Treant') as Treant, tre = g.parts.list.find((x) => x.constructor.name === 'Bamboo') as Bamboo;
  if (boss.phase === 1) return boss.root ? topple(b) : false;
  if (boss.phase === 3) return steer(b, boss);
  const q = boss.fruit, st = tre.state(r.id);
  if (!q || q.step === 'roll' || !st || g.now < q.t0 + (q.step === 'shake' ? NOTICE : 0)) return false;
  // tre bên đó đã mọc hay đang mọc thì thôi
  const wall = tre.walls(r.id).find((w) => (w.x - (r.x0 + r.x1) / 2) * q.side > 0)!;
  if (st.at || st.up === wall.row) return false;
  const posts = tre.stalks(r.id), mine = (m: V2) => Math.min(...posts.map((o) => dist(o, m))), d = mine(p.m);
  if (b.team().some((a) => a !== p && mine(a.m) < d - 0.3)) return false;
  if (b.dodge()) return true;
  const o = nearest(posts, p.m);
  if (b.go(o.x, o.z, USE_RANGE - 0.3)) { b.face(o.x, o.z); b.tap(BTN.USE); }
  return true;
}

/** Gốc cây lệch bên nào thì nửa nhóm gần bên đó nhất bước sang dải mũi tên bên đó, tay vẫn đánh; người còn lại đừng đứng ở dải ngược mà triệt tiêu. Đang thẳng thì cả nhóm đứng khoảng giữa. */
function steer(b: Bot, boss: Treant): boolean {
  const g = b.g, p = b.p, y = yardOf(g.floor)!, edge = (y.room.x1 - y.room.x0) / 2 - TREANT.flood.board, off = boss.off;
  if (!b.steer || g.now < boss.surge - TREANT.flood.every) return false;
  if (g.now >= b.helmAt) { b.helmAt = g.now + 0.35; b.helm = Math.abs(off) > HELM[b.helm ? 1 : 0] ? (Math.sign(off) as 1 | -1) : 0; }
  const far = (m: V2, side: number) => Math.max(0, edge + 0.8 - side * (m.x - y.cx)), team = [...b.team()];
  const crew = b.helm ? team.sort((q, k) => far(q.m, b.helm) - far(k.m, b.helm) || q.id - k.id).slice(0, Math.ceil(team.length / 2)) : [];
  const at = p.m.x - y.cx;
  if (!crew.includes(p)) {
    const bad = b.helm ? at * b.helm < 0.5 - edge : Math.abs(at) > edge - 0.5;
    if (!bad) return false;
    if (b.dodge()) return true;
    b.fight(y.room);
    b.out.mx = -Math.sign(at); b.out.mz *= 0.5;
    return true;
  }
  if (b.dodge()) return true;
  b.fight(y.room);
  const d = far(p.m, b.helm);
  if (d > 0) { b.out.mx = b.helm; b.out.mz *= 0.5; if (!g.world.free(p.m.x + b.helm * 0.8, p.m.z, 0.5)) b.go(y.cx + b.helm * (edge + 1), p.m.z + y.f * 2, 0.5); }
  else if (b.out.mx * b.helm < 0 && far({ x: p.m.x - b.helm, z: 0 }, b.helm) > 0) b.out.mx = 0;
  return true;
}

/** Người gần chỗ đốn nhất lo một cây: đứng phía bên kia gốc so với rễ cái rồi đánh. Cây đang đổ thì thôi. */
function topple(b: Bot): boolean {
  const g = b.g, p = b.p, root = rootAt(yardOf(g.floor)!), all = g.floor.bamboo!.treant!.trees.map((id) => g.obj(id));
  if (all.some((o) => o.st === 1)) return false;
  const jobs = all.filter((o) => o.st === 0).map((o) => { const l = dist(o, root); return { o, side: { x: (o.x - root.x) / l, z: (o.z - root.z) / l } }; });
  if (!jobs.length) return false;
  // cây đã có nhát chém thì đốn nốt
  const cost = (m: V2, j: (typeof jobs)[number]) => dist(m, { x: j.o.x + j.side.x * 1.7, z: j.o.z + j.side.z * 1.7 }) - j.o.v * 4;
  const near = (m: V2) => Math.min(...jobs.map((j) => cost(m, j))), d = near(p.m);
  if (b.team().some((a) => a !== p && near(a.m) < d - 0.3)) return false;
  if (b.dodge()) return true;
  const j = jobs.find((q) => cost(p.m, q) === d)!;
  swing(b, j.o, j.side);
  return true;
}
