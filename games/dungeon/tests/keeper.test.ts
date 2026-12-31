import { describe, expect, it } from 'vitest';
import { CLASSES as STATS, DT, LANTERN } from '../shared/config.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { BTN, EF, ENEMY_KINDS } from '../shared/types.ts';
import type { ClassId, GameEvent, ServerMsg, SnapEnemy } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe } from '../server/sim.ts';

const CLASSES: ClassId[] = ['warrior', 'mage', 'healer', 'archer'];
const K = LANTERN.keeper;
const FLOOR = CHAPTERS[2].floors.findIndex((f) => f.build === 'lantern') + 1;

/** vào thẳng Bến Hồn: phòng trước coi như xong, cả nhóm đứng trong phòng, trùm đã hiện và đứng yên chờ test ra lệnh */
function shore(classes: ClassId[] = ['warrior'], o: { level?: 0 | 1 | 2; seed?: number; /** để lính được gọi ở lại */ minions?: boolean } = {}) {
  const clock = { now: 0 };
  const room = new Room('TEST', buildFloor, clock, { level: o.level ?? 1, chapter: 2 }, { seed: () => o.seed ?? 3, force: `c2:${FLOOR}`, test: true } as never);
  const got: ServerMsg[] = [], events: GameEvent[] = [];
  const join = (cls: ClassId) => {
    const id = room.players.size + 1;
    const p = new Player(id, `P${id}`, 0, false, (s) => { const m = JSON.parse(s) as ServerMsg; if (id === 1) { got.push(m); if (m.t === 's') events.push(...(m.ev ?? [])); } });
    room.join(p);
    room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = classes.map(join);
  room.handle(players[0], { t: 'start' });
  const g = room.game;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      // lính được gọi có đòn riêng, làm nhiễu phép đo đòn của trùm
      if (!o.minions) for (const f of g.foes.values()) if (f.kind === 'minion') { g.cancel(f); g.foes.delete(f.id); }
      clock.now += DT; room.tick();
    }
  };
  const run = (sec: number) => tick(Math.ceil(sec / DT));
  const hall = g.floor.rooms.find((r) => r.boss === 'keeper')!, mid = { x: (hall.x0 + hall.x1) / 2, z: (hall.z0 + hall.z1) / 2 };
  const place = (p: Player, x: number, z: number) => { p.m = newMove({ x, z }, 0); };
  const obj = () => [...g.objs.values()].find((q) => q.kind === 'lantern')!;
  /** đèn nằm sàn ở (x,z) tính từ giữa phòng */
  const lamp = (x: number, z: number) => { const l = obj(); l.x = mid.x + x; l.z = mid.z + z; g.setObj(l, 0, 0); };
  let seq = 0;
  const press = (p: Player, b: number, aim: { x: number; z: number }) => {
    for (const bits of [b, 0]) { room.handle(p, { t: 'in', i: [{ q: ++seq, mx: 0, mz: 0, yaw: Math.atan2(aim.x - p.m.x, aim.z - p.m.z), b: bits, ax: aim.x, az: aim.z }] }); tick(); }
  };
  const enter = () => {
    for (const r of g.floor.rooms) if (r !== hall) g.done.add(r.id);
    g.foes.clear();
    players.forEach((p, i) => place(p, mid.x - 1 + i * 0.7, mid.z + 3));
    run(0.2);
  };
  enter();
  run(0.5);
  const of = (kind: string) => [...g.foes.values()].filter((f) => f.kind === kind && !f.dead);
  const king = () => of('keeper').find((f) => f.mhp < 1e6)!;
  /** không tự ra đòn, không gọi lính */
  const quiet = () => { const k = king(); g.cancel(k); k.ai.state = 'idle'; k.ai.next = Infinity; };
  // bắt lại trước khi hắn ra đòn đầu, rồi đợi hết màn ra mắt
  quiet(); run(2.5);
  /** cho máu xuống dưới mốc rồi đợi bốn hình ra tới cột */
  const split = () => { const k = king(); k.hp = k.mhp * 0.64; run(2); events.length = 0; return { k, fakes: of('keeper').filter((f) => f !== k) }; };
  /** đoạn 3: hình thật bị tìm ra, hết choáng */
  const hunt = () => { const k = king(); split(); k.hp = k.mhp * 0.28; run(0.1); run(K.split.stun + 0.2); quiet(); k.x = mid.x; k.z = mid.z - 4; events.length = 0; return k; };
  const rows = () => (got.filter((m) => m.t === 's').at(-1) as Extract<ServerMsg, { t: 's' }>).e.filter((e) => ENEMY_KINDS[e[1]] === 'keeper');
  return { room, g, clock, players, join, got, events, tick, run, place, obj, lamp, press, mid, hall, of, king, quiet, split, hunt, rows, enter };
}
const evs = <T extends GameEvent['k']>(list: GameEvent[], k: T) => list.filter((e): e is Extract<GameEvent, { k: T }> => e.k === k);

describe('Kẻ Dắt Hồn: phòng và luật sáng', () => {
  it('là trùm cuối tầng đèn: hạ hắn thì cửa mở và cầu thang đi được', () => {
    const t = shore(), k = t.king();
    t.lamp(k.x - t.mid.x, k.z - t.mid.z); t.tick(2);
    expect([k.immune, t.g.hurtFoe(k, { by: null, dmg: 1e6 }) > 0, t.g.active?.id]).toEqual([false, true, t.hall.id]);
    t.run(0.2);
    expect([t.g.done.has(t.hall.id), t.hall.doors.map((id) => t.g.obj(id).st), [...t.g.objs.values()].find((o) => o.kind === 'stairs')!.st]).toEqual([true, [0, 0], 1]);
  });
  it('đèn để xa thì đánh bao nhiêu hắn cũng không mất máu; mang lại thì mất', () => {
    const t = shore(['archer']), p = t.players[0], k = t.king();
    const shoot = () => { t.place(p, k.x, k.z + 6); for (let i = 0; i < 6; i++) { t.press(p, BTN.A, k); t.run(0.5); } };
    t.lamp(-12, 10);
    shoot();
    expect(k.hp).toBe(k.mhp);
    t.lamp(k.x - t.mid.x + 2, k.z - t.mid.z);
    shoot();
    expect(k.hp).toBeLessThan(k.mhp);
  });
});

/** phần máu mất khi đứng ở (dx,dz) so với trùm lúc hắn ra đòn `move` */
function struck(move: 'ring' | 'hand', stand: 'in' | 'out') {
  const t = shore(), p = t.players[0], k = t.king();
  t.place(p, k.x, k.z + 7);
  t.events.length = 0;
  // vòng chuông là đòn đầu của chu kỳ, tay xương là đòn kế
  k.ai.next = 0; t.tick(3);
  if (move === 'hand') { t.run(2.5); t.place(p, k.x, k.z + 6); k.ai.next = 0; p.hp = p.mhp; p.invulnUntil = 0; t.events.length = 0; t.tick(3); }
  const tele = evs(t.events, 'tele')[0];
  expect(tele.shape.k).toBe(move === 'ring' ? 'ring' : 'circle');
  k.ai.next = Infinity;
  if (stand === 'out') t.place(p, move === 'ring' ? k.x : tele.x + 3, move === 'ring' ? k.z + 2 : tele.z);
  p.hp = p.mhp;
  t.run(1.4);
  return { lost: p.mhp - p.hp, warn: tele.t1 - tele.t0 };
}

describe('Kẻ Dắt Hồn: đoạn rung chuông', () => {
  it('sóng chuông trúng người đứng xa, sát hắn thì an toàn; báo 1,3 giây', () => {
    const hit = struck('ring', 'in');
    expect([hit.lost > 0, struck('ring', 'out').lost, hit.warn]).toEqual([true, 0, expect.closeTo(K.ring.windup, 1)]);
  });
  it('tay xương trúng người đứng yên, bước ra thì né được', () => {
    const hit = struck('hand', 'in');
    expect([hit.lost > 0, struck('hand', 'out').lost]).toEqual([true, 0]);
  });
  it('từ hai người, tay thứ hai trồi dưới chân người khác sau 1 giây', () => {
    const t = shore(['warrior', 'mage']), [a, b] = t.players, k = t.king();
    t.place(a, k.x - 5, k.z); t.place(b, k.x + 6, k.z);
    k.ai.next = 0; t.tick(3); t.run(1.5); k.ai.next = Infinity; t.run(1); t.events.length = 0;
    k.ai.next = 0; t.run(1.5);
    const tele = evs(t.events, 'tele').filter((e) => e.shape.k === 'circle');
    expect([tele.length, tele[1].t0 - tele[0].t0]).toEqual([2, expect.closeTo(K.group.gap[1], 1)]);
    expect(Math.hypot(tele[0].x - tele[1].x, tele[0].z - tele[1].z)).toBeGreaterThan(5);
  });
  it('bốn người: cả sóng chuông lẫn cú chộp đều kèm tay xương dưới chân người khác', () => {
    const t = shore(CLASSES), k = t.king();
    for (const p of t.players) p.invulnUntil = Infinity;
    // hết đòn là hắn tự hẹn giờ lại, nên phải ghìm từng tick: chỉ đo đúng một đòn
    const one = (f: Foe, sec: number) => { t.events.length = 0; f.ai.next = 0; t.tick(); for (let i = 0; i < sec / DT; i++) { f.ai.next = Infinity; t.tick(); } };
    const hands = (sec: number) => { one(k, sec); return evs(t.events, 'tele').filter((e) => e.shape.k === 'circle').length; };
    t.players.forEach((p, i) => t.place(p, k.x - 4 + i * 2.5, k.z + 5));
    expect(hands(2.5)).toBe(3);
    const h = t.hunt();
    t.players.forEach((p, i) => t.place(p, h.x - 4 + i * 2.5, h.z + 5));
    t.lamp(t.players[0].m.x - t.mid.x, t.players[0].m.z - t.mid.z); t.press(t.players[0], BTN.USE, t.obj());
    expect(t.players[0].carry).toBe(t.obj().id);
    one(h, 2.5);
    expect(evs(t.events, 'tele').map((e) => e.shape.k).sort()).toEqual(['circle', 'circle', 'circle', 'line']);
  });
  it('cả trận gọi đúng hai lượt, không quá bốn lính', () => {
    const t = shore(CLASSES, { level: 2, minions: true }), k = t.king();
    let spawned = 0;
    const count = () => { spawned += evs(t.events, 'spawn').filter((e) => e.kind === 'minion').length; t.events.length = 0; };
    for (const p of t.players) p.invulnUntil = Infinity;
    t.run(20); count();
    expect(spawned).toBe(2);
    for (const hp of [0.64, 0.28]) { k.hp = k.mhp * hp; t.run(12); count(); }
    k.hp = k.mhp * 0.2; t.run(20); count();
    expect(spawned).toBe(4);
  });
});

describe('Kẻ Dắt Hồn: bốn cái bóng', () => {
  it('một người thì ba hình, từ hai người thì bốn, mỗi hình một cột', () => {
    for (const [classes, n] of [[['warrior'], 3], [['warrior', 'mage'], 4], [CLASSES, 4]] as const) {
      const t = shore([...classes]);
      t.split();
      const at = t.of('keeper').map((f) => `${Math.sign(f.x - t.mid.x)},${Math.sign(f.z - t.mid.z)}`);
      expect([at.length, new Set(at).size]).toEqual([n, n]);
    }
  });
  it('đèn chưa lại gần thì không gì trong snapshot phân biệt được; thật không đứng cố định một số thứ tự', () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const t = shore(['warrior', 'mage'], { seed });
      t.lamp(0, 0);
      const k = t.king();
      k.wet = k.oiled = k.mark = t.clock.now + 30; k.stagger = 60;
      t.split(); t.tick(3);
      const rows = t.rows(), bare = (e: SnapEnemy) => JSON.stringify([e[1], e[5], e[6], e[7], e[8]]);
      expect(new Set(rows.map(bare)).size, `hạt ${seed}`).toBe(1);
      places.add(rows.findIndex((e) => e[0] === k.id));
    }
    expect(places.size).toBeGreaterThan(2);
  });
  it('đèn đủ gần thì chỉ hình thật có bit bóng đổ; gần hình giả thì không', () => {
    const t = shore(['warrior', 'mage']), { k, fakes } = t.split();
    t.lamp(fakes[0].x - t.mid.x + 1, fakes[0].z - t.mid.z); t.tick(4);
    expect(t.rows().filter((e) => e[6] & EF.SHADOW)).toEqual([]);
    t.lamp(k.x - t.mid.x + 1, k.z - t.mid.z); t.tick(4);
    expect(t.rows().filter((e) => e[6] & EF.SHADOW).map((e) => e[0])).toEqual([k.id]);
  });
  it('đánh trúng hình giả thì nó nổ tròn 3 mét (né được) rồi biến mất', () => {
    for (const away of [false, true]) {
      const t = shore(['warrior', 'mage']), p = t.players[0], { fakes } = t.split(), f = fakes[0];
      t.lamp(f.x - t.mid.x, f.z - t.mid.z);
      t.place(p, f.x + 2, f.z); t.tick();
      t.g.hurtFoe(f, { by: p, dmg: 20 });
      t.tick(3);
      const tele = evs(t.events, 'tele')[0];
      expect([tele.shape, tele.t1 - tele.t0]).toEqual([{ k: 'circle', r: K.burst.r }, expect.closeTo(K.burst.windup, 1)]);
      if (away) t.place(p, f.x + 5, f.z);
      t.run(1);
      expect([p.hp === p.mhp, t.g.foes.has(f.id), t.of('keeper').length]).toEqual([away, false, 3]);
    }
  });
  it('đánh trúng hình thật thì bóng giả tan hết và hắn choáng 5 giây, ăn đủ đòn', () => {
    const t = shore(['warrior', 'mage']), { k } = t.split();
    t.lamp(k.x - t.mid.x, k.z - t.mid.z); t.tick(2);
    t.g.hurtFoe(k, { by: t.players[0], dmg: 20 });
    t.tick(2);
    expect([t.of('keeper').length, k.stun - t.clock.now]).toEqual([1, expect.closeTo(K.split.stun, 0)]);
    const hp = k.hp;
    expect(t.g.hurtFoe(k, { by: null, dmg: 100 })).toBe(100);
    expect(k.hp).toBe(hp - 100);
  });
  it('quá 14 giây thì rung chuông rồi các hình đổi cột, lướt qua giữa phòng', () => {
    const t = shore(['warrior', 'mage']), { k } = t.split();
    t.lamp(0, 0);
    for (const p of t.players) p.invulnUntil = Infinity;
    const before = `${k.x.toFixed(1)},${k.z.toFixed(1)}`, seen = new Set<string>([before]);
    let ring = 0, central = false;
    for (let round = 0; round < 4; round++) for (let i = 0; i < (K.split.limit + 4) / DT; i++) {
      t.tick();
      ring += evs(t.events, 'tele').filter((e) => e.shape.k === 'ring').length; t.events.length = 0;
      central ||= Math.hypot(k.x - t.mid.x, k.z - t.mid.z) < 0.5;
      if (Math.hypot(k.x - t.mid.x, k.z - t.mid.z) > 6) seen.add(`${k.x.toFixed(1)},${k.z.toFixed(1)}`);
    }
    expect([ring > 0, central, seen.size > 1, t.of('keeper').length]).toEqual([true, true, true, 4]);
  });
});

describe('Kẻ Dắt Hồn: đòi đèn', () => {
  const carry = (t: ReturnType<typeof shore>, p: Player) => { const l = t.obj(); t.place(p, l.x + 1, l.z); t.press(p, BTN.USE, l); expect(p.carry).toBe(l.id); };
  it('chộp người khiêng đèn theo đường thẳng, tránh ngang thì hụt', () => {
    for (const away of [false, true]) {
      const t = shore(), p = t.players[0], k = t.hunt();
      t.lamp(0, 2); carry(t, p);
      t.place(p, k.x, k.z + 7); p.hp = p.mhp; p.invulnUntil = 0;
      k.ai.next = 0; t.tick(3);
      const tele = evs(t.events, 'tele')[0];
      expect([tele.shape.k, tele.t1 - tele.t0]).toEqual(['line', expect.closeTo(K.grab.windup, 1)]);
      k.ai.next = Infinity;
      if (away) t.place(p, k.x + 4, k.z + 7);
      t.run(1.2);
      expect(p.hp === p.mhp).toBe(away);
    }
  });
  it('đèn đổi tay thì hắn quay sang người mới 1,5 giây, đánh từ sau lưng đau gấp 1,3', () => {
    const t = shore(['warrior', 'mage']), [a, b] = t.players, k = t.hunt();
    t.lamp(0, 0); carry(t, a); t.run(0.2);
    expect(k.back).toBeUndefined();
    t.press(a, BTN.USE, a.m); carry(t, b); t.tick(2);
    expect(k.back).toBe(K.turn.mul);
    const back = { x: k.x - Math.sin(k.yaw) * 3, z: k.z - Math.cos(k.yaw) * 3 }, front = { x: k.x + Math.sin(k.yaw) * 3, z: k.z + Math.cos(k.yaw) * 3 };
    expect([t.g.hurtFoe(k, { by: null, dmg: 100, from: back }), t.g.hurtFoe(k, { by: null, dmg: 100, from: front })]).toEqual([130, 100]);
    t.run(K.turn.sec);
    expect(k.back).toBeUndefined();
  });
  /** đèn nằm cách hắn 5 m, đợi tới lúc hắn cúi */
  const bent = () => {
    const t = shore(), k = t.hunt();
    t.lamp(0, 1);
    t.place(t.players[0], t.mid.x - 9, t.mid.z + 9);
    t.run(K.bend.idle - 0.3);
    expect(k.ai.state).toBe('idle');
    for (let i = 0; i < 200 && k.ai.state !== 'revive'; i++) t.tick();
    expect(k.ai.state).toBe('revive');
    return { t, k };
  };
  it('đèn bỏ quá 4 giây thì hắn tới cúi nhặt, lúc đó ăn đòn gấp rưỡi; nhặt được thì đèn tắt 4 giây rồi đứng trên cột', () => {
    const { t, k } = bent();
    expect(t.g.hurtFoe(k, { by: null, dmg: 100 })).toBe(150);
    t.run(K.bend.sec + 0.1);
    expect([t.g.lamp!.r, t.obj().st]).toEqual([0, 3]);
    t.run(K.bend.out);
    expect(t.g.lamp!.r).toBe(LANTERN.radius.hung);
  });
  it('đòn nặng ngắt được cú cúi', () => {
    const { t, k } = bent();
    t.g.hurtFoe(k, { by: t.players[0], dmg: 5, heavy: true });
    t.run(K.bend.sec + 0.2);
    expect([t.g.lamp!.r > 0, t.obj().st, k.frail]).toEqual([true, 0, undefined]);
  });
});

describe('Kẻ Dắt Hồn: nhóm gục, người vào lại', () => {
  it('cả nhóm gục ở đoạn nào cũng đánh lại từ đầu, không sót hình, lính hay đèn', () => {
    for (const phase of [1, 2, 3]) {
      const t = shore(['warrior', 'mage']);
      if (phase === 2) t.split();
      if (phase === 3) t.hunt();
      for (const p of t.players) { p.invulnUntil = 0; t.g.hurtPlayer(p, 9999, { pure: true }); }
      t.run(2);
      expect([t.g.active, t.g.foes.size, t.obj().st === 1], `đoạn ${phase}`).toEqual([null, 0, false]);
      t.enter(); t.run(3);
      expect([t.of('keeper').length, t.king().hp === t.king().mhp], `đoạn ${phase}`).toEqual([1, true]);
    }
  });
  it('nối lại giữa đoạn 2, 3 thì thấy đủ hình, đúng máu để suy ra đoạn', () => {
    for (const phase of [2, 3]) {
      const t = shore(['warrior', 'mage']), p = t.players[0];
      if (phase === 2) t.split(); else t.hunt();
      const n = t.of('keeper').length;
      t.got.length = 0;
      t.room.resume(p); t.tick(3);
      expect([t.rows().length, t.rows()[0][5] <= K.phases[phase - 2] * 1000]).toEqual([n, true]);
    }
  });
  it('người đang bị săn rời phòng ở đoạn 3 thì hắn đi đòi đèn bỏ lại, rồi quay sang người nhặt sau', () => {
    const t = shore(['warrior', 'mage']), [a, b] = t.players, k = t.hunt();
    b.invulnUntil = Infinity; t.place(b, t.mid.x - 9, t.mid.z + 9);
    t.lamp(0, 2); t.place(a, t.mid.x + 1, t.mid.z + 2); t.press(a, BTN.USE, t.obj()); t.tick(2);
    expect(a.carry).toBe(t.obj().id);
    t.room.remove(a.id);
    for (let i = 0; i < 600 && k.ai.state !== 'revive'; i++) t.tick();
    expect(k.ai.state).toBe('revive');
    t.place(b, t.obj().x + 1, t.obj().z); t.press(b, BTN.USE, t.obj()); t.tick(2);
    expect([b.carry, k.back]).toEqual([t.obj().id, K.turn.mul]);
  });
});

describe('Kẻ Dắt Hồn: công bằng', () => {
  const weakest = CLASSES.reduce((a, b) => (STATS[b].hp < STATS[a].hp ? b : a));
  it('một đòn không quá 70% máu class yếu nhất ở Vừa, 50% ở Dễ, ở mọi cỡ nhóm', () => {
    for (const [level, cap] of [[0, 0.5], [1, 0.7]] as const) for (const size of [1, 2, 3, 4]) {
      const t = shore([weakest, ...CLASSES.filter((c) => c !== weakest)].slice(0, size), { level }), p = t.players[0], k = t.king();
      for (const dmg of [K.ring.dmg, K.hand.dmg, K.burst.dmg, K.grab.dmg]) {
        p.hp = p.mhp; p.invulnUntil = 0; t.events.length = 0;
        t.g.hurtPlayer(p, dmg, { foe: k });
        t.tick(3);
        const got = evs(t.events, 'hurt')[0].dmg / p.mhp;
        expect(got, `${dmg} cỡ ${size} mức ${level}`).toBeLessThanOrEqual(cap);
      }
    }
  });
  it('không tick nào hắn hay bóng giả dời quá 1,5 m', () => {
    for (const classes of [['warrior'], CLASSES] as ClassId[][]) {
      const t = shore(classes), last = new Map<Foe, { x: number; z: number }>(), k = t.king();
      for (const p of t.players) p.invulnUntil = Infinity;
      let worst = 0;
      const watch = (sec: number) => { for (let i = 0; i < sec / DT; i++) { t.tick(); for (const f of t.of('keeper')) { const q = last.get(f); if (q) worst = Math.max(worst, Math.hypot(f.x - q.x, f.z - q.z)); last.set(f, { x: f.x, z: f.z }); } } };
      k.x = t.mid.x + 11; k.z = t.mid.z + 11; watch(0.1);
      k.hp = k.mhp * 0.64; watch(K.split.limit + 6);
      k.hp = k.mhp * 0.28; watch(8);
      t.lamp(-8, 8); k.ai.next = 0; watch(8);
      expect(worst, `${classes.length} người`).toBeLessThanOrEqual(1.5);
    }
  });
});
