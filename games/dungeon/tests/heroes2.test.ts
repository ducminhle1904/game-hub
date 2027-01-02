import { describe, expect, it } from 'vitest';
import { CLASSES, DOWN, HERCULES, LION, MEDUSA, ORPHEUS, REACTS } from '../shared/config.ts';
import { BTN, EF, PF } from '../shared/types.ts';
import type { ClassId, Slot } from '../shared/types.ts';
import { setup } from './fixture.ts';
import { stepOpts } from '../shared/pace.ts';
import { newMove } from '../shared/world.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { PuzzleKind } from '../shared/types.ts';
import { setupRun } from '../tools/run.ts';

const def = (c: ClassId, s: Slot) => CLASSES[c].skills[s];
const AT = (x: number, z: number) => ({ x, z });

describe('Heracles', () => {
  it('hai nhịp chùy, nhịp hai nặng', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('brute', 0, 2);
    t.hold(h, BTN.A, 0.8);
    const hits = t.events().flatMap((e) => (e.k === 'hit' && e.id === f.id ? [e] : []));
    expect(hits.map((x) => !!x.heavy)).toEqual([false, true]);
    expect(f.mhp - f.hp).toBeCloseTo(def('heracles', 'a').dmg * (1 + CLASSES.heracles.finish!));
  });
  it('nhấc quái nhỏ, quái đi theo, bấm lần nữa để ném; hồi tính từ lúc ném', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('minion', 0, 1.5), near = t.foe('brute', 0, 8);
    t.press(h, BTN.B);
    expect(h.held).toBe(f.id);
    expect(h.cd.b).toBe(0);
    t.place(h, 2, 0); t.run(0.1);
    expect([f.x, f.z]).toEqual([2, 0]);
    t.press(h, BTN.B, AT(0, 8));
    expect(h.held).toBe(0);
    expect(h.cd.b).toBeGreaterThan(t.g.now + 4.5);
    t.run(1);
    expect(near.mhp - near.hp).toBeCloseTo(def('heracles', 'b').dmg);
    expect(f.hp).toBeLessThan(f.mhp);
    expect(f.z).toBeGreaterThan(5);
  });
  it('quá ba giây tự ném', () => {
    const t = setup(['heracles']), [h] = t.players;
    t.foe('minion', 0, 1.5);
    t.press(h, BTN.B);
    t.run(def('heracles', 'b').dur! + 0.1);
    expect(h.held).toBe(0);
  });
  it('gục thì thả quái xuống, quái không mất', () => {
    const t = setup(['heracles', 'mage']), [h] = t.players, f = t.foe('minion', 0, 1.5);
    t.press(h, BTN.B);
    t.g.hurtPlayer(h, 9999);
    t.run(0.1);
    expect(h.held).toBe(0);
    expect(f.held).toBe(0);
    expect(f.dead).toBe(false);
  });
  it('rời phòng chơi khi đang khiêng thì quái được thả', () => {
    const t = setup(['heracles', 'mage']), [h] = t.players, f = t.foe('minion', 0, 1.5);
    t.press(h, BTN.B);
    t.room.remove(h.id); t.run(0.1);
    expect(f.held).toBe(0);
  });
  it('ném vào tường: rơi trước tường, chỗ đứng được', () => {
    const t = setup(['heracles'], { walls: [{ x: 0, z: 5, hx: 10, hz: 0.5, r: 0 }] }), [h] = t.players, f = t.foe('minion', 0, 1.5);
    t.press(h, BTN.B); t.press(h, BTN.B, AT(0, 9)); t.run(1);
    expect(f.z).toBeLessThan(4.5);
    expect(t.g.world.free(f.x, f.z, f.r)).toBe(true);
  });
  it('ném xuống vực (vật thấp chặn chân): lùi về chỗ có sàn', () => {
    const t = setup(['heracles'], { walls: [{ x: 0, z: 9, hx: 10, hz: 3, r: 0, low: true }] }), [h] = t.players, f = t.foe('minion', 0, 1.5);
    t.press(h, BTN.B); t.press(h, BTN.B, AT(0, 8)); t.run(1);
    expect(f.z).toBeLessThan(6);
    expect(t.g.world.free(f.x, f.z, f.r)).toBe(true);
  });
  it('quái lớn không nhấc được: đấm; đấm trượt thì hồi ngắn', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('brute', 0, 2);
    t.press(h, BTN.B);
    expect(h.held).toBe(0);
    expect(f.mhp - f.hp).toBeCloseTo(HERCULES.punch);
    const u = setup(['heracles']), [k] = u.players;
    u.press(k, BTN.B);
    expect(k.cd.b - u.g.now).toBeLessThan(HERCULES.miss + 0.01);
  });
  it('Chẻ Núi cộng thanh choáng nhiều; Búa núi rộng hơn và làm chậm', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('brute', 0, 2.5), side = t.foe('brute', 2.3, 5);
    t.press(h, BTN.Q); t.run(0.7);
    expect(f.stagger).toBeGreaterThan(HERCULES.stagger - 3);
    expect(side.hp).toBe(side.mhp);
    h.boons.push('maul'); h.cd.q = 0;
    t.press(h, BTN.Q); t.run(0.7);
    expect(side.hp).toBeLessThan(side.mhp);
    expect(side.chill).toBeGreaterThan(t.g.now);
  });
  it('da sư tử: giảm sát thương, không choáng, đòn nào cũng nặng; pure không giảm', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('brute', 0, 2);
    h.boons.push('lion'); t.g.hurtPlayer(h, h.mhp * 0.7);
    expect(t.g.hurtPlayer(h, 20, { from: AT(0, 3), stun: 2, push: 9 })).toBeCloseTo(20 * HERCULES.lion);
    expect([h.m.stun, h.m.kz]).toEqual([0, 0]);
    expect(t.g.hurtPlayer(h, 20, { pure: true })).toBeCloseTo(20);
    t.press(h, BTN.A); t.run(0.1);
    expect(t.events().some((e) => e.k === 'hit' && e.id === f.id && e.heavy)).toBe(true);
    t.run(LION.dur);
    h.hp = h.mhp;
    expect(t.g.hurtPlayer(h, 20, { from: AT(0, 3) })).toBeCloseTo(20);
  });
});

describe('Orpheus', () => {
  it('nốt nhạc nảy sang con thứ hai; Khúc ngân nảy thêm lần nữa', () => {
    const t = setup(['orpheus']), [o] = t.players;
    const a = t.foe('brute', 0, 5), b = t.foe('brute', 3, 6), c = t.foe('brute', 6, 7);
    t.press(o, BTN.A); t.run(1);
    expect([a.mhp - a.hp, b.mhp - b.hp, c.mhp - c.hp]).toEqual([def('orpheus', 'a').dmg, def('orpheus', 'a').dmg, 0]);
    o.boons.push('encore'); t.press(o, BTN.A); t.run(1);
    expect(c.hp).toBeLessThan(c.mhp);
  });
  it('giữ nhịp: đồng đội hồi nhanh hơn 20%, mình thì không, hai đàn không cộng dồn', () => {
    const left = (classes: ClassId[]) => {
      const t = setup(classes), drums = t.players.filter((p) => p.cls === 'orpheus'), w = t.players.find((p) => p.cls === 'warrior')!;
      for (const p of t.players) p.cd.q = t.g.now + 10;
      for (let i = 0; i < 60; i++) { for (const d of drums) t.send(d, BTN.B); t.tick(); }
      return [w.cd.q - t.g.now, drums[0] ? drums[0].cd.q - t.g.now : 0];
    };
    expect(left(['warrior', 'orpheus'])[0]).toBeCloseTo(9 - ORPHEUS.haste, 1);
    expect(left(['warrior', 'orpheus'])[1]).toBeCloseTo(9, 1);
    expect(left(['warrior', 'orpheus', 'orpheus'])[0]).toBeCloseTo(9 - ORPHEUS.haste, 1);
  });
  it('khúc ru: quái không hành động; đòn nặng đánh thức thì chí mạng, đòn nhẹ chỉ đánh thức', () => {
    const t = setup(['orpheus']), [o] = t.players, f = t.foe('minion', 0, 4), g = t.foe('minion', 1, 4);
    t.press(o, BTN.Q); t.run(ORPHEUS.flow);
    expect(f.lull).toBeGreaterThan(t.g.now);
    t.g.hurtFoe(g, { by: o, dmg: 5 });
    expect(g.lull).toBe(0);
    const hp = f.hp;
    t.g.hurtFoe(f, { by: o, dmg: 5, heavy: true });
    expect(hp - f.hp).toBeCloseTo(10);
  });
  it('khúc ru: cháy cũng đánh thức; tinh nhuệ ngủ ngắn; trùm chỉ tăng choáng; quái Điện Ngủ đang ngủ không đụng tới', () => {
    const t = setup(['orpheus']), [o] = t.players, burn = t.foe('minion', 0, 3), elite = t.foe('brute', 1, 4), boss = t.foe('king', -1, 5), asleep = t.foe('minion', -2, 4);
    asleep.ai.sleep = true; burn.burn = t.g.now + 3;
    t.press(o, BTN.Q); t.run(ORPHEUS.flow);
    expect(elite.lull! - t.g.now).toBeCloseTo(ORPHEUS.elite, 0);
    expect(boss.lull ?? 0).toBe(0);
    // sóng tới trùm rồi thanh choáng đã tụt một ít
    expect(boss.stagger).toBeGreaterThan(ORPHEUS.boss - 3);
    expect(boss.stagger).toBeLessThanOrEqual(ORPHEUS.boss);
    expect(asleep.lull ?? 0).toBe(0);
    t.run(0.6);
    expect(burn.lull).toBe(0);
  });
  const downed = () => {
    const t = setup(['orpheus', 'warrior', 'mage']), [o, w, m] = t.players;
    t.place(o, 0, 0, 0); t.place(w, 0, -4); t.place(m, 1, -4);
    t.g.hurtPlayer(w, 9999, { pure: true }); m.life = 'ghost'; m.hp = 0;
    t.run(2);
    const left = w.downUntil - t.g.now;
    t.press(o, BTN.R);
    return { t, o, w, m, left };
  };
  it('R: gọi người gục và hồn ma thành bóng, bốn giây sau sống; bóng không bị đánh', () => {
    const { t, w, m } = downed();
    expect([w.life, m.life]).toEqual(['shade', 'shade']);
    expect(t.g.hurtPlayer(w, 50)).toBe(0);
    t.run(def('orpheus', 'r').dur! + 0.1);
    expect([w.life, m.life]).toEqual(['up', 'up']);
    expect(w.hp).toBe(Math.round(w.mhp * DOWN.reviveHp));
  });
  it('ngoảnh lại thì bóng về đúng trạng thái cũ, thời gian gục còn nguyên; 0,6 giây đầu chưa tính', () => {
    const { t, o, w, m, left } = downed();
    t.hold(o, 0, 0.5, AT(0, -4)); t.run(0);
    for (let i = 0; i < 10; i++) { t.send(o, 0, AT(0, -4), { yaw: Math.PI }); t.tick(); }
    expect(w.life).toBe('shade');
    for (let i = 0; i < 40; i++) { t.send(o, 0, AT(0, -4), { yaw: Math.PI }); t.tick(); }
    expect([w.life, m.life]).toEqual(['down', 'ghost']);
    expect(w.downUntil - t.g.now).toBeLessThanOrEqual(left);
    expect(w.downUntil - t.g.now).toBeGreaterThan(left - 0.5);
  });
  it('Orpheus gục hay rời phòng thì bóng trở về', () => {
    const a = downed();
    a.t.g.hurtPlayer(a.o, 9999, { pure: true }); a.t.run(0.1);
    expect(a.w.life).toBe('down');
    const b = downed();
    b.t.room.remove(b.o.id); b.t.run(0.1);
    expect(b.w.life).toBe('down');
  });
  it('chỉ còn bóng thì chưa tính là thua', () => {
    const { t, o, w } = downed(), souls = t.g.souls;
    o.awaySince = 0; o.mind.hold = 'coffin';
    t.g.players().forEach((p) => { if (p === o) p.life = 'shade', p.shade = { by: w.id, since: t.g.now, until: t.g.now + 9, back: 'down', left: 5, seen: 0 }; });
    t.run(0.2);
    expect(t.g.souls).toBe(souls);
  });
  it('R hồi 25 máu cho người còn đứng', () => {
    const t = setup(['orpheus', 'warrior']), [o, w] = t.players;
    w.hp = 50;
    t.press(o, BTN.R);
    expect(w.hp).toBe(50 + def('orpheus', 'r').heal!);
  });
});

describe('Medusa', () => {
  it('rắn cắn để lại nọc, làm mới chứ không cộng dồn; Nọc đặc mạnh hơn', () => {
    const dot = (boon: boolean) => {
      const t = setup(['medusa']), [m] = t.players, f = t.foe('brute', 0, 2);
      if (boon) m.boons.push('venom');
      t.press(m, BTN.A);
      f.venom = t.g.now + MEDUSA.venomDur;
      const hp = f.hp;
      t.run(3.5);
      return hp - f.hp;
    };
    expect(dot(false)).toBeLessThanOrEqual(MEDUSA.venom * MEDUSA.venomDur);
    expect(dot(false)).toBeGreaterThanOrEqual(MEDUSA.venom * 2.5);
    expect(dot(true)).toBeCloseTo(dot(false) * MEDUSA.venomMul, 0);
  });
  it('hé mắt đủ lâu thì hoá đá, rời mắt thì giảm; đòn nặng đập vỡ', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('minion', 0, 4);
    t.hold(m, BTN.B, MEDUSA.need / 2);
    expect(f.frozen).toBeLessThanOrEqual(t.g.now);
    t.send(m, 0); t.run(MEDUSA.need);
    t.hold(m, BTN.B, MEDUSA.need * 0.8);
    expect(f.frozen).toBeLessThanOrEqual(t.g.now);
    t.hold(m, BTN.B, MEDUSA.need * 0.4);
    expect(f.frozen).toBeGreaterThan(t.g.now);
    expect(f.stone).toBe(f.frozen);
    t.g.hurtFoe(f, { by: m, dmg: 1, heavy: true });
    expect(t.events().some((e) => e.k === 'react' && e.kind === 'shatter') || f.frozen === 0).toBe(true);
    expect(REACTS.shatter.dmg).toBeGreaterThan(0);
  });
  it('trùm không hoá đá, chỉ tăng choáng', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('king', 0, 4);
    t.hold(m, BTN.B, 2);
    expect(f.frozen).toBe(0);
    expect(f.stagger).toBeGreaterThan(5);
  });
  it('Ổ Rắn cắn trúng độc; Tháo khăn hoá đá quái nhìn thấy, không xuyên tường', () => {
    const t = setup(['medusa'], { walls: [{ x: 0, z: -3, hx: 5, hz: 0.5, r: 0 }] }), [m] = t.players, f = t.foe('guard', 0, 4), hid = t.foe('minion', 0, -5), boss = t.foe('king', 3, 3);
    t.press(m, BTN.Q, AT(0, 4)); t.run(def('medusa', 'q').delay! + 0.1);
    expect(f.stun).toBeGreaterThan(t.g.now);
    expect(f.venom).toBeGreaterThan(t.g.now);
    expect(hid.hp).toBe(hid.mhp);
    t.press(m, BTN.R); t.run(MEDUSA.turn);
    expect(f.frozen).toBeGreaterThan(t.g.now);
    expect(hid.hp).toBe(hid.mhp);
    expect(boss.frozen).toBe(0);
    expect(boss.stagger).toBeGreaterThanOrEqual(MEDUSA.bossR - 1);
  });
});

describe('cờ gửi xuống client', () => {
  it('HELD, STONE, LULL, VENOM, LION, SHADE', () => {
    expect(new Set(Object.values(EF)).size).toBe(Object.values(EF).length);
    expect(new Set(Object.values(PF)).size).toBe(Object.values(PF).length);
  });
});

/** vào thẳng phòng câu đố */
function inPuzzle(kind: PuzzleKind, n: number, classes: ClassId[]) {
  let seed = 3;
  while (!buildFloor(n, seed, classes.length).rooms.some((x) => x.puzzle?.kind === kind)) seed += 1000;
  const t = setupRun(classes, seed, 1, kind === 'veil' ? 'veil' : undefined), { g } = t;
  g.enterFloor(n);
  const r = g.floor.rooms.find((x) => x.puzzle?.kind === kind)!;
  for (const x of g.floor.rooms) if (x.id < r.id) g.done.add(x.id);
  return { ...t, r };
}

describe('giải đố', () => {
  it('Heracles khiêng không chậm, ném xa gấp rưỡi', () => {
    const opts = (cls: ClassId) => stepOpts({ cls, st: 0, carry: true, boons: [], b: 0, guard: 0 }).pace;
    expect([opts('heracles'), opts('warrior') < 1]).toEqual([1, true]);
    const far = (cls: ClassId) => {
      const t = setup([cls], { objs: [{ kind: 'crate', x: 0, z: 1 }] }), [p] = t.players;
      t.press(p, BTN.USE); t.press(p, BTN.A, AT(0, 20)); t.run(1.5);
      return t.g.obj(0).z;
    };
    expect(far('heracles')).toBeCloseTo(far('warrior') * 1.5, 1);
  });
  it('phiến đá Orpheus vừa bước khỏi vẫn lún thêm 5 giây; tướng khác thì không', () => {
    for (const cls of ['orpheus', 'warrior'] as const) {
      const t = inPuzzle('plates', 1, [cls, 'mage']), z = t.r.puzzle as Extract<NonNullable<typeof t.r.puzzle>, { kind: 'plates' }>, [a, b] = t.bots;
      const o = t.g.obj(z.plates[0]), part = t.g.parts.list.find((x) => x.constructor.name === 'Puzzles') as any;
      t.tick();
      b.p.m = newMove({ x: o.x + 8, z: o.z });
      a.p.m = newMove({ x: o.x, z: o.z }); part.start(t.r); t.g.active = t.r; part.tick(1 / 60);
      expect(o.st).toBe(1);
      a.p.m = newMove({ x: o.x + 8, z: o.z + 2 }); t.clock.now += 4; part.tick(1 / 60);
      expect(o.st).toBe(cls === 'orpheus' ? 1 : 0);
      t.clock.now += 2; part.tick(1 / 60);
      expect(o.st).toBe(0);
    }
  });
  it('Medusa thấy đường trong phòng Khăn Bịt Mắt mà không đeo khăn', () => {
    for (const cls of ['medusa', 'warrior'] as const) {
      const t = inPuzzle('veil', 2, [cls, 'mage']), [a, b] = t.bots, part = t.g.parts.list.find((x) => x.constructor.name === 'VeilPuzzle') as any;
      const mid = { x: (t.r.x0 + t.r.x1) / 2, z: t.r.z0 + 1.5 };
      a.p.m = newMove(mid); b.p.m = newMove(mid);
      t.g.active = t.r; part.start(t.r); part.tick();
      expect(a.p.seer).toBe(cls === 'medusa');
      expect(b.p.seer).toBe(false);
      expect(a.p.fx & PF.VEIL).toBe(0);
    }
  });
});

describe('tuyệt chiêu thành cảnh', () => {
  it('Heracles: nhấc được quái lớn đang đóng băng 1,2 giây; không đóng băng thì chỉ đấm', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('brute', 0, 2), other = t.foe('brute', 6, 2);
    f.hp = f.mhp = other.hp = other.mhp = 500;
    f.frozen = t.g.now + 3; t.press(h, BTN.B);
    expect(h.held).toBe(f.id);
    expect(h.heldUntil - t.g.now).toBeLessThanOrEqual(HERCULES.bigHold);
    t.run(HERCULES.bigHold + 0.8);
    expect(h.held).toBe(0);
    // ném xuống là đòn nặng: tự Vỡ Tan
    expect(500 - f.hp).toBeCloseTo(def('heracles', 'b').dmg + REACTS.shatter.dmg);
    h.cd.b = 0; t.place(h, other.x, other.z - 2);
    t.press(h, BTN.B);
    expect(h.held).toBe(0);
  });
  it('Heracles: trùm đóng băng cũng không bị nhấc, chỉ ăn đấm', () => {
    const t = setup(['heracles']), [h] = t.players, boss = t.foe('king', 0, 2);
    boss.frozen = t.g.now + 3; t.press(h, BTN.B);
    expect(h.held).toBe(0);
    expect(boss.mhp - boss.hp).toBeGreaterThanOrEqual(HERCULES.punch);
  });
  it('Orpheus: sông chảy dần, quái xa ngủ muộn hơn, ngoài dải không ngủ', () => {
    const t = setup(['orpheus']), [o] = t.players, near = t.foe('minion', 0, 2), far = t.foe('minion', 0, 8), out = t.foe('minion', 4, 1);
    t.press(o, BTN.Q);
    expect(far.lull ?? 0).toBe(0);
    t.run(0.15);
    expect(near.lull).toBeGreaterThan(t.g.now);
    expect(far.lull ?? 0).toBe(0);
    t.run(ORPHEUS.flow);
    expect(far.lull! - near.lull!).toBeGreaterThan(0.2);
    expect(out.lull ?? 0).toBe(0);
  });
  it('Medusa: 1 giây quay mặt rồi mới đá, kể cả khi cô đã đi chỗ khác', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('brute', 0, 5);
    t.press(m, BTN.R);
    expect([f.frozen, f.hp]).toEqual([0, f.mhp]);
    t.place(m, 15, 15);
    t.run(MEDUSA.turn);
    expect(f.frozen).toBeGreaterThan(t.g.now);
    expect(f.mhp - f.hp).toBeCloseTo(def('medusa', 'r').dmg);
  });
});
