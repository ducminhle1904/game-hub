// Bot chơi: vực tối, hai cõi. Trả true là đã lo xong lượt này, bot.ts bỏ qua phần thường.
import { CLASSES, MOVE, USE_RANGE } from '../../shared/config.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, ObjDef, Puzzle, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { VeilPuzzle } from '../puzzle-veil.ts';

type Veil = Extract<Puzzle, { kind: 'veil' }>;
type Realms = Extract<Puzzle, { kind: 'realms' }>;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export function play(b: Bot): boolean {
  const g = b.g, p = b.p;
  if (p.life !== 'up') return false;
  const r = g.active ?? g.floor.rooms.find((x) => (x.kind === 'fight' || x.kind === 'puzzle' || x.kind === 'boss') && !g.done.has(x.id));
  const z = r?.puzzle;
  if (!r || (z?.kind !== 'veil' && z?.kind !== 'realms')) return false;
  // còn ôm thùng thì bấm E chỉ thả xuống rồi nhặt lên, không gạt được cần
  if (b.toss()) return true;
  if (!g.active) {
    // đứng ở khoang đầu, đừng đi vào giữa: ngoài đó là vực hay song sắt
    const x = (r.x0 + r.x1) / 2 + (p.id % 2 ? 1 : -1);
    const at = z.kind === 'veil' ? (z.dir === 1 ? r.z0 + 1.8 : r.z1 - 1.8) : (r.z0 + r.z1) / 2 + entry(b, z) * 5;
    b.go(x, at, 0.4);
    return true;
  }
  if (z.kind === 'realms') { realms(b, r, z); return true; }
  // có người gục ngoài cầu thì trả về cho phần cứu thường
  const lo = z.z0 - 0.5, hi = z.z0 + z.nz * z.size + 0.5;
  if (g.obj(z.cloth).v !== p.id && g.all().some((q) => q.life === 'down' && !q.awaySince && (q.m.z < lo || q.m.z > hi))) return false;
  veil(b, r, z);
  return true;
}

/** bấm E lên món: tới đủ gần rồi bấm */
function useObj(b: Bot, o: ObjDef): void {
  if (b.go(o.x, o.z, USE_RANGE - 0.3)) { b.face(o.x, o.z); b.tap(BTN.USE); }
}
/** phía lối vào theo trục z: +1 hoặc -1 */
const entry = (b: Bot, z: Realms) => Math.sign(b.g.obj(z.steps[1].grate).z - b.g.obj(z.steps[3].grate).z);

// ── Vực tối ──
function veil(b: Bot, r: FloorRoom, z: Veil): void {
  const g = b.g, p = b.p, m = p.m, team = b.team(), cloth = g.obj(z.cloth), lever = g.obj(z.lever), s = z.size;
  const walker = team.find((q) => q.id === cloth.v && cloth.st === 1) ?? team.find((q) => CLASSES[q.cls].melee) ?? team[0];
  const lo = z.z0, hi = z.z0 + z.nz * s, edge = z.dir === 1 ? lo - 1 : hi + 1;
  const row = Math.floor((m.z - lo) / s), inGrid = row >= 0 && row < z.nz;
  if (p !== walker) return guard(b, r, z, edge);
  // trên cầu thì không né: bước lệch là rơi
  if (!inGrid && b.dodge()) return;
  if (cloth.st !== 1 || cloth.v !== p.id) return useObj(b, cloth);
  // đi trước, quay mặt đánh bóng ẩn sau: hướng đi không đổi
  const swing = () => { for (const f of g.foes.values()) if (!f.dead && f.kind === 'lurker' && dist(f, m) < (CLASSES[p.cls].melee ? 2.6 : 9)) { b.face(f.x, f.z); b.tap(BTN.A); break; } };
  if (z.dir === 1 ? row >= z.nz : row < 0) return useObj(b, lever);
  const safe = (g.parts.list.find((x) => x.constructor.name === 'VeilPuzzle') as VeilPuzzle).view(p);
  if (!safe) return;
  const cell = inGrid ? row * z.nx + Math.min(z.nx - 1, Math.max(0, Math.floor((m.x - z.x0) / s))) : -1;
  const path = route(z, new Set(safe), cell);
  if (!path) return;
  const centre = (i: number): V2 => ({ x: z.x0 + ((i % z.nx) + 0.5) * s, z: lo + (Math.floor(i / z.nx) + 0.5) * s });
  const here = inGrid ? path.indexOf(cell) : -1;
  let to: V2;
  if (here < 0) {
    const a = centre(path[0]);
    const aligned = Math.abs(m.x - a.x) < 0.35 && (z.dir === 1 ? m.z < a.z : m.z > a.z);
    if (aligned) to = a;
    else if (Math.abs(m.z - (z.dir === 1 ? lo : hi)) < 0.2) to = { x: m.x, z: edge };
    else { b.go(a.x, (z.dir === 1 ? lo : hi) - z.dir * 0.38, 0.1); return; }
  } else {
    const a = centre(path[here]), c = here + 1 < path.length ? centre(path[here + 1]) : { x: a.x, z: a.z + z.dir * (s + 0.5) };
    // lệch ngang quá thì về giữa ô rồi mới rẽ, khỏi quẹt góc ô sai
    const off = Math.abs(c.x - a.x) > Math.abs(c.z - a.z) ? Math.abs(m.z - a.z) : Math.abs(m.x - a.x);
    to = off > 0.35 ? a : c;
  }
  b.go(to.x, to.z, 0.05);
  swing();
}
/** đường trong những ô an toàn, từ chỗ đang đứng (hoặc hàng lối vào) tới hàng cuối */
function route(z: Veil, safe: Set<number>, at: number): number[] | null {
  const first = z.dir === 1 ? 0 : z.nz - 1, end = z.nz - 1 - first;
  const from = new Map<number, number>(), queue: number[] = [];
  for (const i of safe.has(at) ? [at] : [...safe].filter((i) => Math.floor(i / z.nx) === first)) { from.set(i, -1); queue.push(i); }
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h], x = i % z.nx, y = Math.floor(i / z.nx);
    if (y === end) {
      const path = [i];
      for (let c = from.get(i)!; c >= 0; c = from.get(c)!) path.unshift(c);
      return path;
    }
    for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const n = c * z.nx + a;
      if (a >= 0 && a < z.nx && c >= 0 && c < z.nz && safe.has(n) && !from.has(n)) { from.set(n, i); queue.push(n); }
    }
  }
  return null;
}
/** người không đeo khăn: ở lại đầu lối vào, giữ lính */
function guard(b: Bot, r: FloorRoom, z: Veil, edge: number): void {
  const g = b.g, p = b.p, m = p.m;
  if (b.dodge()) return;
  let foe = null;
  for (const f of g.foes.values()) if (!f.dead && f.kind === 'minion' && f.spawn <= g.now && (!foe || dist(f, m) < dist(foe, m))) foe = f;
  if (!foe) { b.go((r.x0 + r.x1) / 2 + (p.id % 2 ? 2 : -2), edge - z.dir, 0.5); return; }
  const reach = CLASSES[p.cls].melee ? 2.2 : 9;
  if (dist(m, foe) > reach) b.go(foe.x, foe.z, reach);
  b.face(foe.x, foe.z);
  if (dist(m, foe) <= reach + 0.5) b.tap(BTN.A);
}

// ── Hai cõi ──
function realms(b: Bot, r: FloorRoom, z: Realms): void {
  const g = b.g, p = b.p, team = b.team(), twin = g.realmOf(z.twin), e = entry(b, z);
  const side = p.realm ? 1 : 0;
  const open = g.obj(z.glass[side]).st === 0;
  // việc kế tiếp: phiến của song đầu tiên còn đóng, hết thì tới cần gạt chưa gạt
  const step = z.steps.find((a) => g.obj(a.grate).st === 1);
  const goals = step ? [g.obj(step.plate)] : z.ends.map((id) => g.obj(id)).filter((o) => o.st === 0);
  const mine = goals.find((o) => g.realmOf(o.room) === p.realm);
  let target = mine;
  if (!mine) {
    const other = p.realm ? 0 : twin;
    // bên kia không còn ai làm được thì người đầu tiên bên này qua gương
    if (!goals.length || !open || g.alive(other).length || team[0] !== p) return;
    target = g.obj(z.glass[side]);
  } else if (team[0] !== p) return;
  // khoang 0 ở lối vào, 2 ở cuối; đổi khoang thì đi thẳng qua ô cửa của song
  const cz = (r.z0 + r.z1) / 2 + (p.realm ? z.dz : 0);
  const room = (at: V2) => { const u = (at.z - cz) * e; return u > 2.6 ? 0 : u > -2.6 ? 1 : 2; };
  const from = room(p.m), to = room(target!);
  if (from !== to) {
    const i = from < to ? from : from - 1, fwd = from < to ? 1 : -1;
    // song của bên mình: bước 1, 3 ở cõi chung, bước 0, 2 ở cõi âm
    const gate = g.obj(z.steps[(side ? 0 : 1) + i * 2].grate);
    const near = gate.z + e * fwd * 1.3;
    if (Math.abs(p.m.x - gate.x) > 0.6 && (p.m.z - gate.z) * e * fwd > MOVE.radius) { b.go(gate.x, near, 0.3); return; }
    b.go(gate.x, gate.z - e * fwd * 2, 0.1);
    return;
  }
  if (target!.kind === 'plate') b.go(target!.x, target!.z, 0.4);
  else useObj(b, target!);
}
