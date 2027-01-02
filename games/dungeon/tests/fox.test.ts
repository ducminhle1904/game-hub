import { describe, expect, it } from 'vitest';
import { BALL, CLASSES, DT, ENEMIES, FOX, LEVEL, MOVE, SCALE } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { bridal, DEBT, hallOf, LITTER, spot } from '../shared/fox.ts';
import { inShape } from '../shared/shapes.ts';
import { isHen } from '../shared/smoke.ts';
import { EF } from '../shared/types.ts';
import type { ClassId, Fate, GameEvent, ServerMsg, V2 } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import type { Balls } from '../server/ball.ts';
import type { Fox } from '../server/fox.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe } from '../server/sim.ts';

type Ev = Extract<GameEvent, { k: 'fox' }>;
type Tele = Extract<GameEvent, { k: 'tele' }>;
const far = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

/** Vào thẳng Điện Chín Đuôi, trùm đã ra mắt. Mặc định nó không tự ra đòn, để test ra lệnh. */
function hall(classes: ClassId[] = ['warrior'], o: { fate?: Fate; level?: 0 | 1 | 2; seed?: number; wild?: boolean } = {}) {
  const clock = { now: 0 }, events: GameEvent[] = [], msgs: ServerMsg[][] = [];
  const room = new Room('CAO', buildFloor, clock, { level: o.level ?? 1, chapter: 4 }, { seed: () => o.seed ?? 17, force: `c4:3:${o.fate ?? 'none'}` });
  const players = classes.map((cls, i) => {
    const got: ServerMsg[] = [], p = new Player(i + 1, 'P', 0, false, (s) => { const m = JSON.parse(s) as ServerMsg; got.push(m); if (!i && m.t === 's') events.push(...(m.ev ?? [])); });
    msgs.push(got); room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  });
  room.handle(players[0], { t: 'start' });
  const g = room.game, h = hallOf(g.floor)!, fox = g.parts.list.find((x) => x.constructor.name === 'Fox') as unknown as Fox, balls = g.parts.list.find((x) => x.constructor.name === 'Balls') as unknown as Balls;
  const t = {
    room, g, h, fox, players, events, msgs, clock, calm: !o.wild, steer: null as ((p: Player) => V2 | null) | null,
    get king(): Foe { return fox.king!; },
    /** x tính từ giữa điện, z từ giữa về phía cửa */
    place(p: Player, x: number, z: number) { const a = spot(h, x, z); p.m = { ...newMove(a), hen: p.m.hen }; },
    tick() {
      if (t.calm && fox.king && !fox.debt.busy) fox.king.ai.next = Infinity;
      if (t.steer) for (const p of players) { const to = t.steer(p); if (to) { const l = far(to, p.m), v = MOVE.speed * (isHen(p.m) ? 1.25 : 1) * DT; if (l > 1e-3) { const k = Math.min(1, v / l), x = p.m.x + (to.x - p.m.x) * k, z = p.m.z + (to.z - p.m.z) * k; if (g.world.free(x, z, MOVE.radius)) { p.m.x = x; p.m.z = z; } } } }
      // test không gửi phím nên tự đếm giờ làm gà như `step` của world.ts
      for (const p of players) if (isHen(p.m)) p.m.hen = Math.max(0, p.m.hen! - DT);
      clock.now += DT; room.tick();
    },
    run(sec: number) { for (let i = 0; i < Math.round(sec / DT); i++) t.tick(); },
    acts: (what: Ev['what'], n?: number) => events.filter((e): e is Ev => e.k === 'fox' && e.what === what && (n === undefined || e.n === n)),
    until(ok: () => boolean, limit = 40) { for (let i = 0; i < limit / DT && !ok(); i++) t.tick(); return ok(); },
    hit(dmg = 100) { const was = t.king.hp; g.hurtFoe(t.king, { by: null, dmg, chained: true }); const d = was - t.king.hp; t.king.hp = was; return d; },
    /** tới đầu đoạn này */
    phase(n: number) { for (let q = fox.phase; q < n; q++) { t.king.hp = t.king.mhp * FOX.phases[q - 1] - 1; t.until(() => fox.phase > q); } },
    /** lăn quả tú cầu thẳng vào nó */
    roll(v = 12) { const b = balls.of(h.room.id)!; t.until(() => fox.inPlay); t.king.x = b.x + 4; t.king.z = b.z; t.king.leap = undefined; b.vx = v; b.vz = 0; },
    enter() { for (const r of g.floor.rooms) if (r !== h.room) g.done.add(r.id); for (const f of [...g.foes.values()]) g.foes.delete(f.id); players.forEach((p, i) => { p.invulnUntil = 0; t.place(p, i * 1.2 - 1, 10); }); t.run(2.4); },
  };
  t.enter();
  return t;
}

describe('ba việc của ba đoạn', () => {
  it('đoạn 1: ăn nửa sát thương; cầu lăn đủ nhanh trúng nó thì hở 6 giây, ăn gấp 1,6; khép 6 giây mới hở lại', () => {
    const t = hall();
    const shut = t.hit();
    t.roll(); expect(t.until(() => t.fox.open, 3)).toBe(true);
    t.run(0.1); expect(t.acts('open').at(-1)).toMatchObject({ n: 1, dur: FOX.heart.open });
    t.run(0.1); expect(t.hit() / shut).toBeCloseTo(FOX.heart.mul / FOX.fur);
    t.run(FOX.heart.open); expect(t.fox.open).toBe(false);
    expect(t.fox.ready).toBe(false); t.run(FOX.heart.rest - 0.5); expect(t.fox.ready).toBe(false); t.run(0.6); expect(t.fox.ready).toBe(true);
  });
  it('hở thì rơi tim ở mức Dễ, không rơi ở Vừa và Khó', () => {
    const hearts = ([0, 1, 2] as const).map((level) => { const t = hall(['warrior'], { level }); t.fox.bare(1); return [...t.g.objs.values()].filter((o) => o.kind === 'heart').length; });
    expect(hearts).toEqual([1, 0, 0]);
  });
  it('nhóm từ 3 người ở Vừa và Khó: mỗi đòn có thêm một đốm cho từng người còn lại, không quá một vùng cho mỗi người ở hai đoạn đầu', () => {
    for (const row of FOX.hop.wisp.more) row.forEach((n, i) => expect(n).toBeLessThanOrEqual(i));
  });
  it('cầu lăn quá chậm thì không hở', () => { const t = hall(); t.roll(BALL.hit.from - 1); t.run(3); expect(t.acts('open')).toHaveLength(0); });
  it('đoạn 2: có người cạnh thì kiệu đi, tới bệ thì nó nhảy xuống vén rèm và hở; xong kiệu về cửa', () => {
    const t = hall(); t.phase(2); t.fox.bride['next'] = Infinity; t.run(1);
    expect(t.fox.bride.dist).toBe(0);
    t.steer = () => t.g.kieu;
    expect(t.until(() => t.fox.open, 40)).toBe(true); t.run(0.1);
    expect(t.acts('open').at(-1)!.n).toBe(2); expect(far(t.king, spot(t.h, 0, FOX.debt.dais[1]))).toBeLessThan(4.5);
    t.steer = null; t.run(FOX.heart.open + 4.5); expect(t.fox.bride.dist).toBeLessThan(0.5);
  });
  it('bóng giả níu thì kiệu đứng; mỗi con hai đòn là tan, không để lại xác hay tính vào số quái hạ', () => {
    const t = hall(['warrior', 'mage', 'archer', 'healer']); t.phase(2); t.steer = (p) => (p === t.players[0] ? t.g.kieu : null);
    expect(t.until(() => t.fox.bride.mood === LITTER.stop, 12)).toBe(true);
    expect(t.fox.bride.list).toHaveLength(FOX.bride.ghosts[3]);
    const at = t.fox.bride.dist; t.run(1); expect(t.fox.bride.dist).toBeCloseTo(at);
    const kills = t.players.map((p) => p.stats.kills).join();
    for (const f of t.fox.bride.list) for (let i = 0; i < 2; i++) { t.g.hurtFoe(f, { by: t.players[1], dmg: 30, chained: true }); t.run(0.25); }
    expect(t.fox.bride.list).toHaveLength(0); expect([...t.g.foes.values()].filter((f) => f.kind === 'singer')).toHaveLength(0);
    expect(t.players.map((p) => p.stats.kills).join()).toBe(kills);
    t.run(0.5); expect(t.fox.bride.mood).toBe(LITTER.go);
  });
  it('đoạn 3: đứng trong khói thì co thành cáo nhỏ và hở', () => {
    const t = hall(); t.phase(3); t.until(() => !t.fox.debt.busy); t.until(() => t.fox.ready && !t.fox.open);
    const pot = t.g.obj(t.h.pots[0]); t.until(() => pot.st === 0); t.king.leap = undefined; t.king.x = pot.x + 1.9; t.king.z = pot.z;
    const smoke = t.g.parts.list.find((x) => x.constructor.name === 'Smoke') as unknown as { struck(o: typeof pot): void };
    smoke.struck(pot); expect(t.until(() => t.fox.open, 2)).toBe(true); t.run(0.1);
    expect(t.acts('open').at(-1)!.n).toBe(3); expect(t.king.ai.efx! & EF.HEN).toBeTruthy();
  });
  it('mỗi lần sang đoạn có 2 giây không đòn nào', () => {
    const t = hall(['warrior'], { wild: true }); t.run(4); t.phase(2); const now = t.clock.now, n = t.events.length; t.run(FOX.calm - 0.1);
    expect(t.events.slice(n).filter((e) => e.k === 'tele' && e.kind === 'danger' && e.t0 > now)).toHaveLength(0);
  });
});

describe('nới tay ở đoạn 1', () => {
  it('đánh hụt sáu quả liền thì nó mải nhìn cầu: không né, không vồ đi chỗ khác; trúng rồi thì lại như cũ', () => {
    const t = hall(['warrior'], { wild: true }), pounced = () => t.events.some((e) => e.k === 'leap' && e.id === t.king.id);
    t.until(() => t.fox.inPlay); t.fox.miss = FOX.ball.rapt; t.until(() => !t.fox.flying(t.king)); t.events.length = 0;
    t.players[0].hp = t.players[0].mhp = 1e6; t.run(15); expect(t.fox.phase).toBe(1); expect(pounced()).toBe(false);
    expect(t.fox.bare(1)).toBe(true); t.events.length = 0; t.until(pounced, 30); expect(pounced()).toBe(true);
  });
});

describe('món nợ với con cọp', () => {
  const steps = (t: ReturnType<typeof hall>) => t.events.filter((e): e is Ev => e.k === 'fox' && e.what === 'debt').map((e) => e.n);
  it.each([['saved', [1, 2, 3, 4, 5, 8]], ['slain', [1, 2, 6, 4, 4, 7, 8]], [undefined, [1, 2, 3, 4, 8]]] as const)('%s: đúng các bước, một lần, dưới 12 giây, hết cảnh thì mọi người trở lại', (fate, want) => {
    const t = hall(['warrior', 'mage'], { fate }); t.steer = (p) => spot(t.h, p.id * 3 - 4, 13);
    t.phase(3); const from = t.clock.now;
    expect(t.until(() => !t.fox.debt.busy, 14)).toBe(true); expect(t.clock.now - from).toBeLessThan(12);
    t.run(0.5); expect(steps(t)).toEqual(want); expect(t.players.some((p) => isHen(p.m))).toBe(false);
    t.run(20); expect(steps(t)).toEqual(want);
  });
  it('người đang gục đứng dậy thành gà với một ít máu', () => {
    const t = hall(['warrior', 'mage'], { fate: 'saved' }); t.place(t.players[1], 3, 12); t.g.hurtPlayer(t.players[1], 9999, { pure: true }); t.run(0.1); expect(t.players[1].life).toBe('down');
    t.phase(3); t.until(() => steps(t).includes(DEBT.hens)); t.run(0.2);
    expect(t.players[1].life).toBe('up'); expect(isHen(t.players[1].m)).toBe(true); expect(t.players[1].hp).toBeGreaterThan(0);
  });
  /** chạy ra khỏi vùng báo gần nhất đang nhắm mình, chỉ bắt đầu sau `react` giây kể từ lúc nó hiện */
  const dodge = (t: ReturnType<typeof hall>, react: number) => (p: Player): V2 | null => {
    const hot = t.events.filter((e): e is Tele => e.k === 'tele' && e.kind === 'danger' && t.clock.now < e.t1 && t.clock.now >= e.t0 + react).find((e) => inShape(e.shape, e.x, e.z, e.yaw, p.m.x, p.m.z, MOVE.radius + 0.1));
    if (!hot) return null;
    let best: V2 | null = null, d0 = Infinity;
    for (let i = 0; i < 24; i++) for (const r of [1.5, 3, 4.5, 6]) { const a = (i / 24) * Math.PI * 2, q = { x: p.m.x + Math.sin(a) * r, z: p.m.z + Math.cos(a) * r }; if (r < d0 && t.g.world.free(q.x, q.z, MOVE.radius) && !inShape(hot.shape, hot.x, hot.z, hot.yaw, q.x, q.z, MOVE.radius + 0.2)) { best = q; d0 = r; } }
    return best;
  };
  it.each(['slain', undefined] as const)('%s, mức Khó: đứng yên thì trúng, thấy vùng báo 0,35 giây rồi mới chạy vẫn né được hết', (fate) => {
    for (const still of [true, false]) {
      const t = hall(['mage'], { fate, level: 2 }), p = t.players[0]; t.phase(3); t.until(() => steps(t).includes(DEBT.hens)); p.hp = p.mhp = 1e4; if (!still) t.steer = dodge(t, 0.35);
      const from = p.hp; t.until(() => !t.fox.debt.busy, 14);
      if (still) expect(p.hp).toBeLessThan(from); else expect(p.hp).toBe(from);
    }
  });
  it('đã cứu: cọp chặn trước khi nó đáp nên không ai mất máu, kể cả đứng yên', () => {
    const t = hall(['mage'], { fate: 'saved', level: 2 }), p = t.players[0]; t.phase(3); t.until(() => steps(t).includes(DEBT.hens)); const hp = p.hp; t.until(() => !t.fox.debt.busy, 14); t.run(0.1);
    expect(p.hp).toBe(hp); expect(t.fox.open).toBe(true); expect(t.acts('open').at(-1)!.n).toBe(4); expect(t.fox.debt.cat).toBeTruthy();
  });
  it('cọp đồng minh không ăn đòn, không giữ phòng, không chắn ai; cáo co nhỏ thì nó ghì thêm 2 giây', () => {
    const t = hall(['warrior'], { fate: 'saved' }); t.phase(3); t.until(() => !t.fox.debt.busy); t.until(() => t.fox.ready && !t.fox.open);
    const c = t.fox.debt.cat!, hp = c.hp; expect(t.g.hurtFoe(c, { by: null, dmg: 500, chained: true })).toBe(0); expect(c.hp).toBe(hp); expect(c.immune).toBe(true);
    t.fox.bare(3); expect(t.acts('open').length).toBeGreaterThan(0); t.run(0.1); expect(t.acts('open').at(-1)!.dur).toBeCloseTo(FOX.heart.open + FOX.debt.hold);
    t.run(1); expect(far(c, t.king)).toBeLessThan(3.2);
  });
  it('đã giết: còn khoác da tới lần khói đầu tiên thì da rụng, từ đó hết gầm vành khăn', () => {
    const t = hall(['warrior'], { fate: 'slain' }); t.steer = () => spot(t.h, 2, 13); t.phase(3); t.until(() => !t.fox.debt.busy); expect(t.fox.debt.cloaked).toBe(true);
    t.until(() => t.fox.ready && !t.fox.open); t.fox['smoked'](t.king, t.g.obj(t.h.pots[0])); t.run(0.1);
    expect(t.fox.debt.cloaked).toBe(false); expect(t.acts('hide')).toHaveLength(1);
  });
  it('cả nhóm gục giữa cảnh rồi đánh lại: mọi thứ như lúc đầu, cảnh diễn lại đúng một lần', () => {
    const t = hall(['warrior'], { fate: 'saved' }); t.phase(3); t.until(() => !!t.fox.debt.cat); t.until(() => !t.fox.debt.busy);
    t.g.hurtPlayer(t.players[0], 9999, { pure: true }); expect(t.until(() => !t.fox.king, 12)).toBe(true);
    expect([...t.g.foes.values()].filter((f) => f.room === t.h.room.id).map((f) => f.kind)).toEqual([]); expect(t.fox.debt.cat).toBeNull(); expect(t.fox.phase).toBe(1); expect(t.g.kieu).toBeNull();
    t.until(() => t.players[0].life === 'up'); t.enter(); expect(t.king.hp).toBe(t.king.mhp);
    const n = steps(t).length; t.phase(3); t.until(() => !t.fox.debt.busy); t.run(0.1); expect(steps(t).slice(n)).toEqual([1, 2, 3, 4, 5, 8]);
  });
  it('gục trong cảnh thì được dựng dậy một lần; gục hẳn rồi đánh lại thì lần sau vẫn được một lần', () => {
    const t = hall(['warrior'], { fate: 'slain' }), p = t.players[0], drop = () => { p.invulnUntil = 0; t.g.hurtPlayer(p, 9999, { pure: true }); t.run(0.2); return p.life === 'up'; };
    const hens = () => { const n = steps(t).length; t.phase(3); t.until(() => steps(t).slice(n).includes(DEBT.hens)); t.run(0.2); };
    hens(); expect([drop(), drop()]).toEqual([true, false]);
    expect(t.until(() => !t.fox.king, 12)).toBe(true); t.until(() => p.life === 'up'); t.enter();
    hens(); expect(drop()).toBe(true);
  });
  it('vào lại giữa cảnh: nhận đúng đoạn, đúng bước, đúng chỗ kiệu, với giờ gốc; không làm cảnh diễn lại', () => {
    const t = hall(['warrior', 'mage'], { fate: 'slain' }); t.phase(3); t.until(() => steps(t).includes(DEBT.cloak)); t.run(0.3);
    const got: Ev[] = []; const send = t.g.evTo.bind(t.g); t.g.evTo = (p, e) => { if (e.k === 'fox') got.push(e); send(p, e); }; t.fox.resync(t.players[1]);
    expect(got.find((e) => e.what === 'phase')?.n).toBe(3); expect(got.find((e) => e.what === 'debt')?.n).toBe(DEBT.cloak);
    expect(t.until(() => !t.fox.debt.busy, 12)).toBe(true); expect(steps(t).filter((q) => q === DEBT.cloak)).toHaveLength(1);
  });
  it('vào lại sau khi cọp đã ra khỏi kiệu: biết rèm đã rách từ lâu, không diễn lại cú bung', () => {
    const t = hall(['warrior', 'mage'], { fate: 'saved' }); t.phase(3); t.until(() => steps(t).includes(DEBT.done)); t.run(1);
    const got: Ev[] = []; t.g.evTo = (_, e) => { if (e.k === 'fox') got.push(e); }; t.fox.resync(t.players[1]);
    const late = got.filter((e) => e.what === 'debt'); expect(late.map((e) => e.n)).toEqual([DEBT.burst]); expect(t.clock.now - late[0].t).toBeGreaterThan(5);
  });
});

describe('đổi chỗ và kết trận', () => {
  it.each(['saved', 'slain', undefined] as const)('%s: trùm, bóng giả và cọp luôn đi có đường, không dịch chỗ tức thời', (fate) => {
    const t = hall(['warrior', 'archer'], { fate, wild: true, seed: 23 }); for (const p of t.players) p.hp = p.mhp = 1e6;
    t.steer = (p) => spot(t.h, Math.sin(t.clock.now * 0.7 + p.id * 2) * 8, 3 + Math.cos(t.clock.now * 0.5 + p.id) * 8);
    const was = new Map<number, V2>(); let top = 0;
    const look = (sec: number) => { for (let i = 0; i < sec / DT; i++) { t.tick(); for (const f of t.g.foes.values()) { const a = was.get(f.id); if (a && f.spawn <= t.clock.now) top = Math.max(top, far(a, f)); was.set(f.id, { x: f.x, z: f.z }); } } };
    look(10); t.phase(2); was.clear(); look(14); t.phase(3); was.clear(); look(30);
    // nhanh nhất là cọp lao từ kiệu ra: chừng 12 m trong 0,68 giây
    expect(top).toBeLessThan(0.9);
  });
  it('hết máu lúc đang bay ngang trên lư hương: bay qua đã rồi mới co nhỏ, không bị dịch chỗ', () => {
    const t = hall(), o = t.g.floor.objs[t.h.pots[0]], k = t.king; k.x = o.x; k.z = o.z + t.h.f * 4; t.fox.hop(k, { x: o.x, z: o.z - t.h.f * 4 }, 0.8);
    expect(t.until(() => far(k, o) < 0.5, 3)).toBe(true); k.hp = 0.5;
    let top = 0; for (let i = 0; i < 1 / DT && !t.acts('flee').length; i++) { const a = { x: k.x, z: k.z }; t.tick(); top = Math.max(top, far(a, k)); }
    expect(t.acts('flee')).toHaveLength(1); expect(top).toBeLessThan(1);
  });
  it('hết máu thì co nhỏ chạy ra cửa sau, không chết; cửa mở, không ai mất máu, cọp quay lại cúi đầu', () => {
    const t = hall(['warrior'], { fate: 'saved' }); t.phase(3); t.until(() => !t.fox.debt.busy); t.until(() => t.fox.ready); const p = t.players[0], hp = p.hp;
    t.king.hp = 0.5; t.run(0.1); expect(t.acts('flee')).toHaveLength(1);
    t.run(FOX.flee.open + 0.2); expect(t.g.done.has(t.h.room.id)).toBe(true);
    expect(t.until(() => !t.fox.king, 8)).toBe(true); expect(t.events.some((e) => e.k === 'hit' && e.kill)).toBe(false);
    expect(t.until(() => t.acts('debt', DEBT.bow).length === 1, 12)).toBe(true); t.run(5); expect(p.hp).toBeGreaterThanOrEqual(hp); expect(t.acts('debt', DEBT.bow)).toHaveLength(1);
  });
  it('không đòn nào quá trần sát thương với tướng yếu máu nhất, kể cả nhóm 4', () => {
    const weakest = Math.min(...Object.values(CLASSES).map((c) => c.hp)), top = Math.max(ENEMIES.fox.dmg, FOX.pounce.dmg, FOX.fire.dmg, FOX.sweep.dmg, FOX.hop.wisp.dmg, FOX.debt.ring.dmg);
    for (const level of [0, 1, 2] as const) expect((top * LEVEL.dmg[level] * Math.max(...SCALE.dmg)) / weakest, `mức ${level}`).toBeLessThanOrEqual([0.5, 0.7, 0.75][level]);
  });
  it('tuyến kiệu không đâm vào lư hương, mọi kiểu lật', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const f = buildFloor(3, seed, 2, 4), h = hallOf(f)!; for (const p of bridal(h).points) for (const id of h.pots) expect(far(p, f.objs[id])).toBeGreaterThan(2.6); }
  });
});
