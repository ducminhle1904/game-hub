// Luật khói hoá gà của Hang Cáo: làm gà bao lâu, gà làm được gì, quái đối xử với gà ra sao, mạng trễ không giật, Chui Lỗ không nhốt ai, Cáo Con và Bóng Áo Trắng.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Predictor } from '@hub/core/net/predict.ts';
import { DenView } from '../client/src/render/stage-den.ts';
import { useKey } from '../server/items.ts';
import type { Game } from '../server/game.ts';
import type { Player } from '../server/player.ts';
import { NUDGE } from '../server/puzzle-burrow.ts';
import type { Foe } from '../server/sim.ts';
import { Singer } from '../server/singer.ts';
import { Smoke } from '../server/smoke.ts';
import { CLASSES, DT, DOWN, ENEMIES, LEVEL, MOVE, PUZZLE, SINGER, SMOKE } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { stepOpts } from '../shared/pace.ts';
import { isHen } from '../shared/smoke.ts';
import { BTN, EF, PF } from '../shared/types.ts';
import type { ClassId, EnemyKind, GameEvent, Input, MoveState, ObjDef } from '../shared/types.ts';
import { World, step } from '../shared/world.ts';
import { setupRun } from '../tools/run.ts';

type Hint = Extract<GameEvent, { k: 'room' }>;
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** tầng 3, đứng trong phòng `name`, không con quái nào; chỉ câu đố của phòng đó còn chạy */
function den(name = 'Tiệc Cưới Cáo', classes: ClassId[] = ['warrior'], seed = 3) {
  const t = setupRun(classes, seed, 1, 'c4:3:none', false, 4), g = t.g, r = g.floor.rooms.find((q) => q.name === name)!, players = g.players(), events: GameEvent[] = [], emit = g.ev;
  g.ev = (e) => { events.push(e); emit.call(g, e); };
  t.clock.now += DT; g.tick();
  for (const f of [...g.foes.values()]) g.foes.delete(f.id);
  for (const q of g.floor.rooms) if (q !== r || !q.puzzle) g.done.add(q.id);
  const c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, put = (p: Player, x: number, z: number) => { Object.assign(p.m, { x, z, vx: 0, vz: 0, kx: 0, kz: 0 }); };
  players.forEach((p, i) => put(p, r.x0 + 1.2 + i * 1.2, c.z + 1.5));
  let q = 0;
  /** mỗi bước 1/60 giây ai cũng gửi phím, như máy thật */
  const keys = new Map<Player, { mx?: number; mz?: number; b?: number; ax?: number; az?: number }>();
  const tick = (sec: number, each?: () => void) => {
    for (let i = 0; i < Math.round(sec / DT); i++) {
      q++;
      for (const p of players) if (!p.awaySince) { const k = keys.get(p) ?? {}; t.room.handle(p, { t: 'in', i: [{ q, mx: k.mx ?? 0, mz: k.mz ?? 0, yaw: p.m.yaw, b: k.b ?? 0, ax: k.ax ?? p.m.x, az: k.az ?? p.m.z + 3 }] }); }
      t.clock.now += DT; g.tick(); each?.();
    }
  };
  const foe = (kind: EnemyKind, x: number, z: number): Foe => { const f = g.spawn(kind, x, z, r.id); f.spawn = 0; return f; };
  tick(DT);
  const rule = g.parts.list.find((p): p is Smoke => p instanceof Smoke)!, singer = g.parts.list.find((p): p is Singer => p instanceof Singer)!;
  const pots = rule.censers.filter((o) => o.room === r.id);
  return { t, g, r, c, players, p: players[0], events, tick, put, foe, keys, rule, singer, pots, pot: pots[0] };
}
/** cờ gửi về máy người chơi */
const pflags = (g: Game, p: Player) => (g as unknown as { flags(p: Player): number }).flags(p), eflags = (g: Game, f: Foe) => (g as unknown as { snapFoe(f: Foe): number[] }).snapFoe(f)[6];
type Den = ReturnType<typeof den>;
const puff = (s: Den, o: ObjDef = s.pot) => { s.rule.struck(o, s.p); s.tick(SMOKE.delay + 2 * DT); };
const hensOf = (s: Den, id: number) => s.events.filter((e): e is Extract<GameEvent, { k: 'hen' }> => e.k === 'hen' && e.id === id);

describe('lư hương', () => {
  it('trúng đòn thì đúng 0,8 giây sau mới phun, chỉ hoá gà ai trong vòng, rồi hồi theo cỡ nhóm', () => {
    for (const size of [1, 2, 3, 4]) {
      const s = den('Tiệc Cưới Cáo', (['warrior', 'mage', 'healer', 'archer'] as const).slice(0, size)), o = s.pot, inside = s.foe('minion', o.x + SMOKE.r - 0.3, o.z), outside = s.foe('minion', o.x, o.z + SMOKE.r + 0.6);
      inside.ai.hold = outside.ai.hold = true;
      s.keys.set(s.p, { b: BTN.A, ax: o.x, az: o.z }); s.put(s.p, o.x - 1.7, o.z); s.p.m.yaw = Math.PI / 2;
      let lit = 0, blown = 0, ready = 0;
      for (let i = 0; i < 60 && !lit; i++) { s.tick(DT); if (o.st === 1) lit = s.g.now; }
      expect(lit, 'đánh thường trúng lư').toBeGreaterThan(0);
      s.keys.clear(); s.put(s.p, s.r.x0 + 1, s.r.z0 + 1);
      s.tick(SMOKE.cd[size - 1] + 2, () => { if (!blown && o.st === 4) blown = s.g.now; if (!ready && o.st === 0) ready = s.g.now; if (o.st === 1) expect(inside.hen ?? 0).toBe(0); });
      expect(blown - lit).toBeCloseTo(SMOKE.delay, 1);
      expect(ready - blown).toBeCloseTo(SMOKE.cd[size - 1], 1);
      expect([hensOf(s, -inside.id).length, hensOf(s, -outside.id).length]).toEqual([2, 0]);
    }
  });
  it('bấm E cũng chạy; đang hồi thì đánh hay bấm đều không ăn', () => {
    const s = den(), o = s.pot;
    s.put(s.p, o.x, o.z + 1.5); s.keys.set(s.p, { b: BTN.USE }); s.tick(0.1);
    expect(o.st).toBe(1);
    s.keys.clear(); s.put(s.p, s.r.x0 + 1, s.r.z0 + 1); s.tick(SMOKE.delay + SMOKE.stay + 0.1);
    expect(o.st).toBe(3);
    const at = o.v;
    s.rule.struck(o, s.p); s.rule.use(s.p, o); s.tick(0.1);
    expect([o.st, o.v]).toEqual([3, at]);
  });
});

describe('vòng hồi quanh lư', () => {
  /** phần đã hồi mà hình đang vẽ quanh lư `o`: số gửi lên shader */
  const ring = (v: DenView, o: ObjDef, now: number): number => {
    v.update(DT, now, null, () => false);
    const g = (v.root.children as THREE.Mesh[]).find((m) => m.geometry.hasAttribute('iA'))!.geometry as THREE.InstancedBufferGeometry, [a, b] = [g.getAttribute('iA'), g.getAttribute('iB')];
    for (let i = 0; i < g.instanceCount; i++) if (a.getW(i) === 1 && Math.hypot(a.getX(i) - o.x, a.getY(i) - o.z) < 0.01) return b.getX(i);
    return NaN;
  };
  const geos = new Map(['censer', 'censer_glow', 'censer_lid', 'censer_smoke', 'burrow', 'burrow_glow', 'shimenawa'].map((n) => { const g = new THREE.BoxGeometry(); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return [n, g.toNonIndexed()]; }));
  it.each([1, 2, 3, 4])('nhóm %i người: chạy từ 0 tới đầy đúng lúc lư sẵn sàng, người vào lại giữa chừng thấy y như vậy', (size) => {
    const s = den('Tiệc Cưới Cáo', (['warrior', 'mage', 'healer', 'archer'] as ClassId[]).slice(0, size)), view = new DenView(s.g.floor, geos, geos), o = s.pot, sync = (v: DenView, snap = false) => v.setObj(o.id, o.st, o.v, snap);
    s.rule.struck(o, s.p);
    for (let i = 0; i < 300 && o.st !== 3; i++) s.tick(DT);
    sync(view); const from = s.g.now, rest = o.v - from;
    expect(ring(view, o, from)).toBeCloseTo(0, 1);
    s.tick(rest / 2); const late = new DenView(s.g.floor, geos, geos); sync(late, true);
    expect(ring(view, o, s.g.now)).toBeCloseTo(0.5, 1); expect(ring(late, o, s.g.now)).toBe(ring(view, o, s.g.now));
    s.tick(rest / 2 - 0.1); expect(o.st).toBe(3); expect(ring(view, o, s.g.now)).toBeGreaterThan(0.95);
    s.tick(0.2); sync(view); expect([o.st, ring(view, o, s.g.now)]).toEqual([0, 1]);
  });
});

describe('quái là gà', () => {
  it('không đánh được, ăn đòn gấp rưỡi, hết 5 giây thì thôi; tinh nhuệ 2,5 giây; trùm không dính', () => {
    const s = den(), o = s.pot, m = s.foe('guard', o.x + 1, o.z), e = s.foe('brute', o.x - 1, o.z), boss = s.foe('fox', o.x, o.z + 2);
    for (const f of [m, e, boss]) f.hp = f.mhp = 9999;
    s.put(s.p, o.x + 5, o.z); puff(s);
    const at = s.g.now, left = new Map<Foe, number>();
    expect([m.hen! > at, e.hen! > at, (boss.hen ?? 0) > at]).toEqual([true, !!ENEMIES.brute.elite, false]);
    expect(eflags(s.g, m) & EF.HEN).toBe(EF.HEN);
    s.g.foes.delete(boss.id); s.put(s.p, m.x + 1.2, m.z);
    const hp = s.p.hp;
    s.tick(6, () => { for (const f of [m, e]) if (!left.has(f) && f.hen! <= s.g.now) left.set(f, s.g.now - at); if (left.size < 2) s.p.hp = Math.max(s.p.hp, left.size ? 1 : s.p.hp); if (!left.size) expect(s.p.hp).toBe(hp); });
    expect(left.get(m)).toBeCloseTo(SMOKE.foe.dur, 1);
    expect(left.get(e)).toBeCloseTo(ENEMIES.brute.elite ? SMOKE.foe.elite : SMOKE.foe.dur, 1);
  });
  it('đang là lợn của Circe thì khói thắng, đang là gà thì Hoá Lợn bỏ qua: không con nào vừa là lợn vừa là gà', () => {
    const s = den('Tiệc Cưới Cáo', ['circe']), o = s.pot, f = s.foe('guard', o.x + 1, o.z);
    f.hp = f.mhp = 9999; f.pig = s.g.now + 30; s.put(s.p, o.x + 6, o.z);
    puff(s);
    expect([f.hen! > s.g.now, (f.pig ?? 0) > s.g.now]).toEqual([true, false]);
    s.p.cd.r = s.p.cd.q = 0;
    for (const b of [BTN.Q, BTN.R]) { s.keys.set(s.p, { b, ax: f.x, az: f.z }); s.tick(0.8, () => expect(eflags(s.g, f) & EF.HEN && eflags(s.g, f) & EF.PIG).toBeFalsy()); }
  });
});

describe('người là gà', () => {
  it('đúng 4 giây là hết, chạy nhanh hơn 1,25 lần, không bị hoá lại trong 6 giây dù đứng giữa khói', () => {
    const s = den('Tiệc Cưới Cáo', ['warrior']), o = s.pot;
    s.put(s.p, o.x + 1, o.z); puff(s);
    const from = s.g.now; let off = 0, top = 0;
    s.keys.set(s.p, { mx: 0, mz: Math.sign(s.c.z - o.z) || 1 }); s.tick(1, () => { top = Math.max(top, Math.hypot(s.p.m.vx, s.p.m.vz)); }); s.keys.clear();
    s.tick(SMOKE.again - 1.2, () => { if (!off && !isHen(s.p.m)) off = s.g.now - from; if (o.st === 3) s.g.setObj(o, 4, s.g.now + 9); s.put(s.p, o.x + 1, o.z); });
    expect(off).toBeCloseTo(SMOKE.hero.dur, 1);
    expect(top).toBeCloseTo(MOVE.speed * SMOKE.hero.pace, 1);
    expect(hensOf(s, s.p.id).filter((e) => e.until).length).toBe(1);
  });
  it('mọi nút đánh, chiêu, E, khiên đều không ăn; hết làm gà là dùng lại được', () => {
    for (const cls of Object.keys(CLASSES) as ClassId[]) {
      const s = den('Tiệc Cưới Cáo', [cls]), p = s.p, f = s.foe('minion', s.c.x, s.c.z + 1.6);
      f.hp = f.mhp = 9999; f.ai.hold = true; s.put(p, s.c.x, s.c.z); p.m.yaw = 0;
      expect(s.rule.hero(p)).toBe(true);
      const cd = { ...p.cd };
      for (const b of [BTN.A, BTN.B, BTN.Q, BTN.R, BTN.USE, BTN.DASH]) { s.keys.set(p, { b, ax: f.x, az: f.z }); s.tick(0.2); s.keys.clear(); s.tick(0.1); }
      expect([f.hp, p.blocking, p.carry, s.g.projs.length], cls).toEqual([9999, false, -1, 0]);
      expect(p.cd.q <= cd.q && p.cd.r <= cd.r, cls).toBe(true);
      p.m.hen = 0; s.tick(0.5); s.put(p, f.x, f.z - 1.6); p.m.yaw = 0; s.keys.set(p, { b: BTN.A, ax: f.x, az: f.z }); s.tick(1.5);
      expect(f.hp, `${cls} đánh lại được`).toBeLessThan(9999);
    }
  });
  it('đang khiêng đồ thì rơi đúng chỗ đứng, không mất món nào', () => {
    const s = den('Tiệc Cưới Cáo'), g = s.g as Game, crate = { ...s.pot, id: 9001, kind: 'crate', st: 0, v: 0, x: s.p.m.x, z: s.p.m.z } as ObjDef;
    g.objs.set(crate.id, crate); useKey(g, s.p);
    expect(s.p.carry).toBe(crate.id);
    s.rule.hero(s.p);
    expect([s.p.carry, crate.st]).toEqual([-1, 0]);
    expect(gap(crate, s.p.m)).toBeLessThan(1.5);
  });
  it('đang cứu bạn mà thành gà thì phần đã cứu giữ lại, gà không cứu được, hết làm gà cứu tiếp', () => {
    const s = den('Tiệc Cưới Cáo', ['warrior', 'mage']), [a, b] = s.players;
    s.put(a, s.c.x, s.c.z); s.put(b, s.c.x + 1, s.c.z); s.g.hurtPlayer(b, 9999, { pure: true });
    expect(b.life).toBe('down');
    s.keys.set(a, { b: BTN.USE }); s.tick(DOWN.revive * 0.4);
    const got = b.revive; expect(got).toBeGreaterThan(0);
    s.rule.hero(a); s.tick(1);
    expect([b.life, b.revive <= got]).toEqual(['down', true]);
    a.m.hen = 0; s.tick(DOWN.revive + 0.5);
    expect(b.life).toBe('up');
  });
  it('quái bỏ người là gà mà nhắm người kia; cả nhóm là gà thì chỉ đuổi chứ không đánh', () => {
    const s = den('Tiệc Cưới Cáo', ['warrior', 'mage']), [a, b] = s.players, kinds: EnemyKind[] = ['minion', 'guard', 'shooter', 'brute', 'caster', 'vixen'];
    s.put(a, s.c.x - 1, s.c.z); s.put(b, s.c.x + 4, s.c.z);
    const list = kinds.map((k, i) => s.foe(k, s.c.x - 3 + i, s.c.z + 2.4));
    s.tick(0.6); s.rule.hero(a); s.g.projs.length = 0; s.tick(0.1);
    for (const f of list) expect(f.ai.target, f.kind).not.toBe(a.id);
    s.rule.hero(b); s.g.projs.length = 0;
    const was = s.players.map((p) => p.stats.taken);
    s.tick(SMOKE.hero.dur - 0.3, () => { expect(s.g.teles.filter((t) => t.o.dmg > 0 && t.o.kind !== 'ally').length).toBe(0); });
    expect(s.players.map((p) => p.stats.taken)).toEqual(was);
  });
  it('gục, chết, rớt mạng, vào lại, sang tầng: không ai mang dáng gà theo', () => {
    const s = den('Tiệc Cưới Cáo', ['warrior', 'mage']), [a, b] = s.players;
    s.rule.hero(a); s.g.hurtPlayer(a, 9999, { pure: true }); s.tick(DT * 2);
    expect([a.life, isHen(a.m), pflags(s.g, a) & PF.HEN]).toEqual(['down', false, 0]);
    expect(s.rule.hero(a)).toBe(false);
    s.rule.hero(b); b.awaySince = s.g.now; s.tick(SMOKE.hero.dur + 0.1);
    expect(isHen(b.m)).toBe(false);
    b.awaySince = 0; s.tick(0.2); expect(pflags(s.g, b) & PF.HEN).toBe(0);
    b.henAt = -99; s.rule.hero(b); s.g.enterFloor(3);
    expect([isHen(b.m), b.henAt]).toEqual([false, -99]);
  });
  it('mạng trễ 150 ms: vào và ra dạng gà không giật, máy mình đoán đúng lúc hết', () => {
    for (const lag of [4, 9]) {
      const s = den(), p = s.p, world = new World(s.g.floor), up: Input[][] = [], down: { m: MoveState; ack: number }[] = [];
      s.put(p, s.c.x - 9, s.c.z + (s.pots[0].z > s.c.z ? -7.4 : 7.4)); s.t.clock.now += DT; s.g.tick();
      const mine = new Predictor({ step, dt: DT, snap: 3, start: { ...p.m } }), opts = () => stepOpts({ cls: p.cls, st: 0, carry: false, boons: [], b: 0, guard: 0, hen: isHen(mine.m) });
      let n = p.ack, worst = 0, was = mine.view, spurt = 0, clientOff = 0, serverOff = 0;
      (mine as unknown as { seq: number }).seq = n; mine.reset(p.m); was = mine.view;
      for (let i = 1; i <= 60 * 6; i++) {
        mine.frame(DT, world, opts(), (q) => ({ q, mx: Math.floor(i / 150) % 2 ? -1 : 1, mz: 0, yaw: 0, b: 0, ax: 0, az: 0 }), (l) => up.push(l), () => {});
        if (i === 40) s.rule.hero(p);
        if (i > lag && i % 2 === 0) { const l = up.shift(); if (l) { s.t.room.handle(p, { t: 'in', i: l }); } }
        s.t.clock.now += DT; s.g.tick();
        down.push({ m: structuredClone(p.m), ack: p.ack });
        if (i > lag && i % 3 === 0) { const d = down[down.length - 1 - lag]; mine.reconcile(d.m, d.ack, world, opts()); worst = Math.max(worst, mine.lastError); }
        const v = mine.view; spurt = Math.max(spurt, Math.hypot(v.x - was.x, v.z - was.z)); was = v;
        if (i > 80 && !clientOff && !isHen(mine.m)) clientOff = i; if (i > 80 && !serverOff && !isHen(p.m)) serverOff = i;
        n = p.ack;
      }
      expect(n).toBeGreaterThan(300);
      expect(worst, `lệch lúc hoà giải, trễ ${lag} nhịp mỗi chiều`).toBeLessThan(0.2);
      // mỗi khung không được đi quá 1,5 lần bước chạy của gà
      expect(spurt).toBeLessThan(MOVE.speed * SMOKE.hero.pace * DT * 1.5);
      expect(serverOff - clientOff).toBeGreaterThanOrEqual(0);
      expect(serverOff - clientOff).toBeLessThanOrEqual(lag * 2 + 3);
    }
  });
});

describe('mặt bằng', () => {
  it('1 người: mỗi đợt tối đa 6 quái, cả tầng 24 đến 32 con kể cả ba lính ở Cửa Hang; không đòn nào quá trần sát thương', () => {
    const f = buildFloor(3, 5, 1, 4), waves = f.rooms.flatMap((r) => r.waves ?? []).map((w) => Object.values(w).reduce((a, b) => a + b!, 0)), total = waves.reduce((a, b) => a + b, f.smoke!.row.length);
    expect(Math.max(...waves)).toBeLessThanOrEqual(6);
    expect(total).toBeGreaterThanOrEqual(24); expect(total).toBeLessThanOrEqual(32);
    const weakest = Math.min(...Object.values(CLASSES).map((c) => c.hp)), kinds = new Set(f.rooms.flatMap((r) => r.waves ?? []).flatMap((w) => Object.keys(w) as EnemyKind[]));
    for (const level of [0, 1, 2] as const) for (const k of kinds) expect((ENEMIES[k].dmg * LEVEL.dmg[level]) / weakest, `${k} mức ${level}`).toBeLessThanOrEqual([0.5, 0.7, 0.75][level]);
  });
  it('60 hạt: mở hết cửa thì người đi được từ chỗ vào tới lối xuống, qua mọi phòng; không món nào chắn cửa', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const f = buildFloor(3, seed, 1 + (seed % 4), 4), w = new World(f), step = 0.4, r = MOVE.radius + 0.02, key = (i: number, j: number) => i * 4096 + j, seen = new Set<number>(), todo: [number, number][] = [[Math.round(f.spawn[0].x / step), Math.round(f.spawn[0].z / step)]], rooms = new Set<number>();
      for (const o of f.objs) if (o.kind === 'door' || o.kind === 'grate') w.setObj([o.id, 0, 0, o.x, o.z]);
      const stairs = f.objs.find((o) => o.kind === 'stairs')!; let out = false;
      while (todo.length) {
        const [i, j] = todo.pop()!, x = i * step, z = j * step;
        if (seen.has(key(i, j)) || !w.free(x, z, r)) continue;
        seen.add(key(i, j)); out ||= Math.hypot(x - stairs.x, z - stairs.z) < 2.2;
        for (const q of f.rooms) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) rooms.add(q.id);
        todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      expect([rooms.size, out], `hạt ${seed}`).toEqual([f.rooms.length, true]);
    }
  }, 30_000);
});

describe('Chui Lỗ', () => {
  const hole = (classes: ClassId[] = ['warrior'], seed = 3) => {
    const s = den('Chui Lỗ', classes, seed), z = s.r.puzzle as Extract<NonNullable<Den['r']['puzzle']>, { kind: 'burrow' }>, gate = s.g.obj(z.grate), bur = s.g.obj(z.burrow), plate = s.g.obj(z.plate), pot = s.g.obj(z.censer), far = Math.sign(plate.z - bur.z);
    const hints = () => s.events.filter((e): e is Hint => e.k === 'room' && e.what === 'hint').map((e) => e.n);
    /** đi thẳng tới một điểm; true = tới nơi */
    const walk = (p: Player, x: number, zz: number, sec: number) => { let ok = false; s.tick(sec, () => { const d = Math.hypot(x - p.m.x, zz - p.m.z); ok ||= d < 0.35; s.keys.set(p, ok ? {} : { mx: (x - p.m.x) / d, mz: (zz - p.m.z) / d }); }); s.keys.delete(p); return ok; };
    const past = (p: Player) => (p.m.z - bur.z) * far > 0;
    return { ...s, gate, bur, plate, pot, far, hints, walk, past };
  };
  it('200 hạt: lư, lỗ, phiến nằm đúng nửa phòng, gà đi từ khói tới phiến trong 4 giây, người thì không có đường', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const f = buildFloor(3, seed, 1, 4), r = f.rooms.find((q) => q.puzzle?.kind === 'burrow')!, z = r.puzzle as { censer: number; burrow: number; plate: number }, o = (id: number) => f.objs.find((q) => q.id === id)!, [c, b, p] = [o(z.censer), o(z.burrow), o(z.plate)];
      expect(Math.sign(c.z - b.z), `hạt ${seed}`).toBe(-Math.sign(p.z - b.z));
      // tính từ mép khói xa nhất, tốc độ thường, chưa kể phần chạy nhanh
      expect((gap(c, b) + SMOKE.r + gap(b, p)) / (MOVE.speed * SMOKE.hero.pace), `hạt ${seed}`).toBeLessThan(SMOKE.hero.dur);
    }
  });
  it('người không chui lọt ở bất kỳ chỗ nào của vách, gà thì lọt đúng ở miệng lỗ', () => {
    const s = hole(); let through = 0;
    for (const hen of [false, true]) for (let x = s.r.x0 + 0.6; x < s.r.x1 - 0.6; x += 0.45) {
      s.put(s.p, x, s.bur.z - s.far * 2.6); s.p.m.hen = hen ? 3 : 0; s.p.m.flap = 0;
      s.keys.set(s.p, { mz: s.far }); s.tick(1.4);
      if (s.past(s.p) && Math.abs(s.p.m.z - s.bur.z) > 1) { through++; expect(hen && Math.abs(x - s.bur.x) < SMOKE.hole.mouth + 0.3, `x ${x - s.bur.x}`).toBe(true); }
      s.p.m.hen = 0; s.g.done.delete(s.r.id);
    }
    expect(through).toBeGreaterThan(0);
  });
  it('làm đúng, một mình: gà chui qua, giẫm phiến, song mở', () => {
    for (const seed of [3, 4, 5, 6]) {
      const s = hole(['warrior'], seed);
      s.put(s.p, s.pot.x, s.pot.z - s.far * -1.2); s.rule.struck(s.pot, s.p); s.tick(SMOKE.delay + 0.1);
      expect(isHen(s.p.m)).toBe(true);
      expect(s.walk(s.p, s.bur.x, s.bur.z - s.far * 2, 1.9) && s.walk(s.p, s.bur.x, s.bur.z + s.far * 2, 0.9), `hạt ${seed}`).toBe(true);
      s.walk(s.p, s.plate.x, s.plate.z, 2.5);
      expect([s.g.done.has(s.r.id), s.gate.st, s.plate.st]).toEqual([true, 0, 1]);
    }
  });
  it('làm sai: đứng chắn miệng lỗ, không đứng trong khói, đi lạc hết giờ; mỗi lỗi một lời nhắc, và lời nhắc không lặp dồn', () => {
    const s = hole();
    s.put(s.p, s.bur.x, s.bur.z - s.far * 1.9); s.tick(5);
    expect(s.hints()).toEqual([NUDGE.human]);
    s.put(s.p, s.r.x0 + 1, s.pot.z); s.events.length = 0; s.rule.struck(s.pot, s.p); s.put(s.p, s.pot.x - Math.sign(s.pot.x - s.c.x) * 6, s.pot.z); s.tick(3);
    expect(s.hints()).toContain(NUDGE.missed);
    s.tick(SMOKE.cd[0]); s.events.length = 0; s.put(s.p, s.pot.x + 1, s.pot.z); s.rule.struck(s.pot, s.p); s.tick(SMOKE.delay + SMOKE.hero.dur + 0.5);
    expect(s.hints()).toEqual([NUDGE.late]);
  });
  it('gợi ý theo giờ đúng hai lần rồi thôi', () => {
    const s = hole(); s.put(s.p, s.c.x, s.pot.z); s.tick(PUZZLE.hint[1] + 12);
    expect(s.hints().filter((n) => n! <= 2)).toEqual([1, 2]);
    expect(s.bur.v).toBe(2);
  });
  it('hết làm gà ở mọi chỗ trong lỗ: bị đẩy ra một trong hai đầu, không kẹt, và luôn còn đường làm tiếp', () => {
    for (let t = -1.5; t <= 1.5; t += 0.1) for (const dx of [-0.25, 0, 0.25]) {
      const s = hole(); s.put(s.p, s.bur.x + dx, s.bur.z + t); s.p.m.hen = 0.1; s.tick(0.6);
      expect(Math.abs(s.p.m.z - s.bur.z), `lệch ${t.toFixed(1)}, ${dx}`).toBeGreaterThan(SMOKE.hole.hz);
      // đi được tiếp, không dính vào vách
      const z0 = s.p.m.z, out = Math.sign(z0 - s.bur.z); s.keys.set(s.p, { mz: out }); s.tick(0.5);
      expect((s.p.m.z - z0) * out).toBeGreaterThan(1);
      if (s.past(s.p)) { s.walk(s.p, s.plate.x, s.plate.z, 3); expect(s.g.done.has(s.r.id)).toBe(true); }
    }
  }, 60_000);
  it('gục hay rớt mạng ở bên kia lỗ: người còn lại vẫn mở được song', () => {
    for (const how of ['down', 'away'] as const) {
      const s = hole(['warrior', 'mage']), [a, b] = s.players;
      s.put(a, s.bur.x, s.bur.z + s.far * 3);
      if (how === 'down') s.g.hurtPlayer(a, 9999, { pure: true }); else a.awaySince = s.g.now;
      s.put(b, s.pot.x, s.pot.z + s.far * 1.2); s.rule.struck(s.pot, b); s.tick(SMOKE.delay + 0.1);
      expect(s.walk(b, s.bur.x, s.bur.z - s.far * 2, 1.9) && s.walk(b, s.bur.x, s.bur.z + s.far * 2, 0.9), how).toBe(true);
      s.walk(b, s.plate.x, s.plate.z, 3);
      expect([s.g.done.has(s.r.id), s.gate.st], how).toEqual([true, 0]);
    }
  });
});

describe('Cáo Con và Bóng Áo Trắng', () => {
  it('Cáo Con đang gồng mà lư cạnh nó sắp phun thì bỏ đòn, chạy khỏi vòng khói, run hết mới đánh lại', () => {
    const s = den(), o = s.pot, f = s.foe('vixen', o.x + 1.6, o.z); f.hp = f.mhp = 9999;
    s.put(s.p, o.x + 1.6, o.z + Math.sign(s.c.z - o.z) * 4);
    for (let i = 0; i < 600 && f.ai.state !== 'wind'; i++) { f.x = o.x + 1.6; f.z = o.z; s.tick(DT); }
    expect(f.ai.state).toBe('wind');
    const hp = s.p.hp; s.rule.struck(o, s.p); s.tick(SMOKE.delay);
    expect([f.ai.state, s.g.teles.length]).toEqual(['idle', 0]);
    expect(gap(f, o)).toBeGreaterThan(SMOKE.r - 0.6);
    s.tick(2); expect(s.p.hp).toBe(hp);
  });
  const stage = (classes: ClassId[] = ['warrior']) => { const s = den('Hành Lang Nến', classes), f = s.foe('singer', s.c.x, s.c.z + 3.4); f.hp = f.mhp = 999; s.put(s.p, s.c.x, s.c.z - 3.4); const go = () => { for (let i = 0; i < 900 && !f.ai.song; i++) s.tick(DT); expect(f.ai.song).toBeTruthy(); }; return { ...s, f, go }; };
  const songs = (s: Den) => s.events.filter((e): e is Extract<GameEvent, { k: 'fox' }> => e.k === 'fox' && e.what === 'song');
  it('hát trọn thì người đó thành gà 3 giây, không mất máu', () => {
    const s = stage(); s.go(); const hp = s.p.hp;
    s.tick(ENEMIES.singer.windup * LEVEL.windup[1] + 0.05);
    expect([isHen(s.p.m), s.p.hp]).toEqual([true, hp]);
    expect(s.p.m.hen).toBeGreaterThan(SINGER.hen - 0.2);
    expect(songs(s).map((e) => e.dur > 0)).toEqual([true, false]);
    expect(songs(s)[1].n).toBe(-s.p.id);
  });
  it('trúng đòn, khuất tầm, chết, thành gà, người nghe gục: bài hát nào cũng ngắt và báo đúng một lần', () => {
    const cut: [string, (s: ReturnType<typeof stage>) => void][] = [
      ['trúng đòn', (s) => s.g.hurtFoe(s.f, { dmg: 5, by: s.p })], ['chết', (s) => s.g.hurtFoe(s.f, { dmg: 9999, by: s.p })], ['thành gà', (s) => { s.rule.foe(s.f); }],
      ['gục', (s) => { s.g.hurtPlayer(s.p, 9999, { pure: true }); }], ['khuất tầm', (s) => { const d = s.g.floor.smoke!.decor.find((q) => q.m === 'stalac_b' && Math.abs(q.z - s.c.z) < 1)!; s.f.x = d.x + 2.5; s.f.z = d.z; s.put(s.p, d.x - 1.4, d.z); }],
    ];
    for (const [name, act] of cut) {
      const s = stage(name === 'gục' ? ['warrior', 'mage'] : ['warrior']); s.go(); s.events.length = 0; act(s); s.tick(0.2);
      expect(songs(s).map((e) => [e.dur, e.n]), name).toEqual([[0, s.p.id]]);
      expect(isHen(s.p.m), name).toBe(false);
    }
  });
});

describe('bot', () => {
  it('xong Tiệc Cưới là tới được Chui Lỗ từ góc phòng, dù khoẻ hay yếu máu: không nhắm vào vách giữa phòng hay trại nghỉ sau song', () => {
    for (const hp of [1, 0.5]) for (const seed of [83027, 83028, 1, 5]) {
      const t = setupRun(['warrior'], seed, 1, 'c4:3:none', false, 4), g = t.g, p = g.players()[0], [feast, hole] = ['Tiệc Cưới Cáo', 'Chui Lỗ'].map((n) => g.floor.rooms.find((r) => r.name === n)!);
      t.tick();
      for (const f of [...g.foes.values()]) g.foes.delete(f.id);
      for (const r of g.floor.rooms) if (r.id <= feast.id) g.done.add(r.id);
      for (const o of g.objs.values()) if (o.kind === 'door') g.setObj(o, 0);
      const far = Math.sign(hole.z0 - feast.z0);
      Object.assign(p.m, { x: (feast.x0 + feast.x1) / 2 + 5.33, z: (far > 0 ? feast.z1 : feast.z0) - far * 0.45, vx: 0, vz: 0 }); p.hp = p.mhp * hp;
      for (let i = 0; i < 15 / DT && g.active !== hole; i++) t.tick();
      expect(g.active?.name, `hạt ${seed} máu ${hp}`).toBe('Chui Lỗ');
    }
  });
});
