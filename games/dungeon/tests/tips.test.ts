import { describe, expect, it } from 'vitest';
import { bedOf, BEDS, endBedOf } from '../client/src/audio/bed.ts';
import { render } from '../client/src/audio/synth.ts';
import { COMMON, FALLEN, OF_FLOOR, tipFor } from '../client/src/tips.ts';
import { CHAPTER_IDS, CHAPTERS, type ChapterId } from '../shared/chapters.ts';

/** mọi mẹo có thể hiện ở tầng này: quét đều cả hai lần rút số */
const seen = (ch: ChapterId, n: number, solo = false): Set<string> => {
  const out = new Set<string>();
  for (let a = 0; a < 40; a++) for (let b = 0; b < 40; b++) { const r = [a / 40, b / 40]; out.add(tipFor(ch, n, solo, () => r.shift() ?? 0)); }
  return out;
};
const floors = CHAPTER_IDS.flatMap((ch) => CHAPTERS[ch].floors.map((f, i) => ({ ch, n: i + 1, look: f.look })));

describe('mẹo màn tải', () => {
  it('mẹo riêng của chương này không hiện ở chương khác, mẹo chung chương nào cũng có', () => {
    for (const { ch, n } of floors) {
      const got = seen(ch, n);
      for (const t of COMMON) expect(got.has(t), `${ch}:${n} thiếu "${t}"`).toBe(true);
      for (const o of floors) if (o.ch !== ch) for (const t of OF_FLOOR[o.look] ?? []) expect(got.has(t), `${ch}:${n} lạc "${t}"`).toBe(false);
    }
  });
  it('đi một mình thì không nghe chuyện đồng đội tới cứu, đi nhóm thì không nghe chuyện tự đứng dậy', () => {
    for (const { ch, n } of floors) for (const solo of [true, false]) { const got = seen(ch, n, solo); expect([got.has(FALLEN.solo), got.has(FALLEN.team)], `${ch}:${n}`).toEqual([solo, !solo]); }
  });
  it('tầng chưa tới thì chưa hé mẹo; mẹo của tầng sắp vào hiện nhiều nhất', () => {
    for (const { ch, n, look } of floors) {
      for (const o of floors) if (o.ch === ch && o.n > n) for (const t of OF_FLOOR[o.look] ?? []) expect(seen(ch, n).has(t)).toBe(false);
      const own = OF_FLOOR[look] ?? [];
      if (own.length < 2) continue;
      let hit = 0; for (let i = 0; i < 400; i++) { const r = [i / 400, (i * 0.618) % 1]; if (own.includes(tipFor(ch, n, false, () => r.shift()!))) hit++; }
      expect(hit / 400).toBeGreaterThan(0.7);
    }
  });
  it('tầng nào của chương 3, 4 cũng có ít nhất hai mẹo riêng, mỗi mẹo đọc kịp', () => {
    for (const { look } of floors.filter((f) => f.ch > 2)) expect(OF_FLOOR[look]?.length, look).toBeGreaterThanOrEqual(2);
    for (const t of Object.values(OF_FLOOR).flat()) expect(t!.length, t).toBeLessThanOrEqual(100);
  });
});

describe('tiếng nền chương 3, 4', () => {
  it('tầng nào cũng có tiếng riêng, hai chương đầu thì không; cọp chết thì im chim, tạnh mưa thì thôi mưa', () => {
    for (const { ch, look } of floors) expect(!!bedOf(look, false, false), look).toBe(ch > 2);
    expect(['grove', 'river', 'village'].map((l) => bedOf(l as never, false, false))).toEqual(['dawn', 'river', 'rain']);
    expect([bedOf('grove', true, false), bedOf('village', false, true), bedOf('village', true, true)]).toEqual(['hush', 'dawn', 'hush']);
    expect(BEDS.hush.calls).toEqual([]);
  });
  it('chương 4 mỗi tầng một tiếng, số phận con cọp không làm đổi; màn kết không mượn tiếng mưa của chương 3', () => {
    const beds = CHAPTERS[4].floors.map((f) => bedOf(f.look, false, false));
    expect(new Set(beds).size).toBe(3);
    expect(CHAPTERS[4].floors.map((f) => bedOf(f.look, true, true))).toEqual(beds);
    expect([endBedOf(3, true, false), endBedOf(3, true, true), endBedOf(3, false, false)]).toEqual(['dawn', 'hush', 'rain']);
    for (const slain of [true, false]) { expect(endBedOf(4, true, slain)).toBe('lake'); expect(endBedOf(4, false, slain)).toBe('den'); }
  });
  it('mọi tiếng kêu phát được và không vỡ', () => {
    for (const b of Object.values(BEDS)) for (const c of b.calls) for (const v of c.voices) {
      const peak = render(v, 44100).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.03); expect(peak).toBeLessThan(0.95);
    }
  });
});
