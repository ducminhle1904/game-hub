import { describe, expect, it } from 'vitest';
import { EARLY, Early, keepFor, tapsB } from '../client/src/early.ts';
import { CLASS_IDS, DT } from '../shared/config.ts';

/** bấm Q lúc 0, chiêu hồi xong lúc `at`: các thời điểm chiêu ra */
const run = (e: Early, at: number, sec = 1) => { const out: number[] = []; for (let t = 0; t < sec; t += DT) if (e.take(t, () => t >= at)) out.push(t); return out; };

describe('nhớ cú bấm chiêu', () => {
  it('sẵn sàng thì ra ngay, sớm 100 ms thì chờ rồi ra đúng một lần, sớm 300 ms thì bỏ', () => {
    for (const [at, times] of [[0, 1], [0.1, 1], [0.3, 0]]) {
      const e = new Early(); e.press('q', 0);
      const out = run(e, at);
      expect([at, out.length]).toEqual([at, times]);
      if (times) expect(out[0] - at).toBeLessThan(DT + 1e-9);
      expect(e.waiting).toBe(false);
    }
  });
  it('khung hình đứng lâu ngay sau cú bấm vẫn không mất chiêu đã sẵn sàng', () => {
    const e = new Early(); e.press('r', 0);
    expect(e.take(EARLY * 3, () => true)).toBe('r');
  });
  it('chuột phải: chỉ Pháp sư và Cung thủ nhớ; đổi nguyên tố nhớ qua cả lượt hồi, Táo vàng như Q', () => {
    expect(CLASS_IDS.filter(tapsB)).toEqual(['mage', 'archer', 'heracles', 'perseus', 'odysseus', 'circe']);
    for (const [cls, at, times] of [['mage', 0.3 + DT, 1], ['archer', 0.1, 1], ['archer', 0.3, 0]] as const) {
      const e = new Early(); e.press('b', 0, keepFor(cls, 'b'));
      expect([cls, at, run(e, at).length]).toEqual([cls, at, times]);
    }
  });
  it('bấm cả hai thì mỗi bước một chiêu, xoá thì không ra nữa', () => {
    const e = new Early(); e.press('q', 0); e.press('r', 0);
    expect([e.take(0, () => true), e.take(DT, () => true), e.take(2 * DT, () => true)]).toEqual(['r', 'q', null]);
    e.press('q', 1); e.clear();
    expect(e.take(1, () => true)).toBe(null);
  });
});
