// Hang Cọp: nhịp trận, Ma Trành, cuộc chọn cứu hay giết, số phận và phần thưởng theo cả lượt.
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS, DT, LEVEL, SCALE, TIGER } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { BTN, EF } from '../shared/types.ts';
import type { ClassId, Fate, GameEvent, ServerMsg } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { trunkBox, turnOf } from '../shared/fell.ts';
import { yawTo } from '../shared/shapes.ts';
import { hurtFoe } from '../server/combat.ts';
import { makeDungeon } from '../server/def.ts';
import { heartOf } from '../server/fate.ts';
import { Player } from '../server/player.ts';
import { Tiger } from '../server/tiger.ts';
import { Room } from '../server/room.ts';
import type { Game } from '../server/game.ts';
import type { Foe } from '../server/sim.ts';
import { Tranh } from '../server/tranh.ts';
import { Drive, PAD } from '../client/src/couch/drive.ts';
import { padUi } from '../client/src/couch/pads.ts';
import { setupRun } from '../tools/run.ts';

const V = TIGER.vote, ALL: ClassId[] = ['warrior', 'mage', 'healer', 'archer'];
type Ev<K extends GameEvent['k']> = Extract<GameEvent, { k: K }>;

/** người chơi `by` đánh một đòn thường; trả lượng máu đã mất */
const strike = (g: Game, f: Foe, dmg: number, by: number) => hurtFoe(g, f, { dmg, by: g.players().find((p) => p.id === by)! });
/** cả nhóm đứng trong Hang Cọp, cọp vừa hiện. Không ai bấm gì thì đứng yên, bất tử trừ khi `mortal`. */
function den(n = 1, o: { mortal?: boolean; seed?: number } = {}) {
  const clock = { now: 0 }, room = new Room('TEST', buildFloor, clock, { level: 1, chapter: 3 }, { seed: () => o.seed ?? 3, force: 'c3:1' }), g = room.game;
  const events: GameEvent[] = [], inbox = new Map<number, ServerMsg[]>();
  const join = (cls: ClassId) => {
    const id = room.players.size + 1, got: ServerMsg[] = [];
    inbox.set(id, got);
    const p = new Player(id, `P${id}`, 0, false, (s) => { const m = JSON.parse(s) as ServerMsg; got.push(m); if (id === 1 && m.t === 's') events.push(...(m.ev ?? [])); });
    room.join(p); room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = ALL.slice(0, n).map(join);
  room.handle(players[0], { t: 'start' });
  const held = new Map<number, number>();
  let q = 0;
  const run = (sec: number) => {
    for (let i = 0; i < Math.ceil(sec / DT - 1e-6); i++) {
      for (const p of players) { if (!o.mortal) p.invulnUntil = Infinity; if (!p.awaySince) room.handle(p, { t: 'in', i: [{ q: ++q, mx: 0, mz: 0, yaw: 0, b: held.get(p.id) ?? 0, ax: p.m.x, az: p.m.z }] }); }
      clock.now += DT; room.tick();
    }
  };
  const until = (ok: () => boolean, max = 40) => { const t = clock.now; while (!ok() && clock.now - t < max) run(DT); expect(ok()).toBe(true); };
  const hall = g.floor.rooms.find((r) => r.boss === 'tiger')!, mid = { x: (hall.x0 + hall.x1) / 2, z: (hall.z0 + hall.z1) / 2 };
  for (const r of g.floor.rooms) if (r !== hall) g.done.add(r.id);
  players.forEach((p, i) => { p.m = newMove({ x: mid.x - 2 + i * 1.4, z: mid.z + 4 }); });
  run(0.2);
  const king = () => [...g.foes.values()].find((f) => f.kind === 'tiger')!;
  const item = (kind: 'bone' | 'blade' | 'chest') => [...g.objs.values()].find((x) => x.kind === kind && x.room === hall.id)!;
  const fell = () => { run(2.2); strike(g, king(), 1e9, players[0].id); until(() => item('bone').st === 0); };
  const press = (p: Player, fate: Fate | null) => held.set(p.id, fate === null ? 0 : fate === 'saved' ? BTN.SAVE : BTN.SLAY);
  /** giữ nút đủ lâu rồi thả */
  const cast = (p: Player, fate: Fate) => { press(p, fate); run(V.hold + 0.1); press(p, null); };
  const of = <K extends GameEvent['k']>(k: K) => events.filter((e): e is Ev<K> => e.k === k);
  return { clock, room, g, players, events, inbox, run, until, hall, mid, king, item, fell, press, cast, held, of, last: () => of('fate').at(-1)! };
}

describe('cọp quỵ', () => {
  it('hết máu thì quỵ chứ không chết: còn nguyên đó, không đánh được nữa, cửa vẫn khoá, hai món hiện hai bên', () => {
    const t = den(2);
    t.fell();
    const k = t.king(), hp = k.hp;
    expect([k.dead, (k.ai.efx ?? 0) & EF.FELLED, strike(t.g, k, 500, 1), k.hp]).toEqual([false, EF.FELLED, 0, hp]);
    expect(t.hall.doors.every((d) => t.g.objs.get(d)!.st === 1)).toBe(true);
    const [a, b] = [t.item('bone'), t.item('blade')];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(V.reach);
    for (const o of [a, b]) expect(t.g.world.free(o.x, o.z, 0.4)).toBe(true);
    // lính và Ma Trành đi theo, không ai bị đánh lúc đang chọn
    expect([...t.g.foes.values()].filter((f) => f.room === t.hall.id).map((f) => f.kind)).toEqual(['tiger']);
  });
});

describe('bỏ phiếu', () => {
  it('một người: giữ chưa đủ thì chưa tính, đủ là chốt ngay', () => {
    const t = den();
    t.fell(); t.press(t.players[0], 'slain'); t.run(V.hold * 0.8);
    expect(t.g.fate).toBeUndefined();
    t.press(t.players[0], null); t.run(1);
    expect(t.g.fate).toBeUndefined();
    t.cast(t.players[0], 'slain');
    expect(t.g.fate).toBe('slain');
  });
  it('giữ E phải đứng cạnh món; đứng xa thì không có gì xảy ra', () => {
    const t = den(), p = t.players[0];
    t.fell();
    t.held.set(p.id, BTN.USE);
    p.m = newMove({ x: t.item('bone').x, z: t.item('bone').z + V.reach + 3 }); t.run(V.hold * 1.5);
    expect(t.g.fate).toBeUndefined();
    p.m = newMove(t.item('bone')); t.run(V.hold + 0.2);
    expect(t.g.fate).toBe('saved');
  });
  const tally: [string, (Fate | null)[], Fate][] = [
    ['2 người cùng giết', ['slain', 'slain'], 'slain'], ['2 người hoà', ['slain', 'saved'], 'saved'],
    ['3 người, đa số giết', ['slain', 'saved', 'slain'], 'slain'], ['3 người, đa số cứu', ['saved', 'slain', 'saved'], 'saved'],
    ['4 người hoà', ['slain', 'slain', 'saved', 'saved'], 'saved'], ['4 người, 3 giết', ['slain', 'slain', 'saved', 'slain'], 'slain'],
  ];
  for (const [name, votes, want] of tally) it(`${name}: ${want === 'saved' ? 'cứu' : 'giết'}, chốt ngay khi ai cũng chọn`, () => {
    const t = den(votes.length);
    t.fell();
    votes.forEach((v, i) => { expect(t.g.fate).toBeUndefined(); t.cast(t.players[i], v!); });
    expect(t.g.fate).toBe(want);
    expect(t.last().votes).toHaveLength(votes.length);
  });
  it('đổi phiếu được trước khi chốt, ai cũng thấy phiếu mới', () => {
    const t = den(3);
    t.fell(); t.cast(t.players[0], 'slain'); t.cast(t.players[1], 'slain'); t.cast(t.players[0], 'saved');
    expect(new Map(t.last().votes)).toEqual(new Map([[1, 'saved'], [2, 'slain']]));
    t.cast(t.players[2], 'saved');
    expect(t.g.fate).toBe('saved');
  });
  it('20 giây sau phiếu đầu thì chốt với những phiếu đang có', () => {
    const t = den(3);
    t.fell(); t.run(5); t.cast(t.players[0], 'slain');
    t.run(V.first - 1); expect(t.g.fate).toBeUndefined();
    t.run(1.2); expect(t.g.fate).toBe('slain');
  });
  it('không ai chọn trong 60 giây thì cứu', () => {
    const t = den(2);
    t.fell(); t.run(V.idle - 1.5); expect(t.g.fate).toBeUndefined();
    t.run(2); expect(t.g.fate).toBe('saved');
  });
  it('người vừa rớt mạng được giữ chỗ 10 giây như chưa bỏ phiếu; quá thì bỏ qua, phiếu cũ của họ không tính', () => {
    const t = den(3);
    t.fell(); t.cast(t.players[2], 'slain'); t.cast(t.players[0], 'saved');
    const at = t.clock.now; t.players[2].awaySince = at; t.cast(t.players[1], 'slain');
    t.run(at + V.seat - 0.1 - t.clock.now); expect(t.g.fate).toBeUndefined();
    t.run(0.3);
    // còn 1 cứu, 1 giết: hoà thành cứu, chứ không phải 2 giết
    expect(t.g.fate).toBe('saved');
  });
  it('rớt chưa tới một giây rồi vào lại thì vẫn được chọn, và phiếu đã bỏ trước đó còn nguyên', () => {
    const t = den(2);
    t.fell(); t.players[1].awaySince = t.clock.now; t.cast(t.players[0], 'saved'); t.run(0.5);
    expect(t.g.fate).toBeUndefined();
    t.players[1].awaySince = 0; t.cast(t.players[1], 'slain'); expect(t.g.fate).toBe('saved');
    const u = den(3);
    u.fell(); u.cast(u.players[2], 'slain'); u.players[2].awaySince = u.clock.now; u.cast(u.players[1], 'slain'); u.run(1);
    u.players[2].awaySince = 0; u.cast(u.players[0], 'saved'); expect(u.g.fate).toBe('slain');
  });
  it('giữ chỗ không làm đồng hồ đứng lại: hết giờ thì chốt dù có người vừa rớt', () => {
    const t = den(2);
    t.fell(); t.run(V.idle - 3); expect(t.g.fate).toBeUndefined();
    t.players[1].awaySince = t.clock.now; t.run(3.2); expect(t.g.fate).toBe('saved');
  });
  it('người rời hẳn phòng thì phiếu đi theo', () => {
    const t = den(2);
    t.fell(); t.cast(t.players[1], 'slain'); t.room.remove(2); t.players.pop(); t.run(0.2);
    expect([t.g.fate, t.last().votes]).toEqual([undefined, []]);
    t.cast(t.players[0], 'saved'); expect(t.g.fate).toBe('saved');
  });
  it('người gục không có phiếu và không giữ chân ai', () => {
    const t = den(2);
    t.fell(); t.players[1].life = 'down'; t.players[1].downUntil = t.g.now + 30; t.press(t.players[1], 'saved'); t.cast(t.players[0], 'slain');
    expect(t.g.fate).toBe('slain');
  });
  it('cả nhóm gục cùng lúc với cọp: được đỡ dậy để chọn, không mất lửa hồn', () => {
    const t = den(2), souls = t.g.souls;
    t.run(2.2);
    for (const p of t.players) { p.life = 'down'; p.downUntil = t.g.now + 30; }
    strike(t.g, t.king(), 1e9, 1); t.run(3);
    expect([t.players.map((p) => p.life), t.g.souls]).toEqual([['up', 'up'], souls]);
    t.cast(t.players[0], 'slain'); t.cast(t.players[1], 'slain');
    expect(t.g.fate).toBe('slain');
  });
  it('cả nhóm rớt mạng thì đồng hồ đứng chờ; vào lại thấy đủ phiếu và giờ còn lại', () => {
    const t = den(2);
    t.fell(); t.cast(t.players[0], 'slain');
    const left = t.last().ends - t.g.now;
    for (const p of t.players) p.awaySince = t.clock.now;
    t.run(V.first * 2);
    expect(t.g.fate).toBeUndefined();
    for (const p of t.players) { p.awaySince = 0; p.resumed(); t.room.resume(p); }
    t.inbox.get(2)!.length = 0; t.room.resume(t.players[1]); t.run(0.2);
    const seen = t.inbox.get(2)!.flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e): e is Ev<'fate'> => e.k === 'fate');
    expect(seen.at(-1)!.votes).toEqual([[1, 'slain']]);
    expect(seen.at(-1)!.ends - t.g.now).toBeCloseTo(left, 0);
    t.cast(t.players[1], 'slain'); expect(t.g.fate).toBe('slain');
  });
});

describe('cảnh kết và phần thưởng', () => {
  it('vào lại giữa cảnh kết: nhận đúng việc cọp đang làm kèm giờ bắt đầu', () => {
    for (const [fate, what, wait] of [['saved', 'bow', 1.3], ['slain', 'die', 1]] as const) {
      const t = den(2);
      t.fell(); t.cast(t.players[0], fate); t.cast(t.players[1], fate);
      const t0 = t.g.now; t.run(wait + 1);
      t.inbox.get(2)!.length = 0; t.room.resume(t.players[1]); t.run(0.2);
      const seen = t.inbox.get(2)!.flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e): e is Ev<'tiger'> => e.k === 'tiger');
      expect(seen.map((e) => e.what)).toEqual([what]);
      expect(seen[0].t! - t0).toBeCloseTo(wait, 0);
    }
  });
  it('cứu: cọp đi tới hang, mở rương tim rồi đi mất; rương hồi đầy và thêm máu tối đa cho cả nhóm, một lần', () => {
    const t = den(2);
    t.fell(); t.cast(t.players[0], 'saved'); t.cast(t.players[1], 'saved');
    expect(t.item('chest').st).toBe(2);
    t.until(() => t.item('chest').st === 0); t.until(() => !t.king());
    expect(t.g.done.has(t.hall.id)).toBe(true);
    const base = t.players.map((p) => p.mhp);
    t.players[1].hp = 5;
    t.g.giveHeart(t.players[0]); t.g.setObj(t.item('chest'), 1); t.g.giveHeart(t.players[0]); t.g.giveHeart(t.players[0]);
    expect(t.players.map((p) => [p.hp, p.mhp])).toEqual(base.map((m) => [m + TIGER.heart, m + TIGER.heart]));
  });
  it('bấm E ở rương tim chạy đúng phần thưởng đó', () => {
    const t = den(1), p = t.players[0];
    t.fell(); t.cast(p, 'saved'); t.until(() => !t.king());
    const o = t.item('chest'), a = (o.r * Math.PI) / 180, m = p.mhp;
    p.m = newMove({ x: o.x + Math.sin(a) * 1.7, z: o.z + Math.cos(a) * 1.7 }); t.held.set(p.id, BTN.USE); t.run(0.1);
    expect([o.st, p.mhp, p.hp]).toEqual([1, m + TIGER.heart, m + TIGER.heart]);
  });
  it('giết: cọp nằm lại, hang vẫn bịt, cả nhóm đánh đau hơn đúng hệ số', () => {
    const t = den(1), before = (() => { const f = t.king(); f.spawn = 0; return strike(t.g, f, 100, 1); })();
    t.fell(); t.cast(t.players[0], 'slain');
    t.until(() => !t.king());
    expect([t.item('chest').st, t.players[0].mhp]).toEqual([2, CLASSES.warrior.hp]);
    const f = t.g.spawn('guard', t.mid.x, t.mid.z, t.hall.id); f.spawn = 0;
    const free = t.g.spawn('tiger', t.mid.x, t.mid.z, t.hall.id);
    expect(strike(t.g, free, 100, 1) / before).toBeCloseTo(TIGER.fang, 5);
  });
  it('số phận và phần thưởng còn nguyên khi sang tầng, khi người mới vào, và khi cả nhóm gục ở tầng sau', () => {
    for (const fate of ['saved', 'slain'] as const) {
      const t = den(2), want = (p: Player) => CLASSES[p.cls].hp + (fate === 'saved' ? TIGER.heart : 0);
      t.fell(); for (const p of t.players) t.cast(p, fate);
      t.g.enterFloor(2); t.run(0.2);
      const late = new Player(9, 'Muộn', 0, false); t.room.join(late);
      for (const p of [...t.players, late]) expect([fate, p.mhp]).toEqual([fate, want(p)]);
      for (const p of t.g.players()) { p.life = 'down'; p.downUntil = t.g.now + 30; }
      const souls = t.g.souls; t.run(2);
      expect([t.g.souls, t.g.fate]).toEqual([souls - 1, fate]);
      for (const p of t.g.players()) expect(p.mhp).toBe(want(p));
    }
  });
  it('lưu rồi dựng lại phòng giữa tầng 1: không phải đánh cọp lại, hang mở sẵn nếu đã cứu, rương đã mở thì không mở lần nữa', () => {
    const back = (t: ReturnType<typeof den>) => {
      const saved = JSON.parse(JSON.stringify(t.room.save())), r = makeDungeon({ force: 'c3:1' }).room('TEST', { now: 0 }, {});
      r.players.set(1, new Player(1, 'P1', 0, false)); r.restore(saved); r.game.players()[0].invulnUntil = Infinity; for (let i = 0; i < 5; i++) r.tick();
      const g = r.game, hall = g.floor.rooms.find((q) => q.boss === 'tiger')!, chest = [...g.objs.values()].find((o) => o.kind === 'chest' && o.room === hall.id)!;
      return [g.fate, g.done.has(hall.id), chest.st, g.players()[0].mhp - CLASSES.warrior.hp];
    };
    const a = den(); a.fell(); a.cast(a.players[0], 'saved');
    expect(back(a)).toEqual(['saved', true, 0, 0]);
    a.until(() => a.item('chest').st === 0); a.g.setObj(a.item('chest'), 1); a.g.giveHeart(a.players[0]);
    expect(back(a)).toEqual(['saved', true, 1, TIGER.heart]);
    const b = den(); b.fell(); b.cast(b.players[0], 'slain');
    expect(back(b)).toEqual(['slain', true, 2, 0]);
    // mới quỵ, chưa chọn: dựng lại từ đầu tầng thì đánh lại
    const c = den(); c.fell();
    expect(back(c)).toEqual([undefined, false, 2, 0]);
  });
  it('vào thẳng tầng 3 bằng phòng thử thì có đúng phần thưởng của đường đó', () => {
    for (const [force, heart, fate] of [['c3:3', TIGER.heart, 'saved'], ['c3:3:slain', 0, 'slain']] as const) {
      const t = setupRun(['mage'], 5, 1, force, false, 3);
      expect([t.g.n, t.g.fate, t.bots[0].p.mhp - CLASSES.mage.hp]).toEqual([3, fate, heart]);
    }
    expect(heartOf(undefined, 3, 3, [])).toBe(0);
  });
});

describe('trận đánh', () => {
  it('mọi lần đổi chỗ đều có đường đi: không bước nào xa hơn cú vồ, bước xa chỉ có trong cú vồ đã báo', () => {
    for (const size of [1, 4]) {
      const t = den(size, { seed: 11 }), k = t.king();
      let x = k.x, z = k.z, far = 0;
      // cả bốn góc và ba đoạn máu
      for (let i = 0; i < 90 / DT; i++) {
        if (i % 300 === 0) t.players.forEach((p, n) => { const a = i / 300 + n * 1.7; p.m = newMove({ x: t.mid.x + Math.sin(a) * 8, z: t.mid.z + Math.cos(a) * 8 }); });
        if (i === Math.round(25 / DT)) k.hp = k.mhp * 0.59;
        if (i === Math.round(48 / DT)) k.hp = k.mhp * 0.24;
        t.run(DT);
        const d = Math.hypot(k.x - x, k.z - z), flying = !!k.leap && t.g.now >= k.leap.t0 - 1e-6 && t.g.now <= k.leap.t1 + DT + 1e-6;
        // sân dài 28 m, bay ít nhất 0,4 giây
        expect(d, `giây ${(i * DT).toFixed(2)}`).toBeLessThan(flying ? 1.6 : 0.3);
        if (flying) far = Math.max(far, d);
        x = k.x; z = k.z;
      }
      expect(far).toBeGreaterThan(0.2);
      const leaps = t.of('leap'), teles = new Map(t.of('tele').map((e) => [e.tid, e]));
      expect(leaps.length).toBeGreaterThan(6);
      // đáp đúng tâm vòng báo; vướng cây thì dừng sớm hơn trên đúng đường đó
      for (const l of leaps) { const m = teles.get(l.tid)!, gap = Math.hypot(m.x - l.x, m.z - l.z); expect(Math.hypot(l.x - l.fx, l.z - l.fz) + gap).toBeCloseTo(Math.hypot(m.x - l.fx, m.z - l.fz), 1); if (gap > 0.01) expect(t.of('teleEnd').find((e) => e.tid === l.tid)?.hit ?? false).toBe(false); expect(m.t1 - m.t0).toBeGreaterThanOrEqual(TIGER.last.windup - 1e-6); }
      const acts = new Set(t.of('tiger').map((e) => e.what));
      for (const w of ['stalk', 'growl', 'call', 'point', 'pant'] as const) expect(acts, w).toContain(w);
    }
  });
  it('đoạn cuối luôn có lượt thở dốc, kể cả khi Ma Trành còn sống và chỉ tay liên tục', () => {
    const t = den(1), k = t.king();
    t.run(2.2); k.hp = k.mhp * 0.5; t.run(1); k.hp = k.mhp * 0.2; t.events.length = 0; t.run(30);
    const pants = t.of('tiger').filter((e) => e.what === 'pant');
    expect(pants.length).toBeGreaterThanOrEqual(3);
    expect(t.of('tiger').some((e) => e.what === 'lure')).toBe(true);
  });
  describe('đâm vào cây', () => {
    /** cọp, cây, người đứng thẳng hàng từ giữa phòng ra; cây khác đã mất. st 3: thân nằm ngang đường vồ */
    const lane = (st: number) => {
      const t = den(1, { mortal: true }), p = t.players[0], k = t.king();
      t.run(2.1);
      const trees = t.g.floor.objs.filter((o) => o.kind === 'tree' && o.room === t.hall.id).map((o) => t.g.obj(o.id));
      for (const q of trees) t.g.setObj(q, 2);
      for (const o of trees) for (const side of [6, -6]) {
        const a = yawTo(t.mid.x, t.mid.z, o.x, o.z), v = turnOf((a / (Math.PI * 2)) * 24 + side), c = trunkBox(t.g.floor, o, v), at = st === 3 ? c : o;
        const from = { x: at.x - Math.sin(a) * 5, z: at.z - Math.cos(a) * 5 }, to = { x: at.x + Math.sin(a) * 1.7, z: at.z + Math.cos(a) * 1.7 };
        if (c.hz < 3.5 || !t.g.world.free(from.x, from.z, 1.3) || !t.g.world.free(to.x, to.z, 1)) continue;
        t.g.setObj(o, st, st === 3 ? v : 0);
        k.x = from.x; k.z = from.z; p.m = newMove(to); k.ai.state = 'idle'; t.events.length = 0;
        const boss = () => (t.g as unknown as { parts: { list: object[] } }).parts.list.find((q) => q instanceof Tiger)!;
        Object.assign(boss(), { todo: ['pounce', 'claw'], fresh: true, was: null });
        return { ...t, p, k, o, at, boss };
      }
      throw new Error('không có cây nào đủ chỗ');
    };
    const stand = (t: ReturnType<typeof lane>) => { t.until(() => t.of('tele').length > 0, 1); return t.of('tele').at(-1)!; };
    it('nấp sau cây đứng: cọp dừng ở gốc cây và choáng 2,5 giây, vòng báo tắt, người không mất máu, cây còn nguyên', () => {
      const t = lane(0), hp = t.p.hp, w = stand(t);
      t.until(() => t.k.stun > t.g.now, 2);
      expect(t.k.stun - t.g.now).toBeCloseTo(TIGER.wood.stun, 1);
      expect(Math.hypot(t.k.x - t.o.x, t.k.z - t.o.z)).toBeGreaterThan(1);
      t.run(1);
      expect([t.p.hp, t.o.st, t.of('teleEnd').find((e) => e.tid === w.tid)!.hit, t.of('tiger').filter((e) => e.what === 'crash').length]).toEqual([hp, 0, false, 1]);
      t.run(1); expect(t.k.stun).toBeGreaterThan(t.g.now);
      t.until(() => t.of('tele').length > 1, 12);
    });
    it('vồ qua thân đang nằm: cọp choáng, thân vỡ, lối mở lại', () => {
      const t = lane(3), hp = t.p.hp;
      expect(t.g.world.free(t.at.x, t.at.z, 0.3)).toBe(false);
      t.until(() => t.k.stun > t.g.now, 3); t.run(0.1);
      expect([t.o.st, t.p.hp, t.g.world.free(t.at.x, t.at.z, 0.3)]).toEqual([2, hp, true]);
    });
    it('cây đổ trúng cọp hay mọc lên đúng chỗ nó đứng: nó lách ra từ từ, không bị dời phắt đi, thân vẫn còn để nấp', () => {
      for (const st of [3, 0]) {
        const t = lane(st), { k, at } = t;
        k.stun = t.g.now + 2; k.x = at.x + 0.2; k.z = at.z; Object.assign(t.boss(), { was: { x: k.x, z: k.z } });
        for (let i = 0; i < 90; i++) { const x = k.x, z = k.z; t.run(DT); expect(Math.hypot(k.x - x, k.z - z)).toBeLessThan(0.2); }
        expect([t.o.st, t.g.world.free(k.x, k.z, 0.85)]).toEqual([st, true]);
      }
    });
    it('bị choáng giữa lúc đang bay ngay chỗ có cây: cũng lách ra từ từ', () => {
      const t = lane(2), { k, at } = t;
      stand(t); t.until(() => !!k.leap && t.g.now > k.leap.t0 && Math.hypot(k.x - at.x, k.z - at.z) < 1, 3);
      t.g.setObj(t.o, 0, 0);
      expect(t.g.world.free(k.x, k.z, 0.85)).toBe(false);
      let { x, z } = k;
      k.groggy = t.g.now + 2; t.g.cancel(k);
      for (let i = 0; i < 40; i++) { t.run(DT); expect(Math.hypot(k.x - x, k.z - z)).toBeLessThanOrEqual(TIGER.slide * DT + 1e-6); x = k.x; z = k.z; }
      expect(t.g.world.free(k.x, k.z, 0.85)).toBe(true);
    });
    it('đã quỵ mà cây đổ trúng thì thân vỡ, cọp nằm yên', () => {
      const t = lane(3), k = t.k;
      t.fell(); t.g.setObj(t.o, 3, t.o.v); k.x = t.at.x; k.z = t.at.z; Object.assign(t.boss(), { was: null }); t.run(0.1);
      expect([t.o.st, Math.hypot(k.x - t.at.x, k.z - t.at.z) < 0.05]).toEqual([2, true]);
    });
    it('cây mất trước lúc bật thì cọp vồ tới nơi; cây mọc ra trước lúc bật thì vẫn chặn được', () => {
      const a = lane(0), ha = a.p.hp; stand(a); a.g.setObj(a.o, 2); a.run(1.4);
      expect([a.p.hp < ha, a.of('tiger').some((e) => e.what === 'crash')]).toEqual([true, false]);
      const b = lane(2), hb = b.p.hp; stand(b); b.g.setObj(b.o, 0, 0); b.run(1.4);
      expect([b.p.hp, b.of('tiger').some((e) => e.what === 'crash')]).toEqual([hb, true]);
    });
  });
  it('mức Khó, nhóm đông nhất: không đòn nào quá 75% máu class yếu nhất (Dễ và Vừa ở ceiling.test.ts)', () => {
    const weakest = Math.min(...CLASS_IDS.map((c) => CLASSES[c].hp));
    for (const dmg of [TIGER.pounce.dmg, TIGER.claw.dmg, TIGER.roar.dmg]) expect((dmg * LEVEL.dmg[2] * Math.max(...SCALE.dmg)) / weakest).toBeLessThanOrEqual(0.75);
  });
  it('không vồ người đang gục', () => {
    const t = den(2);
    t.players[0].life = 'down'; t.players[0].downUntil = t.g.now + 999; t.players[0].m = newMove({ x: t.mid.x + 9, z: t.mid.z });
    t.run(16);
    const leaps = t.of('leap');
    expect(leaps.length).toBeGreaterThan(1);
    for (const l of leaps) { const m = t.of('tele').find((e) => e.tid === l.tid)!; expect(Math.hypot(m.x - t.players[1].m.x, m.z - t.players[1].m.z)).toBeLessThan(3); }
  });
  it('Ma Trành chỉ đủ giây thì cọp vồ đúng người đó và vẫn báo đủ; trúng đòn nào cũng thôi', () => {
    const t = den(2), k = t.king();
    t.run(2.2); k.hp = k.mhp * 0.55;
    const point = () => t.of('tiger').filter((e) => e.what === 'point').at(-1);
    t.until(() => !!point());
    const a = point()!, guide = () => t.g.foes.get(a.id)!;
    expect(Tranh.pointing(guide())).toBe(a.pid);
    strike(t.g, guide(), 1, 1); t.run(0.1);
    expect([Tranh.pointing(guide()), t.of('tiger').filter((e) => e.id === a.id).at(-1)!.what]).toEqual([0, 'mute']);
    t.until(() => t.of('tiger').some((e) => e.what === 'lure'));
    const l = t.of('tiger').find((e) => e.what === 'lure')!, next = () => t.events.slice(t.events.indexOf(l)).find((e): e is Ev<'leap'> => e.k === 'leap');
    t.until(() => !!next(), 8);
    const hit = next()!, who = t.players.find((p) => p.id === l.pid)!;
    expect(Math.hypot(hit.x - who.m.x, hit.z - who.m.z)).toBeLessThan(0.6);
  });
});

describe('tay cầm điện thoại', () => {
  const s = { id: 1, cls: 'warrior', x: 0, y: 0, z: 0, yaw: 0, hp: 100, mhp: 100, sh: 0, st: 0 } as never;
  const pad = (on: Set<number>, fresh: number[]) => ({ x: 0, y: 0, ax: 0, ay: 0, held: (i: number) => on.has(i), takePress: (i: number) => { const k = fresh.indexOf(i); if (k < 0) return false; fresh.splice(k, 1); return true; }, clear() {} }) as never;
  const ctx = (vote: boolean) => ({ self: s, players: [], foes: [], world: { los: () => true }, camYaw: 0, vote }) as never;
  it('hai nút thành phiếu; đang giơ khiên từ trước khi cọp quỵ thì không thành phiếu', () => {
    const d = new Drive(), on = new Set<number>([PAD.b]);
    expect(d.step(pad(on, [PAD.b]), ctx(false)).i.b & BTN.B).toBe(BTN.B);
    expect(d.step(pad(on, []), ctx(true)).i.b & (BTN.SAVE | BTN.B)).toBe(0);
    on.clear(); d.step(pad(on, []), ctx(true)); on.add(PAD.b);
    expect(d.step(pad(on, [PAD.b]), ctx(true)).i.b & BTN.SAVE).toBe(BTN.SAVE);
    on.clear(); expect(d.step(pad(on, []), ctx(true)).i.b).toBe(0); on.add(PAD.q);
    expect(d.step(pad(on, [PAD.q]), ctx(true)).i.b & BTN.SLAY).toBe(BTN.SLAY);
  });
  it('điện thoại hiện đúng hai nút Cứu và Giết, các nút đánh mờ đi tại chỗ', () => {
    const self = { m: { dashCd: 0 }, cd: { a: 0, b: 0, q: 0, r: 0 }, boons: [], guard: 100 } as never;
    const base = { seat: 0, name: 'An', phase: 'floor', host: true, paused: false, chosen: true, cls: 'warrior', ready: true, s, self, now: 0, hurt: false } as const;
    const a = padUi({ ...base }), b = padUi({ ...base, vote: true });
    if (a.v !== 'play' || b.v !== 'play') throw new Error('sai màn');
    expect(b.buttons.map((x) => x.slot)).toEqual(a.buttons.map((x) => x.slot));
    expect(b.buttons.filter((x) => !x.off && x.i !== PAD.dash).map((x) => x.label)).toEqual(['Cứu', 'Giết']);
  });
});
