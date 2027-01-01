// Những chỗ bot từng đứng mãi không xong lượt: công cụ đo cân bằng dựa vào bot nên bot kẹt là số đo sai.
import { describe, expect, it } from 'vitest';
import { DOWN } from '../shared/config.ts';
import type { ClassId } from '../shared/types.ts';
import { Bot } from '../server/bots.ts';
import { arena } from './arena.ts';

function field(classes: ClassId[]) {
  const a = arena(classes), bots = a.players.map((p) => new Bot(a.g, p));
  // chốt phòng trước khi đặt quái, kẻo phòng trống được tính là xong
  a.g.active = a.g.floor.rooms[0];
  const run = (sec: number, stop: () => boolean, each?: () => void) => a.run(sec, () => { if (stop()) return; each?.(); bots.forEach((b, i) => { if (a.players[i].active) a.room.handle(a.players[i], { t: 'in', i: [b.think()] }); }); });
  return { ...a, bots, run };
}

describe('bot không đứng mãi', () => {
  it('Perseus còn một phần năm máu vẫn hạ được một lính xương', () => {
    const t = field(['perseus']), [p] = t.players, f = t.g.spawn('minion', 0, 6, 0);
    // máu không tụt thêm: chỉ xét chuyện bot có chịu đánh hay cứ tiến rồi lùi
    t.run(40, () => f.dead, () => { p.hp = p.mhp * 0.2; });
    expect(f.dead).toBe(true);
  });
  it('cứu mãi không xong thì quay ra dẹp quái', () => {
    const t = field(['warrior', 'archer']), [a, b] = t.players, f = t.g.spawn('shooter', 0, 9, 0);
    a.life = 'down'; a.hp = 0; a.downUntil = Infinity;
    // lần cứu nào cũng dở dang
    t.run(DOWN.bleed * 3, () => f.dead, () => { a.revive = 0; b.hp = b.mhp; });
    expect(f.dead).toBe(true);
  });
});
