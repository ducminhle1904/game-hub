// Bot dùng bộ chiêu mới có nghĩa: công cụ đo cân bằng dựa vào bot nên bot dùng sai là số đo sai.
import { describe, expect, it } from 'vitest';
import { ACT, BTN } from '../shared/types.ts';
import type { ClassId, EnemyKind } from '../shared/types.ts';
import { Bot } from '../server/bots.ts';
import { arena } from './arena.ts';

function field(classes: ClassId[]) {
  const a = arena(classes), bot = new Bot(a.g, a.players[0]), room = a.g.floor.rooms[0];
  // nghĩ một lượt ngoài trận để bot dựng lối đi
  bot.think();
  a.g.active = room;
  const foe = (x: number, z: number, kind: EnemyKind = 'minion') => { const f = a.g.spawn(kind, x, z, 0); f.spawn = 0; return f; };
  /** một lượt nghĩ phần đánh; trả về nút bấm */
  const fight = () => { bot.out.b = bot.out.mx = bot.out.mz = 0; bot.fight(room); return bot.out.b; };
  return { ...a, bot, foe, fight };
}

describe('bot dùng chiêu mới', () => {
  it('Heracles gánh trời khi đồng đội trong vòm sắp ăn đòn, bình thường thì không', () => {
    const t = field(['heracles', 'mage']), [h, ally] = t.players, f = t.foe(0, 5);
    t.place(ally, 0, 3);
    h.cd.q = h.cd.b = 1e9;
    expect(t.fight() & BTN.R).toBeFalsy();
    f.ai.state = 'wind'; f.ai.target = ally.id; f.act = ACT.WINDUP;
    expect(t.fight() & BTN.R).toBeTruthy();
  });
  it('Heracles Chẻ Núi khi hai con thẳng hàng, một con lẻ thì không', () => {
    const t = field(['heracles']), [h] = t.players;
    h.cd.r = h.cd.b = 1e9;
    t.foe(0, 5);
    expect(t.fight() & BTN.Q).toBeFalsy();
    t.foe(0, 7.5);
    expect(t.fight() & BTN.Q).toBeTruthy();
    expect(Math.abs(t.bot.out.ax)).toBeLessThan(0.6);
  });
  it('Medusa dành nhịp ba cho con dính nọc, không đổi sang hàng đông hơn', () => {
    const t = field(['medusa']), [m] = t.players, f = t.foe(1.8, 0), row = [t.foe(0, 2.2), t.foe(0, 3.5)];
    m.cd.q = m.cd.r = 1e9;
    m.combo = 1; m.comboAt = t.g.now;
    // vừa hoá đá hụt: bot khỏi đứng nhìn, chỉ còn chuyện đâm
    for (const x of [f, ...row]) x.stone = t.g.now + 0.3;
    f.venom = t.g.now + 3;
    expect(t.fight() & BTN.A).toBeTruthy();
    // bot nhắm lệch tay chút ít
    expect(Math.hypot(t.bot.out.ax - f.x, t.bot.out.az - f.z)).toBeLessThan(0.6);
    f.venom = 0;
    t.fight();
    expect(Math.abs(t.bot.out.ax)).toBeLessThan(0.6);
  });
  it('Orpheus đánh nốt vào con bị trói dù có con gần hơn', () => {
    const t = field(['orpheus']), [o] = t.players;
    t.foe(0, 7);
    const tied = t.foe(6, 6);
    o.cd.q = o.cd.r = 1e9;
    tied.bound = t.g.now + 3;
    expect(t.fight() & BTN.A).toBeTruthy();
    // bot nhắm lệch tay chút ít
    expect(Math.hypot(t.bot.out.ax - tied.x, t.bot.out.az - tied.z)).toBeLessThan(0.6);
  });
});
