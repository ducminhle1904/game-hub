// Đọc luồng tải GLB kèm tiến độ. Không dùng Content-Length: máy chủ nén thì nó là cỡ đã nén (hoặc không có), còn luồng đọc ra byte đã giải nén.
// Đầu file GLB ghi sẵn cỡ của chính nó nên luôn biết tổng thật.

export type OnBytes = (loaded: number, total: number) => void;

export async function readGlb(body: ReadableStream<Uint8Array>, onBytes?: OnBytes): Promise<ArrayBuffer> {
  const reader = body.getReader(), head = new Uint8Array(12), view = new DataView(head.buffer);
  let out: Uint8Array<ArrayBuffer> | null = null, n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    let from = 0;
    if (!out) {
      from = Math.min(12 - n, value.length); head.set(value.subarray(0, from), n); n += from;
      if (n < 12) continue;
      if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Không phải file GLB');
      out = new Uint8Array(view.getUint32(8, true)); out.set(head);
    }
    const rest = value.subarray(from);
    if (n + rest.length > out.length) throw new Error('File GLB dài hơn cỡ ghi ở đầu file');
    out.set(rest, n); n += rest.length;
    onBytes?.(n, out.length);
  }
  if (!out || n < out.length) throw new Error('File GLB tải thiếu');
  return out.buffer;
}

/** Gộp tiến độ của `n` file thành một tỉ lệ 0..1 theo byte. Chưa biết đủ cỡ mọi file thì chưa báo, để thanh tải không chạy lùi. */
export function joinBytes(n: number, onProgress: (k: number) => void): OnBytes[] {
  const loaded = new Array<number>(n).fill(0), total = new Array<number>(n).fill(0), sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return total.map((_, i) => (l, t) => { loaded[i] = l; total[i] = t; if (total.every((v) => v > 0)) onProgress(sum(loaded) / sum(total)); });
}
