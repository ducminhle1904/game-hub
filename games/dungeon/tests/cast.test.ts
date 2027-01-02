import { describe, expect, it } from 'vitest';
import { buildFloor } from '../shared/floors/index.ts';
import { foesOf, HOME, menuCast, needsKit, propsFor, roomCast } from '../client/src/render/cast.ts';

describe('tướng phải tải', () => {
  it('menu chỉ cần bốn tướng, tướng chọn lần trước được ngồi một chỗ', () => {
    for (const last of [null, 'mage', 'không có']) expect(menuCast(last)).toEqual([...HOME]);
    const m = menuCast('medusa');
    expect(m).toHaveLength(4);
    expect(m[0]).toBe('medusa');
    expect(m).not.toContain('warrior');
  });
  it('trận chỉ cần tướng có trong phòng, không trùng', () => {
    expect(roomCast([{ cls: 'medusa' }, { cls: 'mage' }, { cls: 'medusa' }])).toEqual(['medusa', 'mage']);
  });
  it('đồ chiêu chỉ kéo theo khi phòng có tướng đó, không trùng', () => {
    expect(propsFor(['warrior', 'medusa'])).toEqual([]);
    expect(propsFor(['circe', 'odysseus', 'circe'])).toEqual(['circe_beasts', 'odysseus_props']);
  });
});

describe('kit.glb', () => {
  // sảnh hỏi bằng một hạt bất kỳ trước khi lượt có hạt thật: câu trả lời không được tuỳ hạt hay số người
  it('tầng đầu của hai chương hầm cần, của hai chương rừng không cần, hạt nào cũng vậy', () => {
    for (const [ch, need] of [[1, true], [2, true], [3, false], [4, false]] as const)
      for (let seed = 1; seed <= 10; seed++) for (const size of [1, 4]) expect(needsKit(buildFloor(1, seed, size, ch)), `chương ${ch} hạt ${seed} cỡ ${size}`).toBe(need);
  });
  it('tầng rừng có lát sàn đá hoặc tường nứt thì vẫn phải nạp', () => {
    const f = buildFloor(1, 1, 1, 3);
    expect(needsKit({ ...f, floor: buildFloor(1, 1, 1, 1).floor })).toBe(true);
    expect(needsKit({ ...f, objs: [{ ...f.objs[0], kind: 'crack' }] })).toBe(true);
  });
});

describe('quái phải tải', () => {
  const every = (ch: 1 | 2 | 3 | 4, n: number, seed: number) => { const f = buildFloor(n, seed, 1, ch), cut = foesOf(f, true), whole = foesOf(f, false); return { f, cut, whole }; };
  it('chương 3 chỉ chờ quái của hai đợt đầu, Hang Cáo của một đợt; phần hoãn cộng lại vẫn đủ cả tầng', () => {
    for (const [ch, n] of [[3, 1], [3, 2], [3, 3], [4, 3]] as const) for (let seed = 1; seed <= 20; seed++) {
      const { f, cut, whole } = every(ch, n, seed), first = f.rooms.find((r) => r.waves?.length)!;
      for (const k of first.waves!.slice(0, ch === 4 ? 1 : 2).flatMap((w) => Object.keys(w))) expect(cut.now, `chương ${ch} tầng ${n} thiếu ${k}`).toContain(k);
      expect(cut.later.length).toBeGreaterThan(0);
      expect([...cut.now, ...cut.later].sort()).toEqual([...whole.now].sort());
      const boss = f.rooms.find((r) => r.boss)?.boss; if (boss) expect(whole.now).toContain(boss);
    }
  });
  it('tầng Mộc Tinh: thân và rễ cái có ngay, cọp tải kịp dù nó không nằm trong đợt quái nào', () => {
    const { cut, whole } = every(3, 3, 5);
    for (const k of ['treant', 'root'] as const) expect(cut.now).toContain(k);
    expect(cut.later).toContain('tiger'); expect(whole.now).toContain('tiger');
  });
  it('vào lại giữa tầng và hai chương cũ thì tải đủ ngay', () => {
    for (const n of [1, 2, 3]) { expect(every(3, n, 5).whole.later).toEqual([]); for (const ch of [1, 2] as const) expect(every(ch, n, 5).cut.later).toEqual([]); }
  });
});
