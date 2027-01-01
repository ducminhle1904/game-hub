// Luật cây đổ: nhát, hướng, vùng báo trùng chỗ nằm, không bịt lối, không kẹt ai, mọc lại, vào lại giữa chừng, Lợn Lòi húc cây, câu đố Dựng Lối.
import { describe, expect, it } from 'vitest';
import { rng } from '@hub/core/math.ts';
import { BOAR, CLASS_IDS, DT, ENEMIES, FELL, PUZZLE } from '../shared/config.ts';
import { awayFrom, crushZone, fellYaw, fordLand, fordTurn, trunkBox, type FordDef } from '../shared/fell.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { FloorRoom, GameEvent, ObjDef, V2 } from '../shared/types.ts';
import { World } from '../shared/world.ts';
import { Fell } from '../server/fell.ts';
import type { Player } from '../server/player.ts';
import type { Sim } from '../server/sim.ts';
import { setupRun } from '../tools/run.ts';

/** tầng 1 chương 3, mọi phòng coi như đã xong nên không tự thả quái; người bất tử */
function grove(size = 1, seed = 3) {
  const t = setupRun(CLASS_IDS.slice(0, size), seed, 1, undefined, false, 3), g = t.g;
  g.enterFloor(1);
  for (const r of g.floor.rooms) g.done.add(r.id);
  const fell = (g as unknown as { parts: { list: unknown[] } }).parts.list.find((p): p is Fell => p instanceof Fell)!;
  const players = g.players(), events: GameEvent[] = [], emit = g.ev;
  g.ev = (e) => { events.push(e); emit.call(g, e); };
  for (const p of players) p.invulnUntil = Infinity;
  const tick = (sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { t.clock.now += DT; g.tick(); each?.(); } };
  const room = (kind: FloorRoom['kind'] | 'ford') => g.floor.rooms.find((r) => (kind === 'ford' ? r.puzzle?.kind === kind : r.kind === kind))!;
  const trees = (r: FloorRoom) => g.floor.objs.filter((o) => o.kind === 'tree' && o.room === r.id && !g.floor.fell!.hide.includes(o.id)).map((o) => g.obj(o.id));
  const put = (p: Player, x: number, z: number) => { p.m.x = x; p.m.z = z; p.m.kx = p.m.kz = 0; };
  /** đánh đủ nhát từ phía `from` rồi chờ chốt hướng */
  const chop = (o: ObjDef, from: V2) => { for (let i = 0; i < FELL.hits; i++) fell.struck(o, players[0], undefined, { from }); tick(0.6, () => undefined); };
  return { t, g, fell, players, events, tick, room, trees, put, chop };
}
const fallen = (events: GameEvent[]) => events.filter((e) => e.k === 'fell');

describe('cây đổ', () => {
  it('ba nhát thường, đòn nặng tính hai; đổ về phía đối diện người đánh nhát cuối', () => {
    const s = grove(), o = s.trees(s.room('start'))[0];
    s.fell.struck(o, s.players[0], undefined, { from: { x: o.x + 2, z: o.z } });
    expect([o.st, o.v]).toEqual([0, 1]);
    s.fell.struck(o, s.players[0], undefined, { from: { x: o.x + 2, z: o.z }, heavy: true });
    s.tick(0.1);
    expect([o.st, fellYaw(o.v)]).toEqual([1, (Math.PI * 3) / 2]);
  });
  it('smash: thân nằm vỡ thành đã mất và lối mở lại; cây đứng, cây đang đổ thì bỏ qua', () => {
    const s = grove(), [o, other] = s.trees(s.room('fight'));
    s.fell.smash(other); expect(other.st).toBe(0);
    s.chop(o, { x: o.x + 2, z: o.z }); s.fell.smash(o); expect(o.st).toBe(1);
    s.tick(FELL.warn + 0.1); expect(o.st).toBe(3);
    const b = trunkBox(s.g.floor, o, o.v); expect(s.g.world.free(b.x, b.z, 0.3)).toBe(false);
    s.fell.smash(o); expect([o.st, s.g.world.free(b.x, b.z, 0.3)]).toEqual([2, true]);
  });
  it('vùng báo hiện sau khi đã chốt hướng và trùng đúng chỗ thân nằm; mọi cây của 12 hạt', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = grove(1, seed), rand = rng(seed);
      for (const o of s.trees(s.room('fight'))) {
        const a = rand() * 6.283, seen = s.g.teles.length;
        s.chop(o, { x: o.x + Math.sin(a) * 2, z: o.z + Math.cos(a) * 2 });
        const [tele, ...more] = s.g.teles.slice(seen), v = o.v;
        expect([o.st, more.length]).toEqual([1, 0]);
        expect([tele.o.x, tele.o.z, tele.o.yaw, tele.o.shape]).toEqual([o.x, o.z, fellYaw(v), crushZone(s.g.floor, o, v)]);
        s.tick(FELL.warn + 0.1);
        expect(o.v).toBe(v);
        if (o.st !== 3) continue;
        // hộp thân của cả hai phía nằm trọn trong vùng báo, cùng trục
        const box = trunkBox(s.g.floor, o, v), z = crushZone(s.g.floor, o, v), solid = s.g.world.solids.find((b) => b.obj === o.id)!;
        expect([solid.x, solid.z, solid.hx, solid.hz, solid.low]).toEqual([box.x, box.z, box.hx, box.hz, true]);
        expect(z.k === 'line' && Math.hypot(box.x - o.x, box.z - o.z) + box.hz <= z.l + 1e-6 && box.hx * 2 <= z.w).toBe(true);
      }
    }
  });
  it('đốn bừa cả sân: không cắt lối giữa các cửa, không chắn rương, không ai kẹt; 10 hạt, 4 cỡ nhóm', () => {
    let falls = 0;
    for (let seed = 1; seed <= 10; seed++) for (const size of [1, 2, 3, 4]) {
      const s = grove(size, seed), rand = rng(seed * 7 + size), g = s.g;
      for (const r of g.floor.rooms.filter((q) => q.kind === 'fight')) for (const o of s.trees(r).sort(() => rand() - 0.5)) {
        const a = rand() * 6.283;
        s.chop(o, { x: o.x + Math.sin(a) * 2, z: o.z + Math.cos(a) * 2 });
        // mọi người dồn vào đúng vùng sắp bị đè, ở chỗ đi bộ tới được
        const open = spread(g.world, r, doorway(g, r)[0]), inside = (x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
        for (const p of s.players) s.put(p, doorway(g, r)[0].x, doorway(g, r)[0].z);
        for (const p of s.players) for (let k = 0; k < 60; k++) { const d = rand() * 8, w = (rand() - 0.5) * 2, yaw = fellYaw(o.v), x = o.x + Math.sin(yaw) * d + Math.cos(yaw) * w, z = o.z + Math.cos(yaw) * d - Math.sin(yaw) * w; if (inside(x, z) && g.world.free(x, z, 0.45) && open(x, z, 0)) { s.put(p, x, z); break; } }
        s.tick(FELL.warn + 0.1);
        falls++;
        const ok = spread(g.world, r, doorway(g, r)[0]), tag = `hạt ${seed} cỡ ${size} ${r.name}`;
        for (const q of doorway(g, r)) expect(ok(q.x, q.z), `${tag} lối ${q.x},${q.z}`).toBe(true);
        for (const p of s.players) { expect(g.world.free(p.m.x, p.m.z, 0.4), `${tag} người nằm trong vật`).toBe(true); expect(ok(p.m.x, p.m.z), `${tag} người bị nhốt`).toBe(true); }
        for (const c of g.floor.objs) if (c.kind === 'chest' && c.room === r.id) expect([0, 1, 2, 3, 4, 5, 6, 7].some((i) => ok(c.x + Math.sin((i * Math.PI) / 4) * 1.5, c.z + Math.cos((i * Math.PI) / 4) * 1.5)), `${tag} rương`).toBe(true);
      }
    }
    expect(falls).toBeGreaterThan(400);
  }, 60_000);
  it('thân nằm chắn chân, không chắn đạn; quái dưới thân mất máu và choáng', () => {
    const s = grove(), o = s.trees(s.room('start'))[0], yaw = fellYaw(6), f = s.g.spawn('minion', o.x + 4, o.z, o.room);
    f.spawn = 0; f.ai.hold = true; f.hp = f.mhp = 1e4;
    s.chop(o, { x: o.x - 2, z: o.z });
    expect(o.v).toBe(6);
    while (o.st === 1) s.tick(DT);
    expect(f.hp).toBeLessThan(1e4); expect(f.stun).toBeGreaterThan(s.g.now);
    const mid = { x: o.x + Math.sin(yaw) * 2, z: o.z + Math.cos(yaw) * 2 };
    expect([s.g.world.free(mid.x, mid.z, 0.4), s.g.world.los({ x: mid.x, z: mid.z - 2 }, { x: mid.x, z: mid.z + 2 })]).toEqual([false, true]);
  });
  it('hết cây giữa trận thì 20 giây sau mọc lại đủ; cả nhóm gục thì cây về như đầu phòng', () => {
    const s = grove(), r = s.room('fight'), list = s.trees(r), c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    s.put(s.players[0], c.x, c.z);
    s.g.active = r; s.g.done.delete(r.id);
    const foe = s.g.spawn('minion', c.x + 3, c.z, r.id); foe.hp = foe.mhp = 1e9; foe.ai.hold = true;
    for (const o of list) if (o.st === 0) { s.chop(o, { x: o.x + 1, z: o.z + 1 }); s.tick(FELL.warn + 0.1); }
    expect(list.every((o) => o.st >= 2)).toBe(true);
    s.tick(FELL.regrow - 3); expect(list.some((o) => o.st === 0)).toBe(false);
    s.tick(4); expect(list.map((o) => [o.st, o.v])).toEqual(list.map(() => [0, 0]));
    s.chop(list[0], { x: list[0].x + 1, z: list[0].z }); expect(list[0].st).toBe(1);
    for (const p of s.players) { p.invulnUntil = 0; p.hp = 0; p.life = 'ghost'; }
    s.tick(6);
    expect(list.map((o) => [o.st, o.v])).toEqual(list.map(() => [0, 0]));
  });
  it('vào lại giữa lúc cây đang đổ: nhận đúng trạng thái, giờ chạm đất và vùng báo', () => {
    const s = grove(), o = s.trees(s.room('start'))[0], got: GameEvent[] = [];
    s.chop(o, { x: o.x - 2, z: o.z });
    const first = fallen(s.events)[0];
    s.g.evTo = (_p, e) => { got.push(e); };
    s.fell.resync(s.players[0]);
    expect(got[0]).toEqual(first);
    expect(got[1]).toMatchObject({ k: 'tele', x: o.x, z: o.z, yaw: fellYaw(o.v), t1: first.t1, shape: crushZone(s.g.floor, o, o.v) });
    expect(o).toMatchObject({ st: 1, v: first.v });
  });
});

describe('Lợn Lòi', () => {
  it('cào đất 0,9 giây rồi húc thẳng tối đa 9 m; trúng cây thì cây đổ theo hướng húc, nó choáng', () => {
    const s = grove(), g = s.g, r = s.room('fight'), p = s.players[0];
    // cây có đủ chỗ trống phía trước cho con thú lấy đà, người nấp ngay sau cây
    const spot = s.trees(r).flatMap((o) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ o, x: Math.sin((i * Math.PI) / 4), z: Math.cos((i * Math.PI) / 4) })))
      .find(({ o, x, z }) => [2, 3, 4, 5].every((d) => g.world.free(o.x - x * d, o.z - z * d, 1)) && g.world.free(o.x + x * 1.1, o.z + z * 1.1, 0.45))!;
    const { o, x, z } = spot, f = g.spawn('boar', o.x - x * 4.6, o.z - z * 4.6, r.id);
    f.spawn = 0; f.hp = f.mhp = 1e5;
    s.put(p, o.x + x * 1.1, o.z + z * 1.1);
    const los = g.world.los; g.world.los = () => true;
    g.active = r;
    const at = { x: f.x, z: f.z };
    let from = 0;
    s.tick(4, () => { s.put(p, o.x + x * 1.1, o.z + z * 1.1); if (!from && f.leap) from = f.leap.t0; });
    g.world.los = los;
    const tele = s.events.find((e): e is Extract<GameEvent, { k: 'tele' }> => e.k === 'tele' && e.shape.k === 'line' && e.shape.w === BOAR.w)!;
    expect(from - tele.t0).toBeCloseTo(ENEMIES.boar.windup, 1);
    expect(ENEMIES.boar.windup).toBe(0.9);
    expect(Math.hypot(f.x - at.x, f.z - at.z)).toBeLessThanOrEqual(BOAR.len + 0.01);
    const e = fallen(s.events)[0];
    expect(e.obj).toBe(o.id);
    expect(Math.cos(fellYaw(e.v) - Math.atan2(x, z))).toBeGreaterThan(0);
    expect(s.events.some((q) => q.k === 'stagger' && q.id === f.id)).toBe(true);
  });
});

describe('Dựng Lối', () => {
  const MELEE = 2.6, RANGED = 15;
  interface State { one: boolean; two: boolean; thorn: boolean }
  const key = (s: State) => `${+s.one}${+s.two}${+s.thorn}`;
  /** mọi trạng thái đi tới được và các bước từ nó; thân sai khấc mục đi sau 8 giây nên quay về đúng trạng thái cũ */
  function explore(seed: number, reach: number): Map<string, { s: State; next: Set<string> }> {
    const f = buildFloor(1, seed, 1, 3), r = f.rooms.find((q) => q.puzzle?.kind === 'ford')!, z = r.puzzle as FordDef, doors = r.doors.map((d) => f.objs[d]);
    const entry = doors.sort((a, b) => Math.hypot(a.x - f.spawn[0].x, a.z - f.spawn[0].z) - Math.hypot(b.x - f.spawn[0].x, b.z - f.spawn[0].z))[0];
    const out = new Map<string, { s: State; next: Set<string> }>(), todo: State[] = [{ one: false, two: false, thorn: false }];
    for (const s of todo) {
      if (out.has(key(s))) continue;
      const next = new Set<string>(), w = new World(f);
      out.set(key(s), { s, next });
      for (const d of doors) w.setObj([d.id, 0, 0, d.x, d.z]);
      if (s.one) { w.setObj([z.links[0].notch, 1, 0, 0, 0]); w.setObj([z.links[0].tree, 3, z.links[0].v, 0, 0]); }
      if (s.two) { w.setObj([z.links[1].notch, 1, 0, 0, 0]); w.setObj([z.links[1].tree, 3, z.links[1].v, 0, 0]); }
      if (s.thorn) w.setObj([z.thorn, 2, 0, 0, 0]);
      const ok = spread(w, r, entry);
      for (const id of z.trees) {
        const o = f.objs[id];
        if ((id === z.links[0].tree && s.one) || (id === z.links[1].tree && s.two)) continue;
        for (let x = r.x0; x <= r.x1; x += 0.25) for (let q = r.z0; q <= r.z1; q += 0.25) {
          const d = Math.hypot(o.x - x, o.z - q);
          if (d > reach || d < 0.8 || !ok(x, q, 0) || !w.los({ x, z: q }, { x: o.x + ((x - o.x) / d) * 0.8, z: o.z + ((q - o.z) / d) * 0.8 })) continue;
          const v = fordTurn(z, id, awayFrom(o, { x, z: q })), hit = fordLand(f, z, id, v), to = { one: s.one || hit.notch === z.links[0].notch, two: s.two || hit.notch === z.links[1].notch, thorn: s.thorn || hit.thorn };
          if (key(to) !== key(s) && !next.has(key(to))) { next.add(key(to)); todo.push(to); }
        }
      }
    }
    return out;
  }
  it.each([['đánh gần', MELEE], ['đánh xa', RANGED]] as const)('duyệt hết trạng thái khi %s: trạng thái nào cũng còn đường tới lúc xong; 4 kiểu lật', (_name, reach) => {
    const flips = new Set<string>();
    for (let seed = 1; flips.size < 4; seed++) {
      const f = buildFloor(1, seed, 1, 3), a = f.rooms.find((q) => q.kind === 'start')!, b = f.rooms.find((q) => q.kind === 'boss')!, flip = `${Math.sign(a.x0 + a.x1 - b.x0 - b.x1)},${Math.sign(a.z0 - b.z0)}`;
      if (flips.has(flip)) continue;
      flips.add(flip);
      const all = explore(seed, reach), won = (k: string) => { const { s } = all.get(k)!; return s.one && s.two; };
      expect([...all.keys()].some(won), `hạt ${seed} có lời giải`).toBe(true);
      for (const from of all.keys()) {
        const seen = new Set([from]);
        for (const k of seen) for (const n of all.get(k)!.next) seen.add(n);
        expect([...seen].some(won), `hạt ${seed} ngõ cụt ở ${from}`).toBe(true);
      }
      // đánh gần thì phải đè nát bụi gai trước mới đứng được chỗ đốn cây hai
      if (reach === MELEE) expect([...all.values()].filter(({ s, next }) => !s.thorn && [...next].some((k) => k[1] === '1' && !s.two)).length).toBe(0);
    }
  }, 60_000);
  it('thân sai khấc 8 giây sau mục và mọc lại; đúng khấc thì ở lại thành cầu; đủ hai khấc là xong', () => {
    const s = grove(), g = s.g, r = s.room('ford'), z = r.puzzle as FordDef, [a, b] = z.links;
    const from = (id: number, v: number) => { const o = g.obj(id); return { x: o.x - Math.sin(fellYaw(v)) * 2, z: o.z - Math.cos(fellYaw(v)) * 2 }; };
    g.active = r; g.done.delete(r.id);
    s.put(s.players[0], (r.x0 + r.x1) / 2, g.obj(a.tree).z);
    s.chop(g.obj(a.tree), from(a.tree, a.v + 6)); s.tick(FELL.warn);
    expect(g.obj(a.tree).st).toBe(3);
    s.tick(FELL.rot - 0.2 + 0.4); expect([g.obj(a.tree).st, g.obj(a.notch).st]).toEqual([0, 0]);
    // lệch một nấc vẫn khớp vào khấc
    s.chop(g.obj(a.tree), from(a.tree, a.v + 1)); s.tick(FELL.warn + FELL.rot + 1);
    expect([g.obj(a.tree).st, g.obj(a.tree).v, g.obj(a.notch).st]).toEqual([3, a.v, 1]);
    expect(g.done.has(r.id)).toBe(false);
    s.chop(g.obj(b.tree), from(b.tree, b.v)); s.tick(FELL.warn + 0.2);
    expect(g.done.has(r.id)).toBe(true);
  });
  it('gợi ý hai lần: khấc đá sáng, rồi bụi gai tự héo', () => {
    const s = grove(), g = s.g, r = s.room('ford'), z = r.puzzle as FordDef, hints = () => s.events.filter((e) => e.k === 'room' && e.what === 'hint').length;
    g.active = r; g.done.delete(r.id);
    s.put(s.players[0], (r.x0 + r.x1) / 2, g.obj(z.links[0].tree).z);
    s.tick(PUZZLE.hint[0] + 1); expect([hints(), g.obj(z.links[0].notch).v, g.obj(z.thorn).st]).toEqual([1, 1, 0]);
    s.tick(PUZZLE.hint[1] - PUZZLE.hint[0]); expect([hints(), g.obj(z.thorn).st]).toEqual([2, 2]);
  });
});

/** điểm ngay trong mỗi lối của phòng, kể cả lối vào phòng giấu */
function doorway(g: Sim, r: FloorRoom): V2[] {
  return g.floor.objs.filter((o) => r.doors.includes(o.id) || (o.room === r.id && g.floor.fell!.hide.includes(o.id))).map((o) => {
    const x = Math.min(r.x1, Math.max(r.x0, o.x)), z = Math.min(r.z1, Math.max(r.z0, o.z)), l = Math.hypot(x - o.x, z - o.z) || 1;
    return { x: x + ((x - o.x) / l) * 0.6, z: z + ((z - o.z) / l) * 0.6 };
  });
}
/** những chỗ thân người đi tới được trong phòng từ `from`; n = sai số, ô */
function spread(w: World, r: FloorRoom, from: V2): (x: number, z: number, n?: number) => boolean {
  const S = 0.2, key = (i: number, j: number) => (i + 3000) * 8000 + j + 3000, seen = new Set<number>(), todo: [number, number][] = [];
  const visit = (i: number, j: number) => { const x = i * S, z = j * S; if (!seen.has(key(i, j)) && x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1 && w.free(x, z, 0.42)) { seen.add(key(i, j)); todo.push([i, j]); } };
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) visit(Math.round(from.x / S) + a, Math.round(from.z / S) + b);
  for (const [i, j] of todo) { visit(i + 1, j); visit(i - 1, j); visit(i, j + 1); visit(i, j - 1); }
  return (x, z, n = 3) => { for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (seen.has(key(Math.round(x / S) + a, Math.round(z / S) + b))) return true; return false; };
}
