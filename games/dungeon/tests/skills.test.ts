import { describe, expect, it } from 'vitest';
import { ACHILLES, ATALANTA, CLASSES, DOWN, GUARD } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { setup } from './fixture.ts';

const dmg = (c: 'warrior' | 'mage' | 'healer' | 'archer', s: 'a' | 'b' | 'q' | 'r') => CLASSES[c].skills[s].dmg;

describe('dũng sĩ', () => {
  it('ba nhịp chém, nhịp ba nặng và rộng hơn; giữ nút tự đánh tiếp', () => {
    const t = setup(['warrior']), [w] = t.players, f = t.foe('brute', 0, 2);
    const side = t.foe('brute', 3.4, 1.6); // chỉ nhịp ba với tới
    t.press(w, BTN.A);
    expect(f.mhp - f.hp).toBeCloseTo(dmg('warrior', 'a'));
    expect(side.hp).toBe(side.mhp);
    t.hold(w, BTN.A, 1);
    const hits = t.events().flatMap((e) => (e.k === 'hit' && e.id === f.id ? [e] : []));
    expect(hits.map((h) => !!h.heavy)).toEqual([false, false, true]);
  });
  it('khiên chặn trước, không chặn sau, hết sức thì vỡ', () => {
    const t = setup(['warrior']), [w] = t.players;
    t.place(w, 0, 0, 0);
    t.hold(w, BTN.B, 0.1);
    expect(t.g.hurtPlayer(w, 20, { from: { x: 0, z: 3 } })).toBeCloseTo(20 * (1 - GUARD.cut));
    expect(t.g.hurtPlayer(w, 20, { from: { x: 0, z: -3 } })).toBeCloseTo(20 * CLASSES.warrior.heel!);
    t.g.hurtPlayer(w, 200, { from: { x: 0, z: 3 } });
    expect(w.guard).toBe(0);
    t.hold(w, BTN.B, 1);
    expect(w.blocking).toBe(false);
  });
  it('che đạn cho đồng đội đứng sau, kể cả khi đạn lướt qua bên cạnh khiên', () => {
    const t = setup(['warrior', 'mage']), [w, m] = t.players;
    t.place(w, 0, 0, 0); t.place(m, 0.9, -1.5);
    const f = t.foe('shooter', 0.9, 8);
    t.hold(w, BTN.B, 0.1);
    t.g.shoot(f, { yaw: Math.PI, speed: 20, range: 20, dmg: 20, look: 'bone' });
    for (let i = 0; i < 40; i++) { t.send(w, BTN.B); t.tick(); }
    expect(m.hp).toBe(m.mhp);
    expect(w.guard).toBeLessThan(100);
    t.hold(w, 0, 0.1);
    t.g.shoot(f, { yaw: Math.PI, speed: 20, range: 20, dmg: 20, look: 'bone' });
    t.run(1);
    expect(m.hp).toBeLessThan(m.mhp);
  });
  it('húc khiên lao tới, choáng, đòn nặng', () => {
    const t = setup(['warrior']), [w] = t.players, f = t.foe('minion', 0, 4);
    t.press(w, BTN.Q);
    expect(f.mhp - f.hp).toBeCloseTo(dmg('warrior', 'q'));
    expect(f.stun).toBeGreaterThan(t.g.now);
    t.hold(w, 0, 0.6);
    expect(w.m.z).toBeGreaterThan(3.5);
    expect(w.m.z).toBeLessThan(5.5);
  });
  it('tiếng gầm kéo quái, khiêu khích, cho giáp', () => {
    const t = setup(['warrior', 'mage']), [w, m] = t.players, f = t.foe('minion', 0, 6);
    t.press(w, BTN.R);
    expect(f.taunt).toBe(w.id);
    expect(f.kz).toBeLessThan(0);
    expect(m.sh).toBeGreaterThan(0);
  });
});

describe('pháp sư', () => {
  it('tia phép theo nguyên tố, đổi bằng B', () => {
    const t = setup(['mage']), [m] = t.players, f = t.foe('brute', 0, 6);
    t.press(m, BTN.A); t.run(0.6);
    expect(f.burn).toBeGreaterThan(t.g.now);
    t.press(m, BTN.B);
    expect(m.el).toBe('ice');
    t.run(1); t.press(m, BTN.A); t.run(0.6);
    expect(f.chill).toBeGreaterThan(t.g.now);
  });
  it('vòng bùa và xe rồng ra sau độ trễ', () => {
    const t = setup(['mage']), [m] = t.players, f = t.foe('brute', 0, 8);
    t.press(m, BTN.Q, { x: 0, z: 8 });
    expect(f.hp).toBe(f.mhp);
    t.run(0.6);
    expect(f.mhp - f.hp).toBeGreaterThanOrEqual(dmg('mage', 'q'));
    const hp = f.hp;
    t.press(m, BTN.R, { x: 0, z: 8 }); t.run(1.2);
    expect(hp - f.hp).toBeGreaterThanOrEqual(dmg('mage', 'r'));
  });
  it('lửa làm vũng dầu thành vùng lửa', () => {
    const t = setup(['mage', 'odysseus']), [m, a] = t.players;
    t.place(a, 3, 0);
    t.press(a, BTN.B, { x: 0, z: 6 });
    expect(t.g.zones.map((z) => z.kind)).toEqual(['oil']);
    t.press(m, BTN.A); t.run(0.6);
    expect(t.g.zones.map((z) => z.kind)).toEqual(['fire']);
  });
});

describe('trị liệu', () => {
  it('tia sáng trúng quái thì hồi người yếu máu nhất', () => {
    const t = setup(['healer', 'warrior', 'mage']), [h, w, m] = t.players;
    w.hp = 100; m.hp = 20; t.place(w, 3, 0); t.place(m, -3, 0);
    t.foe('brute', 0, 6);
    t.press(h, BTN.A); t.run(0.6);
    expect(m.hp).toBeCloseTo(20 + dmg('healer', 'a') * 0.6);
    expect(w.hp).toBe(100);
  });
  it('dây sáng hồi máu và đốt quái cắt ngang', () => {
    const t = setup(['healer', 'warrior']), [h, w] = t.players;
    t.place(h, 0, 0); t.place(w, 0, 8); w.hp = 50;
    const f = t.foe('brute', 0, 4);
    t.hold(h, BTN.B, 1.2, { x: 0, z: 8 });
    expect(h.tie).toBe(w.id);
    expect(w.hp).toBeGreaterThan(55);
    expect(f.hp).toBeLessThan(f.mhp);
    t.press(h, 0);
    expect(h.tie).toBe(0);
  });
  it('suối lành hồi máu và làm quái ướt', () => {
    const t = setup(['healer']), [h] = t.players, f = t.foe('brute', 1, 0);
    h.hp = 30;
    t.press(h, BTN.Q, { x: 0, z: 0.5 }); t.run(1);
    expect(h.hp).toBeGreaterThan(35);
    expect(f.wet).toBeGreaterThan(t.g.now);
  });
  it('bình minh dựng người gục, hồi máu, ngắt đòn', () => {
    const t = setup(['healer', 'warrior']), [h, w] = t.players;
    t.g.hurtPlayer(w, 999);
    const f = t.foe('minion', 0, 4);
    let landed = false;
    t.g.tele({ kind: 'danger', shape: { k: 'circle', r: 2 }, x: 0, z: 0, delay: 2, dmg: 10, foe: f, then: () => { landed = true; } });
    t.press(h, BTN.R);
    expect(w.life).toBe('up');
    expect(w.hp).toBeGreaterThan(w.mhp * DOWN.reviveHp);
    t.run(2.5);
    expect(landed).toBe(false);
  });
  it('mức Khó: đi nhóm thì cả bốn chiêu hồi ít hơn mức Vừa, ba chiêu hồi thật vẫn còn ít nhất một nửa; đi một mình thì như nhau', () => {
    /** máu hồi được của từng chiêu, lần lượt tia, dây, suối, chọc giận Zeus */
    const healed = (level: 1 | 2, mates: 0 | 1 | 3) => [BTN.A, BTN.B, BTN.Q, BTN.R].map((b) => {
      const t = setup(['healer', ...(['warrior', 'mage', 'archer'] as const).slice(0, mates)], { level }), [h] = t.players;
      t.players.forEach((p, i) => { t.place(p, i * 1.5, 0); p.hp = 10; });
      t.foe('brute', 0, 6);
      if (b === BTN.B) t.hold(h, b, 1.2, { x: 2, z: 0 }); else { t.press(h, b, b === BTN.Q ? { x: 0, z: 0.5 } : undefined); t.run(0.9); }
      return h.stats.heal;
    });
    const alone = healed(1, 0);
    // dây cần có bạn để nối
    expect(alone.map((n) => n > 0)).toEqual([true, false, true, true]);
    expect(healed(2, 0)).toEqual(alone);
    for (const mates of [1, 3] as const) {
      const normal = healed(1, mates), hard = healed(2, mates).map((n, i) => n / normal[i]);
      for (const k of hard) { expect(k).toBeGreaterThan(0); expect(k).toBeLessThan(0.9); }
      for (const k of hard.slice(1)) expect(k).toBeGreaterThanOrEqual(0.499);
    }
  });
});

describe('cung thủ', () => {
  it('tên bay, dừng ở tường', () => {
    const t = setup(['archer'], { walls: [{ x: 0, z: 5, hx: 3, hz: 0.3, r: 0 }] }), [a] = t.players;
    const near = t.foe('brute', 0, 3.5), far = t.foe('brute', 0, 8);
    t.press(a, BTN.A); t.run(1);
    expect(near.mhp - near.hp).toBeCloseTo(dmg('archer', 'a'));
    t.g.foes.delete(near.id);
    t.press(a, BTN.A); t.run(1);
    expect(far.hp).toBe(far.mhp);
  });
  it('tên trúng cần gạt thì gọi struck', () => {
    const t = setup(['archer'], { objs: [{ kind: 'lever', x: 0, z: 10 }] }), [a] = t.players;
    t.press(a, BTN.A); t.run(1);
    expect(t.part.struck_).toEqual([0]);
  });
  it('vò dầu làm quái dính dầu', () => {
    const t = setup(['odysseus']), [a] = t.players, f = t.foe('brute', 0, 6);
    t.press(a, BTN.B, { x: 0, z: 6 }); t.run(0.1);
    expect(f.oiled).toBeGreaterThan(t.g.now);
  });
  it('đánh dấu và mưa tên', () => {
    const t = setup(['archer']), [a] = t.players, f = t.foe('brute', 0, 8);
    t.press(a, BTN.Q, { x: 0, z: 8 });
    expect(f.markBy).toBe(a.id);
    expect(f.mhp - f.hp).toBeCloseTo(dmg('archer', 'q'));
    f.mark = 0;
    const hp = f.hp;
    t.press(a, BTN.R, { x: 0, z: 8 }); t.run(3.2);
    expect(hp - f.hp).toBeCloseTo(dmg('archer', 'r') * 6);
    expect(t.g.zones).toEqual([]);
  });
});

it('bù trễ: trúng vị trí quái lúc người chơi nhìn thấy', () => {
  const t = setup(['warrior']), [w] = t.players, f = t.foe('brute', 0, 2);
  w.ping = 200;
  t.run(0.5);
  f.z = 12; // vừa nhảy đi
  t.press(w, BTN.A);
  expect(f.hp).toBeLessThan(f.mhp);
  const hp = f.hp;
  t.run(0.6); t.press(w, BTN.A);
  expect(f.hp).toBe(hp);
});

it('gửi input dồn không chạy nhanh hơn', () => {
  const t = setup(['warrior']), [w] = t.players;
  for (let q = 1; q <= 600; q += 20) {
    t.room.handle(w, { t: 'in', i: Array.from({ length: 20 }, (_, k) => ({ q: q + k, mx: 0, mz: 1, yaw: 0, b: 0, ax: 0, az: 0 })) });
    t.tick(2);
  }
  expect(w.m.z).toBeLessThan(5.6 * (60 / 60) + 0.5);
});

describe('tuyệt chiêu thành cảnh', () => {
  it('Achilles: hào chữ nhật trước mặt làm chậm khi còn đứng trong, không gây sát thương, 4 giây', () => {
    const t = setup(['warrior']), [w] = t.players;
    t.place(w, 0, 0, 0);
    t.press(w, BTN.R);
    const inside = t.foe('brute', 0, 5), beside = t.foe('brute', 1.2, 3), behind = t.foe('brute', 0, -3), past = t.foe('brute', 0, 7);
    t.tick(2);
    expect(inside.chill).toBeGreaterThan(t.g.now);
    expect([beside.chill, behind.chill, past.chill]).toEqual([0, 0, 0]);
    expect(inside.hp).toBe(inside.mhp);
    inside.x = 3; t.tick(3);
    expect(inside.chill).toBeLessThanOrEqual(t.g.now);
    inside.x = 0; t.run(ACHILLES.dur); t.tick(3);
    expect(inside.chill).toBeLessThanOrEqual(t.g.now);
  });
  it('Atalanta: mưa tên đuổi bốn con mang dấu ngoài vòng gần nhất; con trong vòng không bị cộng', () => {
    const t = setup(['archer']), [a] = t.players, at = { x: 0, z: 8 };
    const inner = t.foe('brute', 0, 8), marked = [6, 7, 8, 9, 10].map((x) => t.foe('brute', x, 8)), plain = t.foe('brute', -6, 8);
    for (const f of [inner, ...marked, plain]) f.hp = f.mhp = 500;
    for (const f of [inner, ...marked]) { f.mark = t.g.now + 10; f.markBy = a.id; }
    t.press(a, BTN.R, at); t.run(3.2);
    const d = dmg('archer', 'r');
    expect(500 - inner.hp).toBeCloseTo(d * 6);
    expect(marked.map((f) => Math.round(500 - f.hp))).toEqual([ATALANTA.dmg * 6, ATALANTA.dmg * 6, ATALANTA.dmg * 6, ATALANTA.dmg * 6, 0]);
    expect(plain.hp).toBe(500);
  });
});
