import { describe, expect, it, vi } from 'vitest';
import { pickPower } from '../src/render/ios.ts';
import { MIRROR_GLSL } from '../src/render/mirror.ts';
import * as S from '../src/render/shaders.ts';

describe('kiểu context', () => {
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/27.2 Safari/604.1';
  it('iOS: kiểu mạnh đã hỏng thì dùng default, còn sống thì giữ', () => {
    expect(pickPower(IOS, () => false)).toBe('default');
    expect(pickPower(IOS, () => true)).toBe('high-performance');
  });
  it('máy khác không thử gì', () => {
    const alive = vi.fn(() => false);
    expect(pickPower('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15', alive)).toBe('high-performance');
    expect(alive).not.toHaveBeenCalled();
  });
});

// GPU iPhone sập khi shader đọc mảng uniform bằng chỉ số tính lúc chạy (issue #35). Không khai mảng nào thì không thể phạm: đèn của `AIR`, `AO` là từng uniform riêng.
describe('shader hậu kỳ', () => {
  it.each(Object.entries({ ...S, AIR: S.AIR(8, true, true), FINAL: S.FINAL(''), MIRROR_GLSL }))('%s không có mảng uniform', (_, src) => {
    expect(src).toMatch(/uniform /);
    expect(src).not.toMatch(/uniform[^;]*\[/);
  });
});
