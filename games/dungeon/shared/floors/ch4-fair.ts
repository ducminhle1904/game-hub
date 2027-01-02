// Chương 4, tầng 1, Hội Cầu Đêm: luật quả cầu. Cổng Hội dạy đánh cầu vào hố, hai trận tranh cầu, câu đố Đưa Cầu, cuối tầng là bến kiệu. Luật ở server/ball.ts.
import { CELL } from '../config.ts';
import type { FairProp, V2 } from '../types.ts';
import { spots, mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Yard } from './forest.ts';
import type { Kit, Room } from './kit.ts';

const WARM = 0xffb060;
/** sân câu đố do máy tìm (tools/ball.ts --putt): chỗ đặt cầu, ba hố, cọc chắn [x, z, nửa cạnh x, nửa cạnh z, độ]; không hố nào đánh thẳng tới được */
export const PUTT = {
  tee: [-1, 5.5], goals: [[-8.5, -6.5], [8.5, 0], [1, -7]],
  posts: [[-4.5, 0, 0.5, 0.5, 0], [3.5, 3, 0.5, 0.5, 0], [0, -1, 0.5, 0.5, 0]],
} as { tee: [number, number]; goals: [number, number][]; posts: [number, number, number, number, number][] };

export function fair(k: Kit): Plan {
  const start = k.room('start', 'Cổng Hội', -3, 0, 6, 3);
  const a = k.room('fight', 'Sân Cầu', -3, -7, 6, 5);
  const putt = k.room('puzzle', 'Đưa Cầu', -3, -14, 6, 5, 0, { puzzle: 'putt' });
  const camp = k.room('camp', 'Hàng Quán', -2, -19, 5, 3);
  const b = k.room('fight', 'Trận Chung Kết', -5, -26, 8, 5);
  const exit = k.room('exit', 'Bến Kiệu', -4, -32, 5, 4);
  const walks: [number, number][] = [], trail = (x: number, z: number, doors: [boolean, boolean]) => { walks.push([x, z]); k.trail([0, -1, -2, -3].map((d) => [x, z + d] as const), doors); };
  trail(1, 0, [false, true]); trail(-2, -7, [true, true]); trail(1, -14, [true, false]); trail(-1, -19, [false, true]); trail(-2, -26, [true, false]);
  for (const r of k.rooms) r.own = true;
  for (const r of [start, a, putt, b]) r.bare = true;
  camp.gift = exit.gift = true;
  // cửa đầu khoá sẵn: cầu vào hố hội mới mở
  k.objs[a.doors[0]].st = 1;
  k.ball = { rooms: [start.id, a.id, putt.id, b.id], row: [], gate: a.doors[0], decor: [], white: [], scene: { room: exit.id, kieu: { x: 0, z: 0, r: 0 }, path: [] } };
  a.waves = [{ minion: 4, shooter: 1 }, { minion: 3, shooter: 2 }, { masker: 2, guard: 1, minion: 1 }, { wrestler: 1, guard: 1, minion: 2 }];
  a.early = [0.7, 0.7];
  b.waves = [{ minion: 2, guard: 1, wrestler: 1 }, { masker: 2, guard: 1 }, { wrestler: 1, caster: 1, guard: 1 }];
  return {
    name: 'Hội Cầu Đêm', spawn: spawnAt(start).map((p) => ({ x: p.x - 8, z: p.z - 1 })), themes: [], shell: 'forest', extra: ['minion'],
    furnish: (kit, r, _slots, y) => { if (r === start) { lesson(kit, r); for (const [x, z] of walks) lamps(kit, (x + 0.5) * CELL, (z - 1) * CELL); } else if (r === a) court(kit, r, 8.4, 3.4, [[3.6, -4.6], [-3.6, 4.6], [3.4, 4.9], [-3.4, -4.9]]); else if (r === putt) putting(kit, r); else if (r === b) court(kit, r, 12, 0, [[5.4, -4.6], [-5.4, 4.6], [5.4, 4.6], [-5.4, -4.6], [0, -6.2], [0, 6.2]]); else if (r === camp) market(kit, r, y); else if (r === exit) quay(kit, r, y); if (r !== start && r !== exit) singers(kit, r); if (r === a || r === b || r === putt) crowd(kit, r); },
  };
}
const at = (r: Room, x: number, z: number): V2 => { const c = mid(r); return { x: c.x + x, z: c.z + z }; };
function deco(k: Kit, r: Room, m: FairProp, x: number, z: number, turn = 0, y?: number): void { k.ball!.decor.push({ m, ...at(r, x, z), r: turn, ...(y !== undefined && { y }) }); }
/** cọc đèn: dội cầu, che đạn */
function post(k: Kit, r: Room, x: number, z: number, hx = 0.5, hz = 0.5, turn = 0): void {
  const p = at(r, x, z);
  k.solids.push({ ...p, hx, hz, r: turn });
  deco(k, r, 'post', x, z, turn); k.light(p.x, 1.9, p.z, WARM, 5.5, 8);
}
function ball(k: Kit, r: Room, x: number, z: number): number { const p = at(r, x, z); return k.obj('ball', p.x, p.z, 0, r.id); }
function goal(k: Kit, r: Room, x: number, z: number, v: 0 | 1, turn = 0): number { const p = at(r, x, z); return k.obj('goal', p.x, p.z, turn, r.id, 0, v); }

/** Cổng Hội: quả cầu, ba lính đứng thành hàng, rồi tới hố hội, tất cả trên một đường thẳng trước mặt người vừa vào. */
function lesson(k: Kit, r: Room): void {
  ball(k, r, -4.4, 0); goal(k, r, 8, 0, 0, -90);
  k.ball!.row = [-1.5, 0, 1.5].map((z) => at(r, 1.6, z));
  // cổng torii sau lưng người vừa vào; cạnh đó mà quay về camera thì cổng bị hạ, nên dời sang cạnh bên ở phía xa
  const [side, at0]: [Side, number] = k.sx > 0 ? ['w', 0] : [k.sz > 0 ? 'n' : 's', -9.5];
  rim(k, r, side, at0, 'fair_gate', 2); rim(k, r, 'n', side === 'n' ? -3 : -7.5, 'stall_lamp', 2.1); rim(k, r, 'e', -3, 'stall_toy', 2.1); rim(k, r, 'e', 3, 'flagpole', 1.4); rim(k, r, 's', side === 's' ? -4 : -8, 'pennant', 1.3); rim(k, r, 's', 8, 'pennant', 1.3);
  for (const t of [-7, 0, 7]) for (const s of ['n', 's'] as const) if (s !== side || t >= 0) rim(k, r, s, t, 'lanterns', 0.9, 4.2);
}
/** Sân đánh: hai hố ở hai đầu sân, lệch nhau `gz` m, cọc đèn rải giữa. */
function court(k: Kit, r: Room, gx: number, gz: number, posts: [number, number][]): void {
  const s = k.rand() < 0.5 ? 1 : -1;
  ball(k, r, 0, 0);
  goal(k, r, -s * gx, -gz, 0, s * 90); goal(k, r, s * gx, gz, 1, -s * 90);
  for (const [x, z] of posts) post(k, r, x, z);
  r.spots = spots(r);
}
function putting(k: Kit, r: Room): void {
  const tee = ball(k, r, ...PUTT.tee), goals = PUTT.goals.map(([x, z]) => goal(k, r, x, z, 0));
  for (const p of PUTT.posts) post(k, r, ...p);
  r.puzzle = { kind: 'putt', ball: tee, goals };
}
/** một cặp đèn đá hai bên lối đi giữa hai phòng */
function lamps(k: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) k.ball!.decor.push({ m: 'toro', x: x + s * 2.8, z, r: -s * 90 });
  k.light(x, 2, z, WARM, 4, 8);
}
type Side = 'n' | 's' | 'w' | 'e';
/** Món có hộp chắn, lưng áp sát mép sân nên không sinh khe kẹt sau lưng. Từ chỗ muốn đặt `t` dò dần sang hai bên tới chỗ `Yard` nhận và không chắn cửa. Trả chỗ đã đặt, tính từ giữa phòng. */
function solid(k: Kit, r: Room, y: Yard, m: FairProp, side: Side, t: number, hx: number, hz: number): V2 {
  const w = (r.x1 - r.x0) / 2, h = (r.z1 - r.z0) / 2;
  for (let i = 0; i < 40; i++) {
    const u = t + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, flat = side === 'n' || side === 's';
    if (Math.abs(u) > (flat ? w : h) - hx - 0.6) continue;
    const [x, z, turn] = side === 'n' ? [u, hz - h, 0] : side === 's' ? [u, h - hz, 180] : side === 'w' ? [hz - w, u, 90] : [w - hz, u, -90], box = { ...at(r, x, z), hx, hz, r: turn };
    if (k.objs.some((o) => o.kind === 'door' && Math.hypot(o.x - box.x, o.z - box.z) < hx + 2.4) || !y.add(box)) continue;
    k.solids.push(box); deco(k, r, m, x, z, turn);
    return { x, z };
  }
  // hết chỗ thì thiếu món, không làm hỏng trận; test canh việc này
  return { x: t, z: 0 };
}
/** đồ của hội đứng ngoài mép, sau lưng khán đài bóng đèn: `side` là cạnh nào của phòng, `t` lệch dọc cạnh đó; sát lối ra vào thì thôi */
function rim(k: Kit, r: Room, side: Side, t: number, m: FairProp, out = 1.9, y?: number): void {
  const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2;
  const [x, z, turn] = side === 'n' ? [t, -hz - out, 0] : side === 's' ? [t, hz + out, 180] : side === 'w' ? [-hx - out, t, 90] : [hx + out, t, -90];
  const p = at(r, x, z);
  if (k.objs.some((o) => o.kind === 'door' && Math.hypot(o.x - p.x, o.z - p.z) < 5.5)) return;
  deco(k, r, m, x, z, turn, y);
}
/** Vành hội quanh sân: cờ phướn, dây đèn, quán. Dày ở hai cạnh bên, thưa ở hai cạnh có lối đi. */
function crowd(k: Kit, r: Room): void {
  const hz = (r.z1 - r.z0) / 2, hx = (r.x1 - r.x0) / 2;
  for (const side of ['w', 'e'] as const) {
    rim(k, r, side, -hz * 0.5, side === 'w' ? 'stall_toy' : 'stall_lamp', 2.1); rim(k, r, side, hz * 0.5, side === 'w' ? 'stall_food' : 'stall_toy', 2.1);
    rim(k, r, side, 0, 'pennant', 1.2); rim(k, r, side, hz * 0.9, 'flagpole', 1.4);
    rim(k, r, side, 0, 'lanterns', 0.9, 4.2);
  }
  for (const side of ['n', 's'] as const) for (const t of [-0.72, 0, 0.72]) { rim(k, r, side, t * hx, 'lanterns', 0.9, 4.2); rim(k, r, side, (t + 0.3) * hx, t ? 'pennant' : 'flagpole', 1.3); }
}
/** Hàng Quán: quán hàng hai bên bếp lửa, giá mặt nạ, trống hội. */
function market(k: Kit, r: Room, y: Yard): void {
  solid(k, r, y, 'stall_food', 'n', -1.2, 1.7, 0.8); solid(k, r, y, 'stall_lamp', 'n', 4.6, 1.6, 0.8);
  solid(k, r, y, 'stall_toy', 's', -5.4, 1.7, 0.8); solid(k, r, y, 'mask_rack', 's', -0.6, 1.2, 0.4);
  solid(k, r, y, 'drum_big', 'w', 0.6, 1.2, 0.6);
  for (const t of [-5, 1, 6.5]) rim(k, r, 'n', t, 'lanterns', 0.9, 4.2);
  rim(k, r, 'e', 0, 'flagpole', 1.4); rim(k, r, 'w', -3, 'pennant', 1.2); rim(k, r, 's', 6, 'pennant', 1.3);
}
/** Bến Kiệu: kiệu hoa đỗ sâu trong bến, cửa kiệu quay về phía con đường từ sương ra; giá phơi da và quán nước nằm cùng hàng. */
function quay(k: Kit, r: Room, y: Yard): void {
  const z = -4.6, kieu = { ...at(r, 5.6, z), r: -90 }, box = { ...kieu, hx: 1.1, hz: 1.5 };
  y.add(box); k.solids.push(box);
  // người áo trắng và con cọp dừng ngay trước giá phơi da
  const rack = solid(k, r, y, 'hide_rack', 'n', -3.4, 1.5, 0.4); solid(k, r, y, 'tea_stall', 'w', 3.4, 1.7, 0.9);
  // chặng cuối dừng trước tâm kiệu 1 m: thân cọp dài, đi tới tâm là đầu xuyên vách bên kia
  k.ball!.scene = { room: r.id, kieu, path: [at(r, -8.8, z), at(r, rack.x, z), at(r, 3.4, z), at(r, 4.6, z)] };
  rim(k, r, 'e', 2, 'flagpole', 1.4); rim(k, r, 'w', -6, 'pennant', 1.2); rim(k, r, 'n', -4, 'lanterns', 0.9, 4.2);
  // đường lên đền mở ra sau lưng kiệu. Cổng cao 5 m nên chỉ dựng ở cạnh xa camera; kiệu nằm góc gần thì cổng ở đầu đường cọp đi ra
  const [side, t]: [Side, number] = k.sz > 0 ? ['n', 5.6] : k.sx < 0 ? ['e', z] : ['w', z];
  rim(k, r, side, t, 'torii', 2.2); for (const out of [4.6, 6.6]) rim(k, r, side, t, 'torii_small', out);
  for (const s of [-1, 1]) rim(k, r, side, t + s * 3.5, 'fox_statue', 1.3);
  const p = at(r, 2.8, -6.6); k.light(p.x, 2.4, p.z, WARM, 4, 9);
}
/** người áo trắng đứng hát: mỗi phòng hai góc chéo nhau, trong mép một chút để người chơi lại gần được */
function singers(k: Kit, r: Room): void {
  const hx = (r.x1 - r.x0) / 2 - 1.1, hz = (r.z1 - r.z0) / 2 - 1.1;
  for (const s of [-1, 1]) k.ball!.white.push({ ...at(r, s * hx, s * hz), room: r.id });
}
