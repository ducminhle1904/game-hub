// Vũng trăng vẽ sẵn: lúc xuống tầng, tầng mới dựng xong rồi tầng cũ mới bị bỏ. Bỏ nhầm thì cả tầng mới mất trăng mà không báo lỗi gì.
import { expect, it } from 'vitest';
import { addMoon, dropMoon, MOON, type MoonFloor } from '../client/src/render/moon.ts';

const floor = (x: number, base: number): MoonFloor => ({ shafts: [{ x, z: 4, w: 0.8 }], lx: -3.7, lz: 1, base, pool: 3, bars: 1 });
/** độ sáng 0..255 của ảnh tại một chỗ trên sàn */
const at = (x: number, z: number) => {
  const { data, width } = MOON.tMoon.value.image as { data: Uint8Array; width: number }, b = MOON.uMoonBox.value;
  return data[Math.floor((z - b.y) * b.w * (data.length / width)) * width + Math.floor((x - b.x) * b.z * width)];
};

it('sáng ở chân luồng, tắt hẳn ở mép ảnh', () => {
  const f = floor(10, 0.5); addMoon(f);
  const { data, width } = MOON.tMoon.value.image as { data: Uint8Array; width: number };
  expect(at(10.3, 4.3)).toBeGreaterThan(90);
  expect(Math.max(...data.subarray(0, width), ...data.subarray(data.length - width))).toBe(0);
  dropMoon(f);
});
it('bỏ tầng cũ không động tới trăng của tầng mới; bỏ hết thì trăng đều trở lại', () => {
  const a = floor(0, 0.5), b = floor(50, 0.6);
  addMoon(a); addMoon(b); const now = MOON.tMoon.value;
  dropMoon(a);
  expect(MOON.tMoon.value).toBe(now); expect(MOON.uMoonK.value.x).toBe(0.6);
  dropMoon(b);
  expect(MOON.uMoonK.value.toArray()).toEqual([1, 0]);
});
