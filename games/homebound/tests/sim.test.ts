import { describe, expect, it } from 'vitest';
import { play } from '../tools/bots.ts';

// Phòng, hạt giống và bot đều tất định. Mỗi hành trình 25 tới 35 phút trong game, 20 tới 30 giây máy.
describe('bot chơi trọn hành trình', () => {
  it.each([[1, 4], [2, 4]])('%i người, hạt %i: tàu nổ, dựng đủ, bay khỏi Rêu', (size, seed) => {
    const r = play(size, seed, 60);
    expect(r.stuck).toBe('');
    expect(r.done).toBe(true);
    expect(Object.keys(r.marks)).toEqual(expect.arrayContaining(['rơi', 'bàn', 'lõi', 'vườn', 'khoan', 'buồng lái', 'động cơ', 'pin', 'khung', 'nhiên liệu', 'bay']));
    expect(r.final).toBeGreaterThanOrEqual(79.9);
  }, 120_000);
});
