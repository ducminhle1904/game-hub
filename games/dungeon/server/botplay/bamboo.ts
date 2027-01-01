// Bot chơi Làng Trong Luỹ Tre: dụ quái qua luống rồi gõ, dắt hồn vào miếu. Trả true là đã lo xong lượt này.
import { BAMBOO, CLASSES, ENEMIES, MOVE, USE_RANGE } from '../../shared/config.ts';
import { BEAT, solve } from '../../shared/guide.ts';
import { inShape } from '../../shared/shapes.ts';
import { BTN } from '../../shared/types.ts';
import type { BambooRow, EnemyKind, FloorRoom, ObjDef, V2 } from '../../shared/types.ts';
import { bandOf } from '../../shared/bamboo.ts';
import type { Bamboo } from '../bamboo.ts';
import type { Bot } from '../bots.ts';
import type { GuidePuzzle } from '../puzzle-guide.ts';
import type { Foe } from '../sim.ts';

/** Cách chơi khi đo (tools/bamboo.ts): play = gõ có chủ ý, none = không gõ, spam = gõ ngay khi hồi xong, hide = trốn sau vách mà bắn. */
export const TACTIC: { mode: 'play' | 'none' | 'spam' | 'hide' } = { mode: 'play' };
/** giây để ý thấy quái trên luống rồi mới bấm; bot đứng cách gốc tối đa chừng này lúc chờ */
const NOTICE = 0.2, NEAR = 1.6;
/** quái phải áp sát mới đánh được, nên dụ được qua luống */
const CLOSE: ReadonlySet<EnemyKind> = new Set(['minion', 'guard', 'brute', 'boar']);
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
const memo = new WeakMap<Bot, { since: number; thinkAt: number; at: number; flee: number }>();
const mem = (b: Bot) => { let m = memo.get(b); if (!m) memo.set(b, (m = { since: 0, thinkAt: 0, at: Infinity, flee: 0 })); return m; };

export function play(b: Bot): boolean {
  const g = b.g, p = b.p;
  if (!g.floor.bamboo || p.life !== 'up') return false;
  const rule = g.parts.list.find((x) => x.constructor.name === 'Bamboo') as Bamboo, r = g.active;
  if (!r) return teach(b, rule);
  if (r.puzzle?.kind === 'guide') { guide(b, r, rule); return true; }
  return r.kind === 'fight' && fight(b, r, rule);
}
const nearest = (list: ObjDef[], to: V2) => list.reduce((a, o) => (dist(o, to) < dist(a, to) ? o : a));
/** tới gốc rồi gõ */
function knock(b: Bot, o: ObjDef): void { if (b.go(o.x, o.z, USE_RANGE - 0.3)) { b.face(o.x, o.z); b.tap(BTN.USE); } }

/** Cổng Làng: còn lính đứng trên luống thì người đầu tiên gõ thử một cái. */
function teach(b: Bot, rule: Bamboo): boolean {
  const g = b.g, d = g.floor.bamboo!.dummy;
  if (!d || b.team()[0] !== b.p || rule.state(d.room)!.at || ![...g.foes.values()].some((f) => !f.dead && f.room === d.room)) return false;
  const list = rule.stalks(d.room).filter((o) => o.st === 1);
  if (!list.length || g.done.size) return false;
  knock(b, nearest(list, d));
  return true;
}

/** quái sẽ nằm trên luống sắp mọc sau `warn` giây, đoán bằng đà đi hiện tại */
function caught(b: Bot, r: FloorRoom, rule: Bamboo): Foe[] {
  const g = b.g, up = rule.state(r.id)!.up as BambooRow, walls = rule.walls(r.id, (1 - up) as BambooRow);
  return [...g.foes.values()].filter((f) => {
    if (f.dead || f.room !== r.id || ENEMIES[f.kind].boss || g.now + BAMBOO.warn < (f.ai.pinRest ?? 0)) return false;
    const x = f.x + f.vx * BAMBOO.warn, z = f.z + f.vz * BAMBOO.warn;
    return walls.some((w) => { const a = bandOf(w); return inShape(a.shape, a.x, a.z, a.yaw, x, z, f.r * 0.5); });
  });
}

function fight(b: Bot, r: FloorRoom, rule: Bamboo): boolean {
  const g = b.g, p = b.p, m = p.m, st = rule.state(r.id)!, k = mem(b);
  if (TACTIC.mode === 'none' || st.up < 0) return false;
  const live = [...g.foes.values()].filter((f) => !f.dead && f.room === r.id && f.spawn <= g.now);
  if (!live.length || g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  const posts = rule.stalks(r.id), post = nearest(posts, m), d = dist(post, m);
  // chỉ người gần gốc nhất lo việc gõ
  const mine = b.team().every((q) => q === p || Math.min(...posts.map((o) => dist(o, q.m))) >= d - 0.3);
  if (TACTIC.mode === 'hide') return hide(b, r, rule, live);
  const soon = g.now >= st.ready - 0.3 && !st.at;
  if (mine && soon && TACTIC.mode === 'spam') { if (b.dodge()) return true; knock(b, post); return true; }
  if (!mine) return false;
  const on = soon ? caught(b, r, rule) : [], open = live.filter((f) => g.now >= (f.ai.pinRest ?? 0));
  // chờ thêm cho đủ hai con, trừ khi chỉ còn lẻ hoặc con tinh nhuệ đã bước vào
  const enough = on.length >= Math.min(2, open.length) || on.some((f) => f.mhp >= 250);
  if (!enough) k.since = 0; else k.since ||= g.now;
  if (enough && g.now - k.since >= NOTICE) {
    if (d <= USE_RANGE - 0.15) { b.face(post.x, post.z); b.tap(BTN.USE); return true; }
    if (d < 5 && !b.dodge()) { knock(b, post); return true; }
  }
  if (b.dodge()) return true;
  b.fight(r);
  // chờ cạnh gốc mà vẫn đánh: chỉ khi có quái đánh gần đang từ bên kia luống đi sang, và chưa ai áp sát
  const z = rule.walls(r.id, (1 - st.up) as BambooRow)[0].z, coming = soon && open.some((f) => CLOSE.has(f.kind) && (f.z - z) * (m.z - z) < 0);
  if (!coming || (CLASSES[p.cls].melee && live.some((f) => dist(f, m) < 5))) return true;
  if (d > NEAR && live.every((f) => dist(f, m) > 2.6) && g.world.free(m.x, m.z, MOVE.radius)) {
    const { yaw, ax, az, b: nuts } = b.out;
    b.go(post.x, post.z, NEAR);
    Object.assign(b.out, { yaw, ax, az, b: nuts });
  }
  return true;
}
/** Đo cách chơi trốn: đứng bên kia vách đang mọc so với quái mà bắn, quái vòng qua khe thì gõ đổi thế rồi chạy sang bên kia. */
function hide(b: Bot, r: FloorRoom, rule: Bamboo, live: Foe[]): boolean {
  const g = b.g, m = b.p.m, st = rule.state(r.id)!, w = rule.walls(r.id, st.up as BambooRow)[0];
  if (b.dodge()) return true;
  const mean = live.reduce((a, f) => a + f.z, 0) / live.length, side = mean > w.z ? -1 : 1;
  const close = live.some((f) => (f.z - w.z) * side > 0 && dist(f, m) < 5), post = nearest(rule.stalks(r.id), m);
  if (close && g.now >= st.ready && dist(post, m) < 4) { knock(b, post); return true; }
  b.fight(r);
  const { yaw, ax, az, b: nuts } = b.out;
  if (!close && Math.abs(m.z - (w.z + side * 2.4)) > 0.8) { b.go(Math.min(w.x + w.len / 2 - 2, Math.max(w.x - w.len / 2 + 2, m.x)), w.z + side * 2.4, 0.5); Object.assign(b.out, { yaw, ax, az, b: nuts }); }
  return true;
}

/** Dắt Hồn Về: một người đứng ở gốc mà gõ theo lời giải, người khác đứng ngoài đường bay. */
function guide(b: Bot, r: FloorRoom, rule: Bamboo): void {
  const g = b.g, p = b.p, k = mem(b), posts = rule.stalks(r.id), me = b.team().indexOf(p), z = r.puzzle!;
  if (z.kind !== 'guide') return;
  const post = posts[me % posts.length];
  if (!b.go(post.x, post.z, NEAR) || me) return;
  const puzzle = g.parts.list.find((x) => x.constructor.name === 'GuidePuzzle') as GuidePuzzle;
  if (g.now >= k.thinkAt) {
    k.thinkAt = g.now + BEAT / 2;
    const v = puzzle.view(), best = v && solve(z, v, puzzle.pace);
    k.at = best ? g.now + best.at : Infinity;
  }
  if (g.now >= k.at && post.st !== 3) { b.face(post.x, post.z); b.tap(BTN.USE); k.thinkAt = 0; }
}
