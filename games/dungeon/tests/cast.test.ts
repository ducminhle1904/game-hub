import { describe, expect, it } from 'vitest';
import { HOME, menuCast, propsFor, roomCast } from '../client/src/render/cast.ts';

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
