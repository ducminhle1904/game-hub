// Chương 4, tầng 2, Đèo Rước Dâu: luật kiệu. Kiệu đi một mạch từ chân đèo vào cửa hang, mỗi phòng là một chặng của tuyến. Luật ở server/kieu.ts.
import { rng } from '@hub/core/math.ts';
import { joins, nearest, sideOf, spotAt, trackOf } from '../kieu.ts';
import type { KieuLeg, PassProp, V2 } from '../types.ts';
import { clump, lantern } from './forest.ts';
import type { Yard } from './forest.ts';
import { mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

const at = (r: Room, x: number, z: number): V2 => { const c = mid(r); return { x: c.x + x, z: c.z + z }; };
/** đá và đèn phải cách tim đường chừng này để kiệu không đè lên */
const SIDE = 3.1;

export function pass(k: Kit): Plan {
  const start = k.room('start', 'Chân Đèo', -3, 0, 6, 4);
  const a = k.room('fight', 'Dốc Thông', -3, -11, 6, 9);
  const turn = k.room('puzzle', 'Ngã Rẽ Đá', -3, -18, 6, 5, 0, { puzzle: 'turntable' });
  const camp = k.room('camp', 'Quán Nghỉ', -2, -23, 5, 3);
  const b = k.room('fight', 'Đèo Gió', -4, -34, 8, 9);
  const c = k.room('fight', 'Cửa Hang', -4, -42, 7, 6);
  const trail = (x: number, z: number, doors: [boolean, boolean]) => k.trail([0, -1, -2, -3].map((d) => [x, z + d] as const), doors);
  trail(1, 0, [false, true]); trail(-2, -11, [true, true]); trail(0, -18, [true, false]); trail(0, -23, [false, true]); trail(-3, -34, [true, true]);
  for (const r of k.rooms) { r.own = true; r.bare = true; }
  camp.gift = true;
  // cửa đầu khoá sẵn: rước được kiệu tới nơi mới mở
  k.objs[a.doors[0]].st = 1;
  a.waves = [{ snatcher: 2, caster: 1 }, { snatcher: 2, minion: 1 }, { snatcher: 2, caster: 1 }, { roller: 1, shooter: 1, caster: 1 }, { snatcher: 1, caster: 1 }];
  b.waves = [{ snatcher: 1, caster: 1 }, { roller: 1, minion: 1 }, { caster: 2 }, { roller: 1, snatcher: 1, caster: 1 }];
  c.waves = [{ snatcher: 1, caster: 1 }, { roller: 1, shooter: 1 }, { caster: 1, minion: 1 }, { snatcher: 1, caster: 1 }];
  a.early = b.early = c.early = [0.7, 1.01];

  /** cửa thứ i của phòng; điểm lệch `d` m khỏi cửa về phía trong phòng đó */
  const gap = (r: Room, i: number, d: number): V2 => { const o = k.objs[r.doors[i]]; return { x: o.x, z: o.z + Math.sign(mid(r).z - o.z) * d }; };
  const home = at(start, -5, 2), leg = (room: number, routes: V2[][], more: Partial<KieuLeg> = {}): KieuLeg => ({ room, routes, marks: [], ...more });
  const marks = (r: V2[], step: number) => { const l = trackOf(r).len, n = Math.round(l / step); return Array.from({ length: n - 1 }, (_, i) => (l * (i + 1)) / n); };
  // chân đèo: kiệu, lính đứng cạnh đường, cửa, tất cả trên một đường nhìn thấy ngay
  const dawn = [home, at(start, 3, 1), { x: k.objs[a.doors[0]].x, z: start.z0 + 1.5 }];
  const slope = [gap(a, 0, 2.5), at(a, 5, 9), at(a, -5.5, 3), at(a, 5.5, -7), { x: gap(a, 1, 0).x, z: a.z0 + 4 }, gap(a, 1, 1.5)];
  const disc = table(k, turn, gap(turn, 0, 2), gap(turn, 1, 1.5));
  const park = at(camp, 4.2, -1.2), fork = { x: gap(b, 0, 0).x, z: b.z1 - 8 }, out = gap(b, 1, 1.5);
  const short = [gap(b, 0, 2.5), fork, at(b, -1, 2), { x: out.x, z: b.z0 + 6 }, out], long = [gap(b, 0, 2.5), fork, at(b, 11, 8), at(b, 11.5, -7), at(b, 3, -12.5), { x: out.x, z: b.z0 + 4 }, out];
  // cửa hang luôn nằm ở mép xa camera, nên tầng lật dọc thì đường kiệu vòng ngược lại
  const far = k.sz, mouth = at(c, 5.5, -far * ((c.z1 - c.z0) / 2)), wait = { x: mouth.x, z: mouth.z + far * 6.5 };
  const climb = [gap(c, 0, 2.5), at(c, -9.5, 2), ...(far > 0 ? [at(c, -2, 3.5)] : [at(c, -6, -4), at(c, mouth.x - mid(c).x, -5)]), wait, { x: mouth.x, z: mouth.z - far * 3.5 }];
  const kieu = k.obj('kieu', home.x, home.z, 0, start.id), sign = k.obj('turn', fork.x - 3.4, fork.z + 1.5, 0, b.id), stop = nearest(trackOf(climb), wait).at, chest = at(b, 13, 1);
  const wide = trackOf(long), tight = trackOf(short);
  // đèn của kiệu: lớp vẽ dời nó theo kiệu (`Lights.move`)
  k.light(home.x, 2.4, home.z, 0xffb060, 6, 12, kieu);
  k.kieu = {
    rooms: [start.id, a.id, turn.id, b.id, c.id], kieu, start: { gate: a.doors[0], dummy: at(start, 0.5, 2.9) },
    legs: [
      leg(start.id, [dawn]), leg(-1, [[dawn[2], gap(a, 0, 2.5)]]),
      leg(a.id, [slope], { marks: marks(slope, 5), waves: [[2, 11, 20, 29, 38]] }), leg(-1, [[gap(a, 1, 1.5), gap(turn, 0, 2)]]),
      leg(turn.id, disc.routes), leg(-1, [[gap(turn, 1, 1.5), { x: gap(turn, 1, 0).x, z: camp.z1 - 2 }, park]]),
      leg(camp.id, [[park, { x: gap(b, 0, 0).x, z: camp.z0 + 1.5 }, gap(b, 0, 2.5)]]),
      // đường tắt dồn quái sát nhau, đường vòng thì thưa; mốc chung nằm trước ngã rẽ
      leg(b.id, [short, long], { marks: marks(short, 5).filter((m) => m < 7).concat([0.4, 0.6, 0.8].map((f) => tight.len * f)), waves: [[2, 11, 16, 21], [2, 14, 26, 38]] }), leg(-1, [[out, gap(c, 0, 2.5)]]),
      leg(c.id, [climb], { marks: [stop * 0.5, stop - 4], waves: [[2, stop - 2, stop + 12, stop + 25]] }),
    ],
    fork: { leg: 7, turn: sign, at: nearest(tight, fork).at - 3, chest: k.obj('chest', chest.x, chest.z, -90, b.id, 2), chestAt: nearest(wide, chest).at },
    gate: { leg: 9, at: stop, stairs: k.obj('stairs', mouth.x, mouth.z + far * 1.4, far > 0 ? 0 : 180, c.id) }, decor: [],
  };
  turn.puzzle = { kind: 'turntable', leg: 4, turns: disc.turns };
  return {
    name: 'Đèo Rước Dâu', spawn: spawnAt(start).map((p) => ({ x: p.x - 8, z: p.z + 1 })), themes: [], shell: 'forest', extra: ['minion'],
    furnish: (kit, r, _slots, y) => { if (r.kind === 'fight') cover(kit, r, y); if (r.kind === 'start') lantern(kit, y, at(r, -8, -2).x, at(r, 0, -3).z); scenery(kit, r); },
  };
}

/** Ba mâm: cong, cong, thẳng. Xoay sai thì hai mâm đầu dẫn vào một khúc đường cụt ngắn. Mâm đầu bày sẵn ở nấc không khớp: kiệu dừng lại trước nó, không tự chui nhầm khi chưa ai kịp nhìn. */
function table(k: Kit, r: Room, from: V2, to: V2) {
  const d = [at(r, from.x - mid(r).x, 4), at(r, to.x - mid(r).x, 4), at(r, to.x - mid(r).x, -3.4)], main = [from, ...d, to], dead = [{ x: d[0].x - 4.6, z: d[0].z }, { x: d[1].x, z: d[1].z + 4.6 }];
  const routes = [main, [from, d[0], dead[0]], [from, d[0], d[1], dead[1]]], t = trackOf(main);
  const turns = d.map((p, i) => {
    const curve = i < 2, side = (q: V2) => sideOf((q.x - p.x) * k.sx, (q.z - p.z) * k.sz), into = side(main[i]), out = side(main[i + 2]), notches = [0, 1, 2, 3], has = (v: number, s: number) => joins(curve, v).includes(s);
    const right = notches.filter((v) => has(v, into) && has(v, out)), wrong = notches.filter((v) => has(v, into) && !right.includes(v));
    return { obj: k.obj('turn', p.x, p.z, 0, r.id, 0, k.pick(notches.filter((v) => !right.includes(v) && (i > 0 || !wrong.includes(v))))), at: nearest(t, p).at, right, wrong, stub: curve ? i + 1 : 0 };
  });
  return { routes, turns };
}
/** chỗ này cách mọi tuyến kiệu của phòng ít nhất `d` m */
const clearOfRoad = (k: Kit, r: Room, p: V2, d: number): boolean => k.kieu!.legs.every((l) => l.room !== r.id || l.routes.every((t) => nearest(trackOf(t), p).off >= d));
/** tảng đá che đạn rải hai bên đường */
function cover(k: Kit, r: Room, y: Yard): void {
  const hx = (r.x1 - r.x0) / 2 - 3, hz = (r.z1 - r.z0) / 2 - 3.5;
  for (let i = 0, n = 0; i < 60 && n < 5; i++) {
    const p = at(r, k.range(-hx, hx), k.range(-hz, hz));
    if (!clearOfRoad(k, r, p, SIDE + 0.9) || k.objs.some((o) => o.room === r.id && Math.hypot(o.x - p.x, o.z - p.z) < 3.6)) continue;
    if (clump(k, y, 'boulder', p.x, p.z, 0.9, 0.9, k.pick([0, 20, 45, 70]))) n++;
  }
}
/** Cảnh của đèo, toàn bộ nằm ngoài mép phòng: hai cạnh xa camera là vách núi, phong, tượng cáo; hai cạnh gần là mép vực; lối nối là hàng torii với đèn đá. */
function scenery(k: Kit, r: Room): void {
  // ngẫu nhiên riêng: thêm bớt một món trang trí không được làm đổi chỗ đá che đạn
  const K = k.kieu!, rand = rng(r.id * 977 + Math.round(k.wild!.clumps.reduce((a, c) => a + Math.abs(c.x * 7 + c.z * 13), 0))), put = (m: PassProp, x: number, z: number, turn: number, o: { y?: number; s?: number } = {}): void => { K.decor.push({ m, x, z, r: turn, ...o }); };
  const road = K.legs.flatMap((l) => l.routes.map(trackOf)), off = (p: V2) => Math.min(...road.map((t) => nearest(t, p).off));
  const inside = (p: V2, d: number) => k.rooms.some((q) => p.x > q.x0 - d && p.x < q.x1 + d && p.z > q.z0 - d && p.z < q.z1 + d);
  // quán trà, miếu nhỏ dựa cạnh xa không có lối ra vào
  const c = mid(r), side = -k.sx, hx = (r.x1 - r.x0) / 2, look = side < 0 ? 90 : -90;
  if (r.kind === 'camp') { put('tea_stall', c.x + side * (hx + 1.5), c.z + 1.6, look); put('wayside', c.x + side * (hx + 1), c.z - 3, look); }
  // camera nhìn từ phía +x, +z của tầng đã lật
  for (const [ax, far] of [['x', -k.sx], ['x', k.sx], ['z', -k.sz], ['z', k.sz]] as const) {
    const along = ax === 'x' ? [r.z0, r.z1] : [r.x0, r.x1], edge = ax === 'x' ? (far < 0 ? r.x0 : r.x1) : far < 0 ? r.z0 : r.z1, back = far === (ax === 'x' ? -k.sx : -k.sz);
    /** hướng mặt món: vào trong phòng, hay ra ngoài với mép vực */
    const face = ((Math.atan2(ax === 'x' ? -far : 0, ax === 'z' ? -far : 0) * 180) / Math.PI + (back ? 0 : 180) + 360) % 360;
    const n = Math.floor((along[1] - along[0] + 2) / 6), from = (along[0] + along[1]) / 2 - ((n - 1) * 6) / 2;
    for (let i = 0; i < n; i++) {
      const t = from + i * 6, spot = (d: number, slip = 0): V2 => (ax === 'x' ? { x: edge + far * d, z: t + slip } : { x: t + slip, z: edge + far * d });
      if (!back) { const p = spot(0.75); if (off(p) > 4.6 && !inside(p, 0.3)) put('ledge', p.x, p.z, face, { y: -0.3 }); continue; }
      const p = spot(2.6, (rand() - 0.5)), pick = rand();
      if (off(p) < 6.5 || inside(p, 1.5) || K.decor.some((d) => (d.m === 'tea_stall' || d.m === 'wayside') && Math.hypot(d.x - p.x, d.z - p.z) < 5)) continue;
      // lệch góc, lệch cỡ lấy từ chính `pick`: gọi thêm rand() là mọi món phía sau đổi chỗ
      if (pick < 0.62) {
        put(pick < 0.34 ? 'cliff_a' : 'cliff_b', p.x, p.z, face + ((pick * 31) % 1) * 30 - 15, { s: 0.86 + ((pick * 53) % 1) * 0.14 });
        // lớp vách cao phía sau, so le nửa bước: lấp khe giữa các cụm, không thì trông như mấy tảng đá rời
        for (const slip of [-3, 3]) { const q = spot(5.2, slip); if (off(q) > 7 && !inside(q, 3.5) && !k.rooms.some((o) => o !== r && q.x > o.x0 - 7 && q.x < o.x1 + 7 && q.z > o.z0 - 7 && q.z < o.z1 + 7) && !K.decor.some((d) => Math.hypot(d.x - q.x, d.z - q.z) < 2)) put('cliff_b', q.x, q.z, face + slip * 4); }
      } else if (pick < 0.8) { const q = spot(3.2); put('maple', q.x, q.z, Math.floor(rand() * 360)); }
      else { const q = spot(1.3); put(pick < 0.9 ? 'fox_statue' : 'toro', q.x, q.z, face); if (pick >= 0.9) k.light(q.x, 1.6, q.z, 0xffb060, 3, 8); }
    }
  }
  if (r.id !== K.rooms[0]) return;
  // lối nối giữa các phòng: kiệu đi dưới hàng cổng đỏ, mỗi cổng một cặp đèn đá xen kẽ
  for (const l of K.legs) {
    if (l.room >= 0) continue;
    const t = trackOf(l.routes[0]), gates = Math.max(1, Math.round((t.len - 4) / 3.4));
    for (let i = 0; i < gates; i++) {
      const a = spotAt(t, t.len / 2 + (i - (gates - 1) / 2) * 3.4), turn = (a.yaw * 180) / Math.PI, by = (d: number, f: number): V2 => ({ x: a.x + Math.cos(a.yaw) * d + Math.sin(a.yaw) * f, z: a.z - Math.sin(a.yaw) * d + Math.cos(a.yaw) * f });
      // sát cửa thì thôi: khung cửa đã là một cổng rồi (stage-forest.ts)
      if (!inside(a, 2.2)) put('torii', a.x, a.z, turn);
      if (i % 2) continue;
      const q = by(i % 4 ? 3.1 : -3.1, 1.7); if (!inside(q, 0.3)) { put('toro', q.x, q.z, turn); k.light(q.x, 1.6, q.z, 0xffb060, 3, 8); }
    }
  }
  // miệng hang: cặp tượng cáo và dây thừng thiêng
  const last = k.objs[K.gate.stairs], far = k.sz, turn = far > 0 ? 0 : 180;
  for (const s of [-1, 1]) put('fox_statue', last.x + s * 7.2, last.z - far * 2.6, turn, { s: 1.25 });
  put('shimenawa', last.x, last.z - far * 0.9, turn, { y: 6.1, s: 1.15 });
}
export type { PassProp };
