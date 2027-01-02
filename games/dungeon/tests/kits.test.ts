// Luật của bộ chiêu mới: đòn xuyên, đòn âm, bốn phản ứng, trói, hất tung, đạn mang vùng, ba tướng Heracles, Medusa, Orpheus.
import { describe, expect, it } from 'vitest';
import { CLASSES, IDOL, LION, MEDUSA, ORPHEUS, REACTS, RUPTURE, TOSS } from '../shared/config.ts';
import { inTrail, newTrail, pushTrail } from '../shared/trail.ts';
import { BTN, ENEMY_KINDS, PF } from '../shared/types.ts';
import type { ClassId, GameEvent, Slot } from '../shared/types.ts';
import { toss } from '../server/combat.ts';
import type { Foe } from '../server/sim.ts';
import { setup } from './fixture.ts';

const def = (c: ClassId, s: Slot) => CLASSES[c].skills[s];
const AT = (x: number, z: number) => ({ x, z });
const big = (...fs: Foe[]) => { for (const f of fs) f.hp = f.mhp = 2000; };
const reacts = (ev: GameEvent[]) => ev.flatMap((e) => (e.k === 'react' ? [e] : []));
const bind = (now: number, knot: number, ...fs: Foe[]) => { for (const f of fs) { f.bound = now + 5; f.knot = knot; } };

describe('vòng ngắm', () => {
  // client vẽ vòng ngắm theo con trỏ cho chiêu có `range`: chiêu quanh người mà khai thì vòng nằm sai chỗ
  it('chiêu quanh người không khai tầm ném', () => {
    for (const c of Object.values(CLASSES)) for (const k of [c.skills.q, c.skills.r]) if (k.shape?.k === 'circle' && k.range) expect(k.shape.r, k.name).toBeLessThan(k.range);
  });
});

describe('tin trói dây', () => {
  const bounds = (ev: GameEvent[]) => ev.flatMap((e) => (e.k === 'bound' ? [e] : []));
  it('sông Lethe báo từng con một lần, cùng một sợi; bẫy báo dây thừng', () => {
    const t = setup(['orpheus']), [o] = t.players, a = t.foe('brute', 0, 3), b = t.foe('brute', 0, 5);
    big(a, b);
    t.press(o, BTN.Q, AT(0, 8));
    t.run(1);
    const ev = bounds(t.events());
    expect(ev.flatMap((e) => e.ids).sort()).toEqual([a.id, b.id].sort());
    expect(new Set(ev.map((e) => e.knot)).size).toBe(1);
    expect(ev.every((e) => !e.rope && e.until > t.g.now)).toBe(true);
    const s = setup(['odysseus']), [u] = s.players, c = s.foe('brute', 0, 4), d = s.foe('brute', 0.8, 4);
    big(c, d);
    // đặt bẫy rồi chờ đủ giờ giương cho nó sập
    s.press(u, BTN.Q, AT(0, 4));
    s.run(1);
    const rope = bounds(s.events());
    expect(rope.flatMap((e) => e.ids).sort()).toEqual([c.id, d.id].sort());
    expect(rope.every((e) => e.rope)).toBe(true);
  });
});

describe('phản ứng mới', () => {
  it('Nổ Nọc: đòn nặng, lửa, xuyên gỡ nọc và lan nọc; đòn thường không; một giây một lần', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('brute', 0, 3), o = t.foe('brute', 1.5, 3);
    big(f, o);
    f.venom = t.g.now + 3;
    t.g.hurtFoe(f, { by: m, dmg: 5 });
    expect(f.venom).toBeGreaterThan(t.g.now);
    t.g.hurtFoe(f, { by: m, dmg: 5, pierce: true });
    expect(f.venom).toBe(0);
    expect(o.venom! - t.g.now).toBeCloseTo(RUPTURE.venom);
    expect(o.mhp - o.hp).toBeCloseTo(REACTS.rupture.dmg);
    f.venom = t.g.now + 3;
    t.g.hurtFoe(f, { by: m, dmg: 5, heavy: true });
    expect(f.venom).toBeGreaterThan(t.g.now);
    t.run(RUPTURE.gap);
    t.g.hurtFoe(f, { by: m, dmg: 5, elem: 'fire' });
    expect(f.venom).toBe(0);
  });
  it('Ngân Vỡ: đòn âm đập băng, đá, trói; gỡ sạch', () => {
    const t = setup(['orpheus']), [o] = t.players, f = t.foe('brute', 0, 3), g = t.foe('brute', 2, 3);
    big(f, g);
    f.frozen = f.stone = t.g.now + 3;
    t.g.hurtFoe(f, { by: o, dmg: 5, sound: true });
    expect([f.frozen, f.stone]).toEqual([0, 0]);
    expect(g.mhp - g.hp).toBeCloseTo(REACTS.resonate.dmg);
    bind(t.g.now, 1, f);
    t.g.hurtFoe(f, { by: o, dmg: 5, sound: true });
    expect(f.bound).toBe(0);
    expect(reacts((t.run(0.1), t.events())).map((e) => e.kind)).toEqual(['resonate', 'resonate']);
  });
  it('Dẫn Dây: mọi con chung dây ăn đòn dù ở xa; dây khác và dây hết hạn thì không', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('brute', 0, 3), far = t.foe('brute', 15, 15), other = t.foe('brute', 1, 3);
    big(f, far, other);
    bind(t.g.now, 7, f, far); bind(t.g.now, 8, other);
    t.g.hurtFoe(f, { by: m, dmg: 5, pierce: true });
    expect(far.mhp - far.hp).toBeCloseTo(REACTS.wire.dmg);
    expect(other.hp).toBe(other.mhp);
    expect([f.bound, far.bound]).toEqual([0, 0]);
    bind(t.g.now, 7, f, far); t.run(5.1);
    const hp = far.hp;
    t.g.hurtFoe(f, { by: m, dmg: 5, elem: 'shock' });
    expect(far.hp).toBe(hp);
  });
  it('Đập Rơi: đòn nặng lúc đang bay thì rơi ngay; đòn hất không tự kích', () => {
    const t = setup(['heracles']), [h] = t.players, f = t.foe('guard', 0, 3), o = t.foe('brute', 1.5, 3);
    big(f, o);
    t.g.hurtFoe(f, { by: h, dmg: 5, heavy: true });
    toss(t.g, f, h, 0.8);
    expect(f.tossed).toBeGreaterThan(t.g.now);
    t.g.hurtFoe(f, { by: h, dmg: 5 });
    expect(f.tossed).toBeGreaterThan(t.g.now);
    const hp = o.hp;
    t.g.hurtFoe(f, { by: h, dmg: 5, heavy: true });
    expect(f.tossed).toBe(0);
    expect(f.leap).toBeUndefined();
    expect(f.stun).toBeGreaterThan(t.g.now);
    expect(hp - o.hp).toBeCloseTo(REACTS.slam.dmg);
    t.run(0.1);
    expect(reacts(t.events()).map((e) => e.kind)).toEqual(['slam']);
  });
  it('hất tung: rơi đúng chỗ cũ kể cả sát vực; tinh nhuệ bay nửa thời gian; trùm chỉ cộng choáng; quái ngủ Điện không đụng', () => {
    const t = setup(['heracles'], { walls: [{ x: 0, z: 9, hx: 10, hz: 3, r: 0, low: true }] }), [h] = t.players;
    const f = t.foe('minion', 0, 5.6), e = t.foe('brute', 2, 3), boss = t.foe('king', -3, 3), s = t.foe('minion', 3, 3);
    s.ai.sleep = true;
    for (const x of [f, e, boss, s]) toss(t.g, x, h, 0.8);
    expect(e.tossed! - t.g.now).toBeCloseTo(0.4);
    expect(boss.leap).toBeUndefined();
    expect(boss.stagger).toBeCloseTo(TOSS.stagger);
    expect(s.tossed ?? 0).toBe(0);
    t.run(1);
    expect([f.x, f.z]).toEqual([0, 5.6]);
  });
});

describe('đạn mang theo vùng', () => {
  it('qua lửa thành đạn lửa, qua suối làm ướt, qua dầu làm dính dầu; mỗi viên một lần', () => {
    const t = setup(['orpheus']), [o] = t.players, f = t.foe('brute', 0, 8);
    big(f);
    for (const [kind, z] of [['spring', 2], ['oil', 4]] as const) t.g.zones.push({ id: t.g.nextId(), kind, x: 0, z, r: 1, until: t.g.now + 9, by: o } as never);
    t.press(o, BTN.A, AT(0, 8)); t.run(0.7);
    expect(f.wet).toBeGreaterThan(t.g.now);
    expect(f.oiled).toBeGreaterThan(t.g.now);
    expect(t.events().filter((e) => e.k === 'infuse').map((e) => e.k === 'infuse' && e.what)).toEqual(['water', 'oil']);
  });
});

describe('Heracles', () => {
  it('Chẻ Núi dừng ở tường; mũi khe tới đâu trúng tới đó', () => {
    const t = setup(['heracles'], { walls: [{ x: 0, z: 5, hx: 5, hz: 0.5, r: 0 }] }), [h] = t.players, near = t.foe('brute', 0, 2), hid = t.foe('brute', 0, 7);
    t.press(h, BTN.Q, AT(0, 9));
    t.run(0.8);
    expect(near.mhp - near.hp).toBeCloseTo(def('heracles', 'q').dmg);
    expect(near.tossed).toBeGreaterThan(0);
    expect(hid.hp).toBe(hid.mhp);
  });
  it('Gánh Trời: trong vòm không mất máu kể cả đòn pure, không đánh được; hết giờ trời sập', () => {
    const t = setup(['heracles', 'mage', 'mage']), [h, a, b] = t.players, f = t.foe('brute', 0, 3), boss = t.foe('king', 3, 0);
    big(f, boss);
    t.place(b, 15, 15);
    t.press(h, BTN.R);
    expect(t.g.hurtPlayer(a, 30, { pure: true })).toBe(0);
    expect(t.g.hurtPlayer(h, 30, { from: AT(0, 3), stun: 2, push: 9 })).toBe(0);
    expect(t.g.hurtPlayer(b, 30, { pure: true })).toBeGreaterThan(0);
    t.press(h, BTN.A);
    expect(f.hp).toBe(f.mhp);
    expect(h.fx & PF.DOME || h.dome).toBeTruthy();
    t.run(def('heracles', 'r').dur!);
    expect(h.dome).toBeNull();
    expect(f.mhp - f.hp).toBeCloseTo(def('heracles', 'r').dmg);
    expect(boss.mhp - boss.hp).toBeCloseTo(def('heracles', 'r').dmg);
    expect(t.g.hurtPlayer(a, 30, { pure: true })).toBeGreaterThan(0);
  });
  it('Gánh Trời: người gánh rời phòng thì vòm tan, trời không sập', () => {
    const t = setup(['heracles', 'mage']), [h] = t.players, f = t.foe('brute', 0, 3);
    t.press(h, BTN.R); t.room.remove(h.id); t.run(2);
    expect(f.hp).toBe(f.mhp);
  });
  it('Da Sư Tử: chỉ có khi đã nhận phép, và hồi lâu', () => {
    const t = setup(['heracles']), [h] = t.players;
    t.g.hurtPlayer(h, h.mhp * 0.7);
    expect(h.lionUntil).toBe(0);
    h.boons.push('lion'); h.invulnUntil = 0; t.g.hurtPlayer(h, 1);
    expect(h.lionUntil - t.g.now).toBeCloseTo(LION.dur);
    t.run(LION.dur + 1); t.g.hurtPlayer(h, 1);
    expect(h.lionUntil).toBeLessThan(t.g.now);
  });
  it('tượng đá bê và ném được', () => {
    const t = setup(['heracles']), [h] = t.players, s = t.foe('minion', 0, 1.5);
    s.frozen = s.stone = t.g.now + 3;
    t.g.hurtFoe(s, { by: h, dmg: 999 });
    const idol = [...t.g.objs.values()].find((o) => o.kind === 'idol')!;
    expect(idol).toBeDefined();
    expect(ENEMY_KINDS[idol.v]).toBe(s.kind);
    const f = t.foe('brute', 0, 6);
    big(f);
    t.press(h, BTN.B);
    expect(h.carry).toBe(idol.id);
    t.press(h, BTN.A, AT(0, 6)); t.run(1);
    expect(f.mhp - f.hp).toBeCloseTo(IDOL.dmg);
    expect(idol.st).toBe(2);
  });
});

describe('Medusa', () => {
  it('nhịp ba xuyên cả hàng, nổ nọc mà không gắn lại', () => {
    const t = setup(['medusa']), [m] = t.players, f = t.foe('brute', 0, 2), g = t.foe('brute', 0, 5);
    big(f, g);
    t.hold(m, BTN.A, 0.85); t.run(0.1);
    expect(g.mhp - g.hp).toBeGreaterThanOrEqual(MEDUSA.pierce);
    expect(reacts(t.events()).some((e) => e.kind === 'rupture')).toBe(true);
    expect(f.venom).toBe(0);
  });
  it('Ổ Rắn: tối đa bốn con nhìn thấy; không có con nào thì hồi lại 1 giây; trùm không bị quấn', () => {
    const t = setup(['medusa']), [m] = t.players, boss = t.foe('king', 0, 2), fs = [3, 4, 5, 6, 7].map((z) => t.foe('brute', 0, z));
    t.press(m, BTN.Q); t.run(1);
    expect(fs.map((f) => f.hp < f.mhp)).toEqual([true, true, true, false, false]);
    expect(boss.hp).toBeLessThan(boss.mhp);
    expect(boss.stun).toBe(0);
    const u = setup(['medusa']), [n] = u.players;
    u.press(n, BTN.Q);
    expect(n.cd.q - u.g.now).toBeLessThanOrEqual(MEDUSA.miss);
  });
  it('Tháo Khăn: quái nhỏ chết lúc hoá đá để lại tượng, tối đa ba món', () => {
    const t = setup(['medusa']), [m] = t.players;
    for (let i = 0; i < 5; i++) t.foe('minion', i - 2, 5).hp = 1;
    t.press(m, BTN.R); t.run(MEDUSA.turn + 0.1);
    const idols = () => [...t.g.objs.values()].filter((o) => o.kind === 'idol' && o.st !== 2).length;
    expect(idols()).toBe(IDOL.max);
    t.run(IDOL.ttl);
    expect(idols()).toBe(0);
  });
});

describe('Orpheus', () => {
  it('nhịp thứ tư toả sóng; nhấc tay thì đếm lại', () => {
    const t = setup(['orpheus']), [o] = t.players, f = t.foe('brute', 0, -5);
    t.hold(o, BTN.B, ORPHEUS.beat * 3 + 0.2);
    t.send(o, 0); t.run(0.1);
    t.hold(o, BTN.B, ORPHEUS.beat * 3 + 0.2);
    expect(f.hp).toBe(f.mhp);
    t.hold(o, BTN.B, ORPHEUS.beat);
    expect(f.mhp - f.hp).toBeCloseTo(ORPHEUS.swell.dmg);
  });
  it('Sông Lethe: ngủ và trói chung dây; ngủ một lần mỗi sông, đánh thức rồi còn trong nước thì chậm; sông cạn thì hết trói', () => {
    const t = setup(['orpheus']), [o] = t.players, f = t.foe('brute', 0, 3), g = t.foe('brute', 0, 6), s = t.foe('minion', 0, 4);
    s.ai.sleep = true;
    t.press(o, BTN.Q); t.run(0.5);
    expect(f.knot).toBe(g.knot);
    expect(f.bound).toBeGreaterThan(t.g.now);
    expect(s.bound ?? 0).toBe(0);
    t.g.hurtFoe(f, { by: o, dmg: 1 });
    t.run(0.2);
    expect(f.lull).toBe(0);
    expect(f.chill).toBeGreaterThan(t.g.now);
    t.run(5);
    expect(g.bound).toBeLessThan(t.g.now);
  });
  it('vết đoàn hồn: cắt còn đúng sáu mét', () => {
    const tr = newTrail(0, 0, 0, 6);
    for (let z = 0.5; z <= 10; z += 0.5) pushTrail(tr, 0, z, 6);
    expect(inTrail(tr, 0, 4.2, 2.6)).toBeTruthy();
    expect(inTrail(tr, 0, 2, 2.6)).toBeNull();
    expect(inTrail(tr, 2, 7, 2.6)).toBeNull();
  });
  it('Đừng Ngoảnh Lại: đoàn hồn đánh quái trên đường sau lưng, không đánh quái trước mặt', () => {
    const t = setup(['orpheus']), [o] = t.players, back = t.foe('brute', 0, -4), front = t.foe('brute', 0, 4);
    big(back, front);
    t.press(o, BTN.R); t.run(ORPHEUS.train.delay + ORPHEUS.train.dur + 0.2);
    expect(back.mhp - back.hp).toBeCloseTo(ORPHEUS.train.dmg * (ORPHEUS.train.dur / ORPHEUS.train.tick), -1);
    expect(front.hp).toBe(front.mhp);
  });
});

describe('Gánh Trời đi theo người gánh', () => {
  it('vòm che và trời sập tính theo chỗ Heracles đang đứng', () => {
    const t = setup(['heracles', 'mage']), [h, a] = t.players, old = t.foe('brute', 0, 3), near = t.foe('brute', 0, 18);
    big(old, near);
    t.press(h, BTN.R);
    t.place(h, 0, 15); t.place(a, 0, 14);
    expect(t.g.hurtPlayer(a, 30, { pure: true })).toBe(0);
    t.place(a, 0, 0);
    expect(t.g.hurtPlayer(a, 30, { pure: true })).toBeGreaterThan(0);
    t.run(def('heracles', 'r').dur!);
    expect(near.mhp - near.hp).toBeCloseTo(def('heracles', 'r').dmg);
    expect(old.hp).toBe(old.mhp);
    t.run(0.1);
    const fall = t.events().find((e) => e.k === 'skyfall');
    expect(fall && fall.k === 'skyfall' && [fall.x, fall.z]).toEqual([0, 15]);
  });
});
