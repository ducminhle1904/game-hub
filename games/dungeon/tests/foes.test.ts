import { describe, expect, it } from 'vitest';
import { DT } from '../shared/config.ts';
import { ACT } from '../shared/types.ts';
import type { EnemyKind } from '../shared/types.ts';
import { arena } from './arena.ts';

const KINDS: EnemyKind[] = ['minion', 'shooter', 'guard', 'caster', 'skull', 'brute'];
const of = <K extends string>(events: { k: string }[], k: K) => events.filter((e) => e.k === k) as any[];

describe('công bằng', () => {
  it.each(KINDS)('%s: né đúng thì không mất máu, báo trước từ 0,5 giây', (kind) => {
    const t = arena(), [p] = t.players;
    for (let i = 0; i < 3; i++) t.g.spawn(kind, -3 + i * 3, 6, 0);
    t.run(20, () => t.dodge(p));
    const teles = of(t.events, 'tele');
    expect(teles.length).toBeGreaterThan(0);
    for (const e of teles) expect(e.t1 - e.t0).toBeGreaterThanOrEqual(0.5);
    expect(of(t.events, 'hurt')).toEqual([]);
  });
  it.each(KINDS)('%s: đứng yên thì ăn đòn; 0,8 giây đầu chưa đánh', (kind) => {
    const t = arena(), [p] = t.players;
    t.g.spawn(kind, 0, 3, 0);
    t.run(0.75);
    expect(of(t.events, 'tele')).toEqual([]);
    t.run(8);
    expect(p.stats.taken).toBeGreaterThan(0);
  });
});

describe('cá tính', () => {
  it('lính xương: không quá 3 con cùng ra đòn, số còn lại lượn vòng ngoài', () => {
    const t = arena(), [p] = t.players;
    for (let i = 0; i < 9; i++) t.g.spawn('minion', Math.sin(i) * 9, Math.cos(i) * 9, 0);
    let most = 0;
    t.run(12, () => { p.hp = p.mhp; most = Math.max(most, [...t.g.foes.values()].filter((f) => f.ai.state === 'wind').length); });
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(3);
    const d = [...t.g.foes.values()].map((f) => Math.hypot(f.x - p.m.x, f.z - p.m.z)).sort((a, b) => a - b);
    expect(d[0]).toBeGreaterThan(0.8);
    expect(d[8]).toBeGreaterThan(2.8);
  });
  it('xương nỏ giữ khoảng cách', () => {
    const t = arena(), [p] = t.players, f = t.g.spawn('shooter', 0, 2.5, 0);
    t.run(4, () => { p.hp = p.mhp; });
    expect(Math.hypot(f.x - p.m.x, f.z - p.m.z)).toBeGreaterThan(5);
    expect(of(t.events, 'proj').length).toBeGreaterThan(0);
  });
  it('xương khiên chắn phía trước, đập xong hở', () => {
    const t = arena(), [p] = t.players, f = t.g.spawn('guard', 0, 8, 0);
    t.run(1.2);
    expect(f.block).toBe(true);
    expect(t.g.hurtFoe(f, { by: p, dmg: 10, from: p.m })).toBe(0);
    while (f.ai.state !== 'rec') { p.hp = p.mhp; t.tick(); }
    const yaw = f.yaw;
    t.place(p, f.x, f.z + 3);
    t.run(1);
    expect([f.block, f.yaw]).toEqual([false, yaw]);
  });
  it('xương phép dựng lại lính đã chết; đòn nặng ngắt được', () => {
    for (const cut of [false, true]) {
      const t = arena(), [p] = t.players, c = t.g.spawn('caster', 0, 9, 0), m = t.g.spawn('minion', 4, 4, 0);
      t.run(1, () => { p.hp = p.mhp; });
      t.g.hurtFoe(m, { by: p, dmg: 999 });
      let casting = false;
      for (let i = 0; i < 30 / DT && !casting; i++) { p.hp = p.mhp; t.tick(); casting = c.ai.state === 'revive'; }
      expect(casting).toBe(true);
      expect(c.act).toBe(ACT.CAST);
      if (cut) t.g.hurtFoe(c, { by: p, dmg: 1, heavy: true });
      t.run(2.3, () => { p.hp = p.mhp; });
      expect([...t.g.foes.values()].filter((f) => f.kind === 'minion')).toHaveLength(cut ? 0 : 1);
    }
  });
  it('đầu lâu nổ trúng cả quái; bị hất thì nổ ở chỗ mới', () => {
    const t = arena(), [p] = t.players, s = t.g.spawn('skull', 0, 1.4, 0);
    while (!t.g.teles.length) t.tick();
    s.kx = 0; s.kz = 40;
    const b = t.g.spawn('brute', 0, 9, 0);
    b.stun = t.clock.now + 99;
    t.run(2, () => { if (!s.dead) { b.x = s.x + 2; b.z = s.z; } });
    const boom = of(t.events, 'boom')[0];
    expect(boom.z).toBeGreaterThan(4);
    expect(b.hp).toBeLessThan(b.mhp);
    expect([s.dead, p.stats.taken]).toEqual([true, 0]);
  });
  it('đồ tể có ba đòn khác nhau và có thanh choáng', () => {
    const t = arena(), [p] = t.players, f = t.g.spawn('brute', 0, 9, 0), shapes = new Set<string>();
    t.run(30, () => { p.hp = p.mhp; for (const x of t.g.teles) shapes.add(x.o.shape.k); });
    expect([...shapes].sort()).toEqual(['circle', 'cone', 'line']);
    for (let i = 0; i < 9; i++) t.g.hurtFoe(f, { by: p, dmg: 1, heavy: true });
    expect(f.groggy).toBeGreaterThan(t.clock.now);
  });
  it('khiêu khích đổi mục tiêu; người gục bị bỏ qua', () => {
    const t = arena(['warrior', 'mage']), [a, b] = t.players, f = t.g.spawn('minion', 0, 10, 0);
    t.place(a, -8, 0); t.place(b, 3, 6);
    t.run(1);
    expect(f.ai.target).toBe(b.id);
    f.taunt = a.id; f.tauntUntil = t.clock.now + 2;
    t.run(1.5);
    expect(f.x).toBeLessThan(0.5);
    f.tauntUntil = 0; a.life = 'ghost'; t.place(a, f.x, f.z);
    t.run(0.5);
    expect(f.ai.target).toBe(b.id);
  });
});
