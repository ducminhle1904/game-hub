// Sông Bạch Hạc: bè đứng yên, cảnh trôi. Lịch đá, hàng trôi và ba ngã sông suy từ hạt của tầng, server tính và client vẽ cùng một bảng.
// Toạ độ sông: dist = bè đã trôi được bao nhiêu mét, off = tâm bè lệch khỏi giữa dòng (dương là về phía x lớn). Vật ở x của sông thì nằm ở x - off so với tâm bè.
import { rng } from '@hub/core/math.ts';
import { RAFT, SCALE } from './config.ts';
import type { FloorData, FloorRoom, ObjDef, RaftState, V2 } from './types.ts';

export interface Rock { /** dist lúc đá quét qua */ at: number; /** chỗ trên sông */ x: number }
export type GoodsKind = 'heart' | 'oil' | 'barrel';
export interface Goods { at: number; side: -1 | 1; kind: GoodsKind }
/** một ngã ba: cửa đúng, cửa treo đèn giả (ngã 2), và giữa dòng của đoạn dẫn tới nó */
export interface Fork { at: number; gate: number; fake: number; mid: number }
/** end: giữa dòng của đoạn cập bến */
export interface Course { rocks: Rock[]; goods: Goods[]; forks: Fork[]; end: number }

export const onRaft = (f: FloorData, room: number): boolean => !!f.raft?.rooms.includes(room);
export const middle = (r: FloorRoom): V2 => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
/** x của ba cửa ở mỗi ngã, so với giữa dòng của đoạn đó */
export const GATES = [-RAFT.fork.gate, 0, RAFT.fork.gate];

/** Rương chưa mở nằm trên bãi ngay trước chặng `room`: bè đi rồi thì không quay lại lấy được nữa. */
export function leftBehind(f: FloorData, objs: Iterable<ObjDef>, room: number): ObjDef | undefined {
  const { rooms, dir } = f.raft!, z = (id: number) => middle(f.rooms[id]).z * dir, prev = rooms[rooms.indexOf(room) - 1], from = prev === undefined ? -Infinity : z(prev);
  for (const o of objs) if (o.kind === 'chest' && o.st === 0 && o.z * dir > from && o.z * dir < z(room)) return o;
  return undefined;
}
/** hai đống hàng che đạn trên bè, so với tâm bè lúc chưa lật tầng (lật rồi vẫn là hai góc đối nhau) */
export const CARGO = [[-2.8, 4], [2.8, -4]] as const;

const cache = new WeakMap<FloorData, Map<number, Course>>();
/** Mọi thứ trôi tới trong một chặng. */
export function course(f: FloorData, room: number): Course {
  let m = cache.get(f);
  if (!m) cache.set(f, (m = new Map()));
  let c = m.get(room);
  if (!c) m.set(room, (c = plan(f, room)));
  return c;
}
function plan(f: FloorData, room: number): Course {
  const rand = rng((f.seed ^ Math.imul(room + 7, 0x9e3779b1)) >>> 0), r = f.rooms.find((q) => q.id === room)!, out: Course = { rocks: [], goods: [], forks: [], end: 0 };
  const end = RAFT.limit * RAFT.speed;
  if (r.puzzle?.kind === 'fork') {
    for (let i = 0; i < 3; i++) { const gate = Math.floor(rand() * 3); out.forks.push({ at: (i + 1) * RAFT.fork.len, gate, fake: (gate + 1 + Math.floor(rand() * 2)) % 3, mid: out.end }); out.end += GATES[gate]; }
    return out;
  }
  const gap = (f.raft!.slow === room ? RAFT.rock.calm : RAFT.rock.every[f.size - 1]) * RAFT.speed;
  let side = rand() < 0.5 ? -1 : 1;
  for (let at = RAFT.rock.first; at < end; at += gap) {
    out.rocks.push({ at, x: side * (RAFT.rock.x[0] + rand() * (RAFT.rock.x[1] - RAFT.rock.x[0])) });
    // đổi bên nhiều hơn là lặp lại
    if (rand() < 0.7) side = -side;
  }
  const kinds: GoodsKind[] = ['heart', 'barrel', 'heart', 'oil'];
  for (let at = RAFT.goods.first, i = Math.floor(rand() * 4); at < end; at += RAFT.goods.every, i++) out.goods.push({ at, side: rand() < 0.5 ? -1 : 1, kind: kinds[i % 4] });
  return out;
}

/** giây báo trước của vùng đá, mức Dễ lâu hơn */
export const lockDist = (warn: number): number => warn * RAFT.speed;
/** máu quái mất khi đá quét qua: nhân theo cỡ nhóm như máu của chúng, kẻo nhóm đông lùa quái vào đá mà chẳng con nào chết */
export const rockDmg = (size: number): number => RAFT.rock.foe * SCALE.hp[size - 1];
/** tâm vệt đá so với tâm bè */
export const laneAt = (rock: Rock, s: Pick<RaftState, 'off'>): number => rock.x - s.off;
/** bè đang ở ngã mấy; bằng số ngã là đã qua hết */
export const forkAt = (c: Course, dist: number): number => c.forks.filter((k) => dist >= k.at).length;
/** giữa dòng ở quãng này: qua cửa nào thì cửa đó thành giữa dòng mới */
export const midOf = (c: Course, dist: number): number => c.forks[forkAt(c, dist)]?.mid ?? c.end;
/** cửa gần nhất khi bè lệch `off` so với giữa dòng */
export const gateOf = (off: number): number => GATES.reduce((b, x, i) => (Math.abs(x - off) < Math.abs(GATES[b] - off) ? i : b), 0);
/** Ở ngã ba, nước còn chảy nhanh bao nhiêu mét nữa: từ lúc qua cửa trước tới khi cửa này sắp hiện. Ngã đầu thì chậm suốt, để tập lái. */
export const rushLeft = (c: Course, dist: number): number => { const i = forkAt(c, dist), k = c.forks[i]; return i && k ? Math.max(0, k.at - RAFT.fork.see - dist) : 0; };
/** Cửa bè sẽ vào nếu cả nhóm cứ đứng như bây giờ. v, vx: m/giây; không ai lái thì bè chỉ trôi về giữa dòng chứ không vượt qua. fast: còn chảy nhanh mấy mét nữa (rushLeft). */
export function aimOf(k: Fork, s: Pick<RaftState, 'dist' | 'off'>, v: number, vx: number, fast = 0): number {
  const rel = s.off - k.mid, left = Math.max(0, k.at - RAFT.fork.pull - s.dist), to = rel + (v > 0.2 ? vx * (fast / v + (left - fast) / Math.min(v, RAFT.speed * RAFT.fork.slow)) : 0);
  return gateOf(Math.abs(vx) <= RAFT.back + 0.05 && to * rel < 0 ? 0 : to);
}
/** đang đứng trên ván lái bên nào: -1, 1, 0 = khoảng giữa */
export const boardAt = (r: FloorRoom, x: number, w: number = RAFT.board): -1 | 0 | 1 => (x >= r.x1 - w ? 1 : x <= r.x0 + w ? -1 : 0);
/** -1..1: sức lái của nhóm, nửa nhóm đứng cùng một bên là hết cỡ. up = người còn đứng (không tính người gục, vắng mặt); foes = quái chống lại, mỗi con như một người; w = bề rộng ván lái */
export function pullOf(r: FloorRoom, up: readonly V2[], foes: readonly V2[] = [], w: number = RAFT.board): number {
  let n = 0;
  for (const p of up) n += boardAt(r, p.x, w);
  for (const f of foes) n += boardAt(r, f.x, w);
  return up.length ? Math.max(-1, Math.min(1, n / (up.length / 2))) : 0;
}
