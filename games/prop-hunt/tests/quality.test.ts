import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { createJuice } from '@hub/core/juice.ts';
import { MOMENTS } from '../client/src/feel.ts';
import { autoFrom, firstQuality, upgradePrefs } from '../client/src/ui/quality.ts';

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
  it('tắt thì không rung; giảm chuyển động mà vẫn bật thì còn 30%', () => {
    const run = (amount: number, calm: boolean) => {
      let got = 0;
      const pipe = { shaker: { shake: (a: number) => { got = a; }, kick() {}, punch() {} }, flare: { burst() {}, wave() {} } };
      createJuice({ pipe: pipe as never, camera: new PerspectiveCamera(), moments: MOMENTS, ear: () => ({ x: 0, z: 0 }), amount: () => amount, calm: () => calm }).fire('hurt');
      return got;
    };
    const full = MOMENTS.hurt.shake[0];
    expect([run(0, false), run(1, false), run(1, true)]).toEqual([0, full, expect.closeTo(full * 0.3)]);
  });
});
