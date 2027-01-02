import { describe, expect, it } from 'vitest';
import { DT, PUZZLE, RAFT, hardOf } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { course, GATES, gateOf, middle, rockDmg } from '../shared/raft.ts';
import { inShape } from '../shared/shapes.ts';
import { BTN } from '../shared/types.ts';
import type { ClassId, EnemyKind, GameEvent, ServerMsg } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import { setupRun } from '../tools/run.ts';

const ALL: ClassId[] = ['warrior', 'mage', 'healer', 'archer'];
type Leg = 'Ngã Ba Hạc' | 'Khúc Lặng' | 'Khúc Xiết';
/** phòng thật, cả nhóm đứng giữa bè của một chặng; các phòng trước coi như đã xong */
function raft(name: Leg, classes: ClassId[] = ['warrior'], seed = 3, level: 0 | 1 | 2 = 1) {
  const clock = { now: 0 }, events: GameEvent[] = [], got: string[] = [];
  const room = new Room('TEST', buildFloor, clock, { level, chapter: 3 }, { seed: () => seed, force: 'c3:2', test: true } as never);
  const players = classes.map((cls, i) => {
    const p = new Player(i + 1, `P${i + 1}`, 0, false, (s) => { if (i) return; const m = JSON.parse(s) as ServerMsg; if (m.t === 's') { got.push(s); events.push(...(m.ev ?? [])); } });
    room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  });
  room.handle(players[0], { t: 'start' });
  const g = room.game, r = g.floor.rooms.find((q) => q.name === name)!, c = middle(r), plan = course(g.floor, r.id);
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  for (const o of g.objs.values()) if (o.kind === 'chest' && o.room < r.id) g.setObj(o, 1);
  const place = (p: Player, dx: number, dz = 0) => { p.m = newMove({ x: c.x + dx, z: c.z + dz }); };
  const gather = (dx = 0) => players.forEach((p, i) => place(p, dx, i * 1.5 - 2));
  const run = (sec: number, each?: () => void) => { for (let i = 0; i < Math.ceil(sec / DT); i++) { each?.(); clock.now += DT; room.tick(); } };
  /** đứng yên đúng chỗ, không mất máu */
  const hold = (dx: () => number) => () => players.forEach((p, i) => { if (p.life === 'up') { place(p, dx(), i * 1.5 - 2); p.hp = p.mhp; } });
  /** không quái nào sống lâu: chỉ xem luật sông */
  const calm = () => { for (const f of g.foes.values()) if (!f.dead && f.spawn <= clock.now) g.hurtFoe(f, { by: null, dmg: 1e6 }); };
  gather(); run(0.1);
  return { room, g, clock, players, events, got, r, c, plan, place, gather, run, hold, calm };
}
const PLANK = RAFT.w / 2 - RAFT.board / 2;
const whats = (events: GameEvent[]) => events.flatMap((e) => (e.k === 'raft' ? [e.what] : []));

describe('lái bè', () => {
  it('nửa nhóm một bên là hết cỡ, hai bên bằng nhau thì tự về giữa, người gục và vắng mặt không tính', () => {
    const t = raft('Khúc Lặng', ALL), at = (xs: number[]) => () => { t.calm(); t.players.forEach((p, i) => { if (p.life === 'up') { t.place(p, xs[i], i * 1.5 - 2); p.hp = p.mhp; } }); };
    t.run(1, at([PLANK, PLANK, 0, 0]));
    const a = t.g.raft!.off; t.run(0.5, at([PLANK, PLANK, 0, 0]));
    expect((t.g.raft!.off - a) / 0.5).toBeCloseTo(RAFT.steer, 1);
    t.run(6, at([PLANK, PLANK, -PLANK, -PLANK]));
    expect(t.g.raft!.off).toBeCloseTo(0, 1);
    // một người kéo một mình giữa bốn người là nửa sức; hai người kia vắng, gục thì người còn lại thành nửa nhóm
    t.run(1, at([-PLANK, 0, 0, 0]));
    const b = t.g.raft!.off; t.run(0.4, at([-PLANK, 0, 0, 0]));
    expect((t.g.raft!.off - b) / 0.4).toBeCloseTo(-RAFT.steer / 2, 1);
    t.run(6, at([0, 0, 0, 0]));
    t.players[2].life = 'down'; t.players[2].downUntil = 1e9; t.players[3].awaySince = t.clock.now;
    t.run(1, at([-PLANK, 0, 0, 0]));
    const d = t.g.raft!.off; t.run(0.4, at([-PLANK, 0, 0, 0]));
    expect((t.g.raft!.off - d) / 0.4).toBeCloseTo(-RAFT.steer, 1);
  });
  it('Kẻ Chống Sào lên ván bên vắng và kéo ngược lại như một người', () => {
    const t = raft('Khúc Xiết'), poler = () => [...t.g.foes.values()].find((f) => f.kind === 'poler');
    // đợt hai của khúc này có nó: dọn mọi con khác, để nó tự nhảy từ bờ lên
    t.run(30, () => { for (const o of t.g.foes.values()) if (o.kind !== 'poler' && !o.dead && o.spawn <= t.clock.now) t.g.hurtFoe(o, { by: null, dmg: 1e6 }); const f = poler(); if (f) f.hp = 1e6; t.hold(() => PLANK)(); });
    const f = poler()!;
    expect(f.x).toBeLessThan(t.c.x - RAFT.w / 2 + RAFT.board);
    t.run(3, t.hold(() => 0)); // thả ván: còn mỗi nó lái
    expect(t.g.raft!.off).toBeLessThan(-1);
    // một người chống lại nó thì huỷ nhau, bè không đi về phía người
    const off = t.g.raft!.off; t.run(1, t.hold(() => PLANK));
    expect(t.g.raft!.off - off).toBeLessThan(RAFT.back * 1.1);
  });
});

describe('đá ngầm', () => {
  it('vùng báo trùng vùng quét: 5 x 15 m, báo ít nhất 1 giây; người mất 24, quái mất 220, ngoài vùng không sao', () => {
    for (const seed of [3, 4, 5]) {
      const t = raft('Khúc Lặng', ['healer'], seed), p = t.players[0];
      // bám theo đá: vệt nằm trong bè thì mới có gì để quét
      while (!t.events.some((e) => e.k === 'rock') && t.g.raft!.dist < 60) t.run(DT, () => { t.calm(); t.hold(() => Math.sign((t.plan.rocks.find((k) => k.at > t.g.raft!.dist)?.x ?? 0)) * PLANK)(); });
      const rock = t.events.find((e) => e.k === 'rock')!, e = t.events.filter((q) => q.k === 'tele').find((q) => q.k === 'tele' && q.shape.k === 'line' && q.shape.l === RAFT.d)!;
      if (rock.k !== 'rock' || e.k !== 'tele') throw new Error('không có vệt đá');
      if (e.shape.k !== 'line') throw new Error('vệt đá phải là dải thẳng');
      // rộng 5 m, phần thò ra ngoài mạn thì cắt ở đúng mép bè
      const w = e.shape.w, edge = Math.abs(e.x - t.c.x) + w / 2;
      expect(e.shape.l).toBe(15); expect(w).toBeLessThanOrEqual(5); expect(edge).toBeLessThanOrEqual(RAFT.w / 2 + 1e-6);
      if (w < 5) expect(edge).toBeCloseTo(RAFT.w / 2, 5);
      expect(e.t1 - e.t0).toBeCloseTo(1, 2); expect(rock.dur).toBeGreaterThanOrEqual(1); expect([rock.x, rock.z]).toEqual([e.x, e.z]);
      for (const f of t.g.foes.values()) f.dead = true;
      const grid = [-8, -4, 0, 4, 8].flatMap((x) => [-6, 0, 6].map((z) => { const f = t.g.spawn('guard', t.c.x + x, t.c.z + z, t.r.id); f.spawn = 0; f.immune = false; f.stun = t.clock.now + 9; f.hp = f.mhp = 1000; return f; }));
      t.place(p, Math.max(-8, Math.min(8, e.x - t.c.x)), 1); p.hp = p.mhp; p.sh = 0;
      t.run(1.1, () => { for (const f of grid) { f.vx = f.vz = 0; } });
      expect(p.mhp - p.hp).toBeGreaterThan(0); expect(p.mhp - p.hp).toBeLessThanOrEqual(RAFT.rock.dmg);
      const hit = grid.filter((f) => f.hp < 1000);
      expect(hit.length).toBeGreaterThan(0);
      for (const f of hit) expect(1000 - f.hp).toBeCloseTo(rockDmg(t.g.size) / hardOf('hp', 3, t.g.level, t.g.size));
      for (const f of grid) if (f.hp === 1000) expect(inShape(e.shape, e.x, e.z, e.yaw ?? 0, f.x, f.z, -0.5)).toBe(false);
    }
  });
  it('nhóm đông thì quái nhiều máu hơn mà đá vẫn hạ được khiên và Ếch Ương; con to sống sót thì choáng một nhịp', () => {
    for (const size of [1, 2, 3, 4]) {
      const t = raft('Khúc Lặng', ALL.slice(0, size));
      while (!t.events.some((e) => e.k === 'rock')) t.run(DT, () => { t.calm(); t.hold(() => Math.sign(t.plan.rocks.find((k) => k.at > t.g.raft!.dist)!.x) * PLANK)(); });
      const rock = t.events.find((e) => e.k === 'rock')!; if (rock.k !== 'rock') return;
      for (const f of t.g.foes.values()) f.dead = true;
      const put = (kind: EnemyKind, z: number) => { const f = t.g.spawn(kind, rock.x, t.c.z + z, t.r.id); f.spawn = 0; f.stun = t.clock.now + rock.dur; return f; };
      const [guard, frog, brute] = [put('guard', -5), put('frog', 0), put('brute', 5)];
      t.run(rock.dur + 0.05);
      expect([guard.dead, frog.dead, brute.dead], `${size} người`).toEqual([true, true, false]);
      expect(brute.stun).toBeGreaterThan(t.clock.now);
    }
  });
  it('quá 90 giây thì vướng bãi bồi: sông ngừng, đá ngừng, quái còn lại vẫn lên, sạch thì cập bến', () => {
    const t = raft('Khúc Lặng'), keep = () => { t.hold(() => 0)(); for (const f of t.g.foes.values()) f.hp = f.mhp; };
    t.run(RAFT.limit + 3, keep);
    expect(whats(t.events)).toContain('stuck');
    const dist = t.g.raft!.dist, n = t.events.filter((e) => e.k === 'rock').length;
    t.run(12, keep);
    expect(t.g.raft!.dist).toBe(dist); expect(t.events.filter((e) => e.k === 'rock').length).toBe(n);
    t.run(60, () => { t.hold(() => 0)(); t.calm(); });
    expect(whats(t.events).slice(-2)).toEqual(['dock', 'end']); expect(t.g.done.has(t.r.id)).toBe(true);
    // bờ cũ đã ở sau lưng: cửa phía đó đóng hẳn, cửa bến mới mở
    const doors = t.r.doors.map((id) => t.g.obj(id)), dir = t.g.floor.raft!.dir;
    for (const d of doors) expect(d.st).toBe((d.z - t.c.z) * dir < 0 ? 1 : 0);
  });
});

describe('hàng trôi', () => {
  it('chỉ vớt được khi bè lệch hẳn sang bên đó, mỗi bên một lần', () => {
    const want = raft('Khúc Lặng').plan.goods[0];
    for (const [side, n] of [[want.side, 1], [-want.side, 0], [0, 0]]) {
      const t = raft('Khúc Lặng');
      t.run(want.at / RAFT.speed + 2, () => { t.calm(); t.hold(() => side * PLANK)(); });
      expect(whats(t.events).filter((w) => w === 'catch').length, `đứng bên ${side}`).toBe(n);
      const mine = [...t.g.objs.values()].filter((o) => o.room === t.r.id && o.kind === want.kind);
      expect(mine.length > 0).toBe(n > 0);
      // vớt lên thì nằm trên ván, không nằm ngoài mép
      for (const o of mine) expect(Math.abs(o.x - t.c.x)).toBeLessThan(RAFT.w / 2 - 0.5);
    }
  });
  it('giỏ thuốc cho cả nhóm giáp theo số người, người gục thì không; nửa số hàng là giỏ thuốc', () => {
    for (const size of [1, 2, 3, 4]) {
      const t = raft('Khúc Lặng', ALL.slice(0, size)), i = t.plan.goods.findIndex((k) => k.kind === 'heart'), box = t.plan.goods[i], last = t.players[size - 1];
      expect(Math.abs(t.plan.goods.filter((k) => k.kind === 'heart').length - t.plan.goods.length / 2)).toBeLessThanOrEqual(1);
      t.run(box.at / RAFT.speed - 3, () => { t.calm(); t.hold(() => 0)(); });
      if (size > 1) { last.life = 'down'; last.downUntil = 1e9; }
      for (const p of t.players) p.sh = 0;
      const n = () => t.events.filter((e) => e.k === 'raft' && e.what === 'catch' && e.n === i).length;
      for (let k = 0; k < 8 / DT && !n(); k++) t.run(DT, () => { t.calm(); t.hold(() => box.side * PLANK)(); });
      expect(n(), `${size} người`).toBe(1);
      for (const p of t.players) if (p.life === 'up') expect(p.sh).toBe(RAFT.goods.armor[size - 1]);
      if (size > 1) expect(last.sh).toBe(0);
    }
  });
});

describe('quái lên bè', () => {
  it('con nào cũng nhảy từ bờ lên theo cung thấy được; không ai đứng ngoài mép bè; 3 hạt, 2 khúc', () => {
    for (const seed of [1, 2, 3]) for (const name of ['Khúc Lặng', 'Khúc Xiết'] as const) {
      const t = raft(name, ALL, seed), flown = new Set<number>(), seen = new Map<number, EnemyKind>();
      t.run(40, () => {
        t.players.forEach((p, i) => { p.hp = p.mhp; if (p.m.x === 0) t.place(p, i); });
        for (const p of t.players) expect(Math.abs(p.m.x - t.c.x) <= RAFT.w / 2 && Math.abs(p.m.z - t.c.z) <= RAFT.d / 2).toBe(true);
        for (const f of t.g.foes.values()) {
          if (!f.dead && !seen.has(f.id)) { seen.set(f.id, f.kind); expect(f.leap, `${name} hạt ${seed} ${f.kind}`).toBeTruthy(); }
          if (!f.dead && f.spawn <= t.clock.now && !(f.leap && t.clock.now < f.leap.t1)) { expect(Math.abs(f.x - t.c.x) <= RAFT.w / 2 && Math.abs(f.z - t.c.z) <= RAFT.d / 2, `${f.kind} ở ${f.x - t.c.x}, ${f.z - t.c.z}`).toBe(true); if (t.clock.now % 4 < DT) t.g.hurtFoe(f, { by: null, dmg: 120 }); }
        }
      });
      for (const e of t.events) if (e.k === 'leap' && !flown.has(e.id)) {
        flown.add(e.id);
        expect(Math.abs(e.fx - t.c.x)).toBeGreaterThan(RAFT.w / 2 + 1); expect(Math.abs(e.x - t.c.x)).toBeLessThan(RAFT.w / 2);
        expect(e.up).toBeGreaterThan(0.8); expect(e.t1 - e.t0).toBeGreaterThanOrEqual(0.5);
      }
      expect(seen.size).toBeGreaterThan(8);
      expect([...seen.keys()].filter((id) => !flown.has(id) && t.g.foes.get(id) === undefined).length, 'con nào cũng có sự kiện nhảy').toBeLessThanOrEqual(0);
    }
  });
});

describe('tướng mới trên bè', () => {
  const inside = (t: ReturnType<typeof raft>, f: { x: number; z: number }) => Math.abs(f.x - t.c.x) <= RAFT.w / 2 && Math.abs(f.z - t.c.z) <= RAFT.d / 2;
  it('Heracles ném quái ra sông thì nó rơi lại trong mép bè và vẫn đánh được', () => {
    for (const [dx, dz] of [[PLANK, 0], [-PLANK, 0], [0, 7], [0, -7], [PLANK, 7]]) {
      const t = raft('Khúc Lặng', ['heracles']), [h] = t.players;
      for (const f of t.g.foes.values()) f.dead = true;
      t.place(h, dx, dz); h.m.yaw = 0;
      const f = t.g.spawn('minion', h.m.x - Math.sign(dx) * 1.2, h.m.z - (dx ? 0 : Math.sign(dz) * 1.2), t.r.id); f.spawn = 0; f.stun = 99;
      const press = (b: number, ax: number, az: number) => t.room.handle(h, { t: 'in', i: [{ q: ++seq, b, mx: 0, mz: 0, yaw: Math.atan2(ax - h.m.x, az - h.m.z), ax, az }] });
      let seq = h.ack; press(BTN.B, f.x, f.z); t.run(0.1);
      expect(h.held, `${dx},${dz}`).toBe(f.id);
      press(0, h.m.x, h.m.z); t.run(0.05); press(BTN.B, t.c.x + dx * 3, t.c.z + dz * 3); t.run(1);
      expect(h.held).toBe(0); expect(f.leap).toBeUndefined(); expect(inside(t, f), `${f.x - t.c.x}, ${f.z - t.c.z}`).toBe(true); expect(f.hp).toBeLessThan(f.mhp);
    }
  });
  it('hoá đá hay ru ngủ con đang khuỵu trên bờ hoặc đang bay: nó xuống bè chứ không ở lại ngoài sông', () => {
    for (const wait of [0.05, 0.3, 0.7, 1.1]) for (const how of ['stone', 'lull'] as const) {
      const t = raft('Khúc Lặng'), hit = new Set<number>();
      t.run(0.05); t.run(wait, t.hold(() => 0));
      for (const f of t.g.foes.values()) if (f.leap && t.clock.now < f.leap.t1) { hit.add(f.id); if (how === 'stone') f.frozen = f.stone = t.clock.now + 2; else f.lull = t.clock.now + 2; t.g.cancel(f); }
      expect(hit.size, `${how} ${wait}`).toBeGreaterThan(0);
      t.run(0.1); for (const f of t.g.foes.values()) if (hit.has(f.id)) expect(inside(t, f), `${how} ${wait} ${f.kind}`).toBe(true);
    }
  });
  it('bot ba tướng mới đánh trọn hai khúc: có ném, hoá đá, ru ngủ; không con nào sống mà kẹt ngoài bè', () => {
    const used = { held: 0, stone: 0, lull: 0 };
    for (const seed of [1, 2, 3]) {
      const t = setupRun(['heracles', 'orpheus', 'medusa'], seed, 1, 'c3:2', false, 3), g = t.g;
      for (let i = 0; i < 400 / DT && g.phase === 'floor' && g.n === 2; i++) {
        t.tick(); t.events.length = 0;
        const r = g.active; if (!r?.waves) continue;
        const c = middle(r);
        for (const f of g.foes.values()) {
          if (f.held) used.held++; if ((f.stone ?? 0) > g.now) used.stone++; if ((f.lull ?? 0) > g.now) used.lull++;
          if (f.dead || f.held || f.room !== r.id || f.spawn > g.now || (f.leap && g.now <= f.leap.t1)) continue;
          expect(Math.abs(f.x - c.x) <= RAFT.w / 2 && Math.abs(f.z - c.z) <= RAFT.d / 2, `hạt ${seed} ${f.kind} ở ${f.x - c.x}, ${f.z - c.z}`).toBe(true);
        }
      }
      expect(g.phase === 'floor' && g.n === 2, `hạt ${seed} đi hết tầng`).toBe(false);
    }
    for (const [k, n] of Object.entries(used)) expect(n, k).toBeGreaterThan(0);
  });
});

describe('Ngã Ba Hạc', () => {
  /** đứng lên ván để bè tới cửa `gate` của ngã đang tới; cỡ nhóm nào thì nửa nhóm lái */
  const aim = (t: ReturnType<typeof raft>, pick: (k: { gate: number }, i: number) => number) => () => {
    const q = t.g.raft; if (!q) return;
    const i = whats(t.events).filter((w) => w === 'pass').length, k = t.plan.forks[i], d = k ? k.mid + GATES[pick(k, i)] - q.off : 0;
    t.players.forEach((p, n) => t.place(p, Math.abs(d) > 1 ? Math.sign(d) * PLANK : 0, n * 1.5 - 2));
  };
  it('một mình vào đúng ba cửa là xong, không cần gợi ý', () => {
    for (const seed of [1, 2, 3, 4]) {
      const t = raft('Ngã Ba Hạc', ['healer'], seed);
      t.run(90, aim(t, (k) => k.gate));
      expect(whats(t.events), `hạt ${seed}`).toEqual(['go', 'pass', 'pass', 'pass', 'dock', 'end']);
      expect(t.g.done.has(t.r.id)).toBe(true); expect(t.events.some((e) => e.k === 'room' && e.what === 'hint')).toBe(false);
    }
  });
  it('đi đúng hết thì cả câu đố 45 đến 52 giây; cửa nào cũng thấy được ít nhất 4,7 giây trước lúc nước hút, kể cả khi phải băng từ mạn này sang mạn kia', () => {
    for (const classes of [['healer'], ALL] as ClassId[][]) for (const seed of [1, 2, 3, 4]) {
      const t = raft('Ngã Ba Hạc', classes, seed), go = aim(t, (k) => k.gate), from = t.clock.now, seen: number[] = [], sucked: number[] = [];
      // chạy ngang mặt bè tới ván mất 3 giây nên 3 giây đầu mỗi ngã chưa lái được
      let at = from, n0 = 0;
      const steer = () => { const n = whats(t.events).filter((w) => w === 'pass').length; if (n !== n0) { n0 = n; at = t.clock.now; } if (t.clock.now - at > 3) go(); else t.gather(); };
      // cù lao hai bên cửa lọt vào khung khi cửa còn 10,2 m và bè đã sang nửa sông của cửa đó: đo lúc đứng sát đuôi bè
      for (let i = 0; i < 90 / DT && !t.g.done.has(t.r.id); i++) {
        t.run(DT, steer);
        const q = t.g.raft; if (!q) break;
        t.plan.forks.forEach((k, n) => { if (q.dist >= k.at - 10.2 && Math.abs(q.off - k.mid - GATES[k.gate]) <= 13) seen[n] ??= t.clock.now; if (q.dist >= k.at - RAFT.fork.pull) sucked[n] ??= t.clock.now; });
      }
      const sec = t.clock.now - from;
      expect(t.g.done.has(t.r.id)).toBe(true);
      expect(sec, `${classes.length} người, hạt ${seed}`).toBeGreaterThanOrEqual(45); expect(sec).toBeLessThanOrEqual(52);
      for (let n = 0; n < 3; n++) expect(sucked[n] - seen[n], `ngã ${n}`).toBeGreaterThanOrEqual(4.7);
    }
  });
  it('bốn trạng thái: ở ngã nào vào sai thì cũng quay lại đúng đầu ngã đó, không mất máu', () => {
    for (const at of [0, 1, 2]) for (const miss of [1, 2]) {
      const t = raft('Ngã Ba Hạc', ALL);
      let since = 0, back: { dist: number; off: number } | null = null;
      t.run(110, () => {
        if (!since && whats(t.events).includes('whirl')) since = t.clock.now;
        if (since && !back && t.clock.now > since + RAFT.fork.whirl) back = { ...t.g.raft! };
        aim(t, (k, i) => (i === at && !since ? (k.gate + miss) % 3 : k.gate))();
      });
      expect(t.events.flatMap((e) => (e.k === 'raft' ? [`${e.what}${e.n}`] : []))).toEqual(['go0', ...[0, 1, 2].flatMap((i) => (i === at ? [`whirl${i}`, `pass${i}`] : [`pass${i}`])), 'dock0', 'end0']);
      expect(back!.dist).toBeCloseTo(at * RAFT.fork.len, 0); expect(back!.off).toBeCloseTo(t.plan.forks[at].mid, 0);
      for (const p of t.players) expect(p.hp).toBe(p.mhp);
    }
  });
  it('đứng yên mãi: gợi ý hai lần, sau lần hai nước đưa vào cửa đúng nên không ai kẹt', () => {
    const t = raft('Ngã Ba Hạc', ALL, 2);
    t.run(PUZZLE.hint[1] + 75, () => t.gather());
    expect(t.events.flatMap((e) => (e.k === 'room' && e.what === 'hint' ? [e.n] : []))).toEqual([1, 2]);
    expect(t.g.done.has(t.r.id)).toBe(true);
  });
  it('ba cửa vừa lọt bè: cách nhau rộng hơn bè, và đèn giả không bao giờ ở cửa đúng', () => {
    expect(GATES[1] - GATES[0]).toBeGreaterThan(RAFT.w + 2);
    for (let seed = 1; seed <= 40; seed++) { const f = buildFloor(2, seed, 2, 3); for (const k of course(f, f.raft!.rooms[0]).forks) { expect(k.fake).not.toBe(k.gate); expect(gateOf(GATES[k.gate])).toBe(k.gate); } }
  });
});

describe('gục, vào lại, gói tin', () => {
  it('cả nhóm gục thì chặng về đầu, hàng đã vớt cũng mất', () => {
    const t = raft('Khúc Lặng', ['mage', 'archer']), side = t.plan.goods[0].side;
    t.run(t.plan.goods[0].at / RAFT.speed + 2, () => { t.calm(); t.hold(() => side * PLANK)(); });
    // món vớt lên nằm đúng một hàng sát mạn; tim rơi từ quái thì chỗ khác
    const mine = [...t.g.objs.values()].filter((o) => o.kind === t.plan.goods[0].kind && Math.abs(o.x - t.c.x - side * (RAFT.w / 2 - 1.4)) < 0.01).map((o) => o.id);
    expect(mine.length).toBeGreaterThan(0);
    for (const p of t.players) { p.hp = 0; p.life = 'down'; p.downUntil = 0; }
    t.run(8);
    expect(t.events.some((e) => e.k === 'wipe')).toBe(true); expect(t.g.raft).toBeNull();
    expect([...t.g.objs.values()].filter((o) => mine.includes(o.id) && o.st !== 2)).toEqual([]);
    for (const id of t.r.doors) expect(t.g.obj(id).st).toBe(0);
    t.gather(); t.run(0.2);
    expect(t.g.raft!.dist).toBeLessThan(1);
  });
  it('vào lại giữa chặng: gói `s` đầu tiên đã có đúng quãng sông', () => {
    const t = raft('Khúc Xiết', ['mage', 'archer']);
    t.run(12, () => { t.calm(); t.hold(() => PLANK)(); });
    const p = t.players[0]; p.awaySince = t.clock.now; t.run(1); p.awaySince = 0; t.got.length = 0; t.run(0.1);
    const s = JSON.parse(t.got[0]) as Extract<ServerMsg, { t: 's' }>;
    expect(s.raft![0]).toBeGreaterThan(15); expect(Math.abs(s.raft![0] - t.g.raft!.dist)).toBeLessThan(0.3); expect(Math.abs(s.raft![1] - t.g.raft!.off)).toBeLessThan(0.3);
  });
  it('trường `raft` tốn dưới 1 KB mỗi giây mỗi người', () => {
    const t = raft('Khúc Xiết', ALL);
    t.got.length = 0;
    t.run(10, () => { t.calm(); t.hold(() => -PLANK)(); });
    const bytes = t.got.reduce((n, s) => n + (/,"raft":\[[^\]]*\]/.exec(s)?.[0].length ?? 0), 0) / 10;
    expect(bytes).toBeGreaterThan(100); expect(bytes).toBeLessThan(1000);
  });
});

describe('đứng dậy, vào lại ở chỗ còn đi tiếp được', () => {
  const LEGS = 3;
  /** bot chơi tầng 2 tới khi xong `done` chặng và không còn trận nào; quái lên bè là chết ngay cho nhanh */
  function past(done: number, size: number, seed: number) {
    const t = setupRun(ALL.slice(0, size), seed, 1, 'c3:2', false, 3), g = t.g, legs = g.floor.raft!.rooms;
    const count = () => legs.filter((id) => g.done.has(id)).length;
    const go = (sec: number, ok: () => boolean) => {
      for (let i = 0; i < sec / DT && !ok(); i++) { t.tick(); t.events.length = 0; for (const f of g.foes.values()) if (!f.dead && f.spawn <= g.now) g.hurtFoe(f, { by: null, dmg: 1e6 }); }
      return ok();
    };
    expect(go(400, () => count() === done && !g.active), `tới được lúc xong ${done} chặng`).toBe(true);
    /** đi tiếp được: vào chặng kế, hoặc hết chặng thì xuống được cầu thang */
    const onward = () => go(60, () => (done < LEGS ? g.active?.id === legs[done] : g.phase !== 'floor' || g.n !== 2));
    return { ...t, go, onward };
  }
  it('cả nhóm gục lúc không có trận: xong mấy chặng thì cũng đi tới được phòng kế', () => {
    for (const size of [1, 4]) for (let seed = 1; seed <= 6; seed++) for (let done = 0; done <= LEGS; done++) {
      const t = past(done, size, seed), souls = t.g.souls;
      // nửa số lượt gục ngay khi bè khớp bến, nửa kia đi thêm một quãng rồi mới gục
      if (seed % 2) t.go(3, () => !!t.g.active);
      if (t.g.active || t.g.phase !== 'floor') continue;
      for (const p of t.g.players()) { p.hp = 0; p.life = 'down'; p.downUntil = 1e9; }
      expect(t.go(8, () => t.g.souls < souls)).toBe(true);
      expect(t.onward(), `${size} người, hạt ${seed}, xong ${done} chặng`).toBe(true);
    }
  }, 120_000);
  it('gục giữa chặng thì đứng ở bến ngay trước chặng đó và lên lại được', () => {
    for (let leg = 0; leg < LEGS; leg++) for (const seed of [1, 2]) {
      const t = past(leg, 2, seed), souls = t.g.souls;
      expect(t.onward()).toBe(true); t.go(1, () => false);
      for (const p of t.g.players()) { p.hp = 0; p.life = 'down'; p.downUntil = 1e9; }
      expect(t.go(8, () => t.g.souls < souls)).toBe(true); expect(t.g.active).toBeNull();
      expect(t.onward(), `hạt ${seed}, chặng ${leg}`).toBe(true);
    }
  }, 60_000);
  it('rớt mạng ở bến cũ rồi nối lại sau khi bè đã đi: vẫn ở cùng bờ với đồng đội', () => {
    for (let leg = 0; leg < LEGS; leg++) {
      const t = past(leg, 2, 1), [, b] = t.g.players(), at = { ...b.m };
      b.awaySince = t.g.now; b.m.x = at.x; b.m.z = at.z;
      expect(t.onward()).toBe(true); expect(t.go(200, () => !t.g.active)).toBe(true);
      b.awaySince = 0;
      // cửa về bến cũ đã khoá hẳn: cả hai phải ở phía bên này của nó
      const g = t.g, { dir, rooms } = g.floor.raft!, r = g.floor.rooms[rooms[leg]], old = r.doors.map((id) => g.obj(id)).find((d) => (d.z - middle(r).z) * dir < 0)!;
      expect(old.st).toBe(1);
      for (const p of g.players()) expect((p.m.z - old.z) * dir, `chặng ${leg}`).toBeGreaterThan(0);
    }
  }, 60_000);
  it('vào muộn khi phòng không còn ai khác: đứng ở bến mới nhất, không đứng ở bến đầu', () => {
    for (let done = 0; done <= LEGS; done++) {
      const t = past(done, 1, 2), g = t.g, [old] = g.players();
      t.room.remove(old.id);
      const p = new Player(9, 'Muộn', 0, false, () => {});
      t.room.join(p);
      const last = g.floor.raft!.rooms[done - 1], dir = g.floor.raft!.dir;
      if (last !== undefined) expect((p.m.z - middle(g.floor.rooms[last]).z) * dir, `xong ${done} chặng`).toBeGreaterThan(RAFT.d / 2);
      else expect(p.m.z).toBe(g.floor.spawn[0].z);
      expect(g.world.free(p.m.x, p.m.z, 0.3)).toBe(true);
    }
  }, 60_000);
  it('server khởi động lại giữa tầng: dựng lại từ bến đầu với cửa mở, đi tiếp được', () => {
    for (let done = 1; done <= LEGS; done++) {
      const t = past(done, 2, 3), g = t.g;
      g.resumeRun(2, 3, g.souls, false, 3, g.elapsed, g.openChests());
      expect(t.go(60, () => g.active?.id === g.floor.raft!.rooms[0]), `lưu lúc xong ${done} chặng`).toBe(true);
    }
  }, 60_000);
  it('tầng không có bè: gục ngoài trận thì vẫn về đầu tầng như cũ', () => {
    for (const [chapter, floor] of [[1, 1], [2, 1], [3, 1], [3, 3]] as const) {
      const t = setupRun(['warrior'], 3, 1, `c${chapter}:${floor}`, false, chapter), g = t.g, [p] = g.players(), souls = g.souls;
      for (const r of g.floor.rooms) if (r.kind !== 'exit') g.done.add(r.id);
      const far = g.floor.rooms.at(-1)!; p.m = newMove(middle(far)); p.hp = 0; p.life = 'down'; p.downUntil = 1e9;
      for (let i = 0; i < 8 / DT && g.souls === souls; i++) t.tick();
      expect(g.souls).toBe(souls - 1); expect(Math.hypot(p.m.x - g.floor.spawn[0].x, p.m.z - g.floor.spawn[0].z), `chương ${chapter} tầng ${floor}`).toBeLessThan(1);
    }
  });
});

describe('rương bỏ lại trên bãi', () => {
  /** xong hai chặng đầu, rương bãi cát chưa mở; `on` đặt từng người lên bè hay về bãi */
  function beach(classes: ClassId[]) {
    const t = raft('Khúc Xiết', classes), chest = [...t.g.objs.values()].find((o) => o.kind === 'chest' && t.g.room(o.room).kind === 'camp')!, dir = t.g.floor.raft!.dir;
    for (const f of t.g.foes.values()) f.dead = true;
    for (const p of t.players) { p.hp = 0; p.life = 'down'; p.downUntil = 1e9; }
    t.run(6); expect(t.g.active).toBeNull(); t.g.setObj(chest, 0); t.events.length = 0;
    const on = (list: boolean[]) => list.forEach((up, i) => { if (up) t.place(t.players[i], i * 1.5 - 2); else t.players[i].m = newMove({ x: chest.x + i - 1, z: chest.z + dir * 1.5 }); });
    return { ...t, chest, on, nags: () => whats(t.events).filter((w) => w === 'chest').length };
  }
  it('lần đầu bước lên thì nhắc và bè chưa đi; bước xuống rồi lên lại thì đi, không nhắc nữa', () => {
    const t = beach(['warrior']);
    t.on([true]); t.run(12); expect([t.g.active, t.nags()]).toEqual([null, 1]);
    t.on([false]); t.run(0.5); expect(t.g.active).toBeNull();
    t.on([true]); t.run(0.5); expect([t.g.active?.id, t.nags()]).toEqual([t.r.id, 1]);
    // gục rồi lên lại chặng đó: đã nhắc rồi thì thôi
    t.players[0].hp = 0; t.players[0].life = 'down'; t.players[0].downUntil = 1e9; t.run(6);
    t.on([true]); t.run(0.5); expect([t.g.active?.id, t.nags()]).toEqual([t.r.id, 1]);
  });
  it('rương mở rồi thì đi ngay: mở từ trước, hoặc đồng đội mở trong lúc đang chờ', () => {
    const t = beach(['warrior']); t.g.setObj(t.chest, 1);
    t.on([true]); t.run(0.2); expect([t.g.active?.id, t.nags()]).toEqual([t.r.id, 0]);
    const u = beach(['warrior', 'mage']);
    u.on([true, false]); u.run(6); expect([u.g.active, u.nags()]).toEqual([null, 1]);
    u.g.setObj(u.chest, 1); u.run(4.3); expect(u.g.active?.id).toBe(u.r.id);
  });
  it('nhóm đông: người lên muộn không tính là lên lại, một người trong số đã được nhắc bước xuống rồi lên là đi', () => {
    const t = beach(ALL);
    t.on([true, true, true, false]); t.run(5); expect([t.g.active, t.nags()]).toEqual([null, 1]);
    t.on([true, true, true, true]); t.run(6); expect(t.g.active).toBeNull();
    t.on([true, false, true, true]); t.run(0.3); t.on([true, true, true, true]); t.run(0.3);
    expect([t.g.active?.id, t.nags()]).toEqual([t.r.id, 1]);
  });
  it('chặng không có rương sau lưng thì không nhắc', () => {
    for (const name of ['Ngã Ba Hạc', 'Khúc Lặng'] as const) { const t = raft(name); expect(t.g.active?.id).toBe(t.r.id); expect(whats(t.events)).not.toContain('chest'); }
  });
});
