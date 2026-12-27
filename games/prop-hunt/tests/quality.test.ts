import { describe, expect, it } from 'vitest';
import { autoFrom, firstQuality, shakeAmp, upgradePrefs } from '../client/src/ui/quality.ts';

describe('đồ hoạ Tự động', () => {
  it('người mới: máy tính Cao, cảm ứng Vừa, đều Tự động', () => {
    expect(firstQuality(false)).toEqual({ quality: 'high', auto: true });
    expect(firstQuality(true)).toEqual({ quality: 'medium', auto: true });
  });
  it('mức lưu từ trước giữ nguyên, không tự đổi', () => {
    for (const touch of [false, true]) for (const quality of ['low', 'high', 'ultra'] as const) expect({ ...firstQuality(touch), ...upgradePrefs({ quality }) }).toEqual({ quality, auto: false });
    expect(upgradePrefs({ quality: 'low', auto: true })).toEqual({ quality: 'low', auto: true });
    expect({ ...firstQuality(true), ...upgradePrefs({}) }).toEqual({ quality: 'medium', auto: true });
  });
  it('Tự động không dùng tới Cực cao', () => { expect([autoFrom('ultra'), autoFrom('low')]).toEqual(['high', 'low']); });
});

describe('rung màn hình', () => {
  it('tắt thì không rung; máy giảm chuyển động mà vẫn bật thì còn 30%', () => {
    expect([shakeAmp(0.8, false, false), shakeAmp(0.8, true, false), shakeAmp(0.8, true, true), shakeAmp(0.01, true, false)]).toEqual([0, 0.8, expect.closeTo(0.24), 0]);
  });
});
