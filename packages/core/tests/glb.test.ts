import { describe, expect, it } from 'vitest';
import { joinBytes, readGlb } from '../src/assets/glb.ts';

const glb = (size: number) => { const b = new Uint8Array(size).map((_, i) => i); new DataView(b.buffer).setUint32(0, 0x46546c67, true); new DataView(b.buffer).setUint32(8, size, true); return b; };
const stream = (b: Uint8Array, cut: number) => new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < b.length; i += cut) c.enqueue(b.slice(i, i + cut)); c.close(); } });

describe('tiến độ tải GLB', () => {
  it.each([1, 5, 12, 1000])('cỡ thật lấy ở đầu file, dữ liệu nguyên vẹn (mẩu %i byte)', async (cut) => {
    const src = glb(300), seen: number[][] = [];
    expect(new Uint8Array(await readGlb(stream(src, cut), (...a) => seen.push(a)))).toEqual(src);
    expect(seen.at(-1)).toEqual([300, 300]);
    expect(seen.every(([, total]) => total === 300)).toBe(true);
  });
  it('tải thiếu hay không phải GLB thì báo lỗi để thử lại', async () => {
    await expect(readGlb(stream(glb(300).slice(0, 200), 50))).rejects.toThrow('thiếu');
    await expect(readGlb(stream(new Uint8Array(300), 50))).rejects.toThrow('GLB');
  });
  it('gộp nhiều file theo byte, không chạy lùi', () => {
    const seen: number[] = [], [a, b] = joinBytes(2, (k) => seen.push(k));
    a(50, 100); expect(seen).toEqual([]);
    b(0, 300); a(100, 100); b(300, 300);
    expect(seen).toEqual([50 / 400, 100 / 400, 1]);
  });
});
