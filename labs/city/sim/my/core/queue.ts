// Hàng đợi ưu tiên: đống nhị phân trên mảng số. Việc tới hạn cùng giây thì ai xếp trước chạy trước.
// Mỗi việc là (lúc, loại, a, b), không phải hàm, nên lưu được.
import type { QueueData } from './types.ts';
export const newQueue = (): QueueData => ({ t: [], n: [], k: [], a: [], b: [], seq: 0 });
const less = (q: QueueData, i: number, j: number) => q.t[i] < q.t[j] || (q.t[i] === q.t[j] && q.n[i] < q.n[j]);
const swap = (q: QueueData, i: number, j: number) => {
  let x = q.t[i]; q.t[i] = q.t[j]; q.t[j] = x; x = q.n[i]; q.n[i] = q.n[j]; q.n[j] = x; x = q.k[i]; q.k[i] = q.k[j]; q.k[j] = x;
  x = q.a[i]; q.a[i] = q.a[j]; q.a[j] = x; x = q.b[i]; q.b[i] = q.b[j]; q.b[j] = x;
};
export const push = (q: QueueData, t: number, k: number, a: number, b: number): void => {
  let i = q.t.length;
  q.t.push(t); q.n.push(q.seq++); q.k.push(k); q.a.push(a); q.b.push(b);
  while (i > 0) { const p = (i - 1) >> 1; if (!less(q, i, p)) break; swap(q, i, p); i = p; }
};
export interface Job { t: number; k: number; a: number; b: number }
/** lấy việc sớm nhất ra `out` (dùng lại một vật cho đỡ rác) */
export const pop = (q: QueueData, out: Job): void => {
  out.t = q.t[0]; out.k = q.k[0]; out.a = q.a[0]; out.b = q.b[0];
  const n = q.t.length - 1;
  swap(q, 0, n); q.t.pop(); q.n.pop(); q.k.pop(); q.a.pop(); q.b.pop();
  for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < n && less(q, l, m)) m = l; if (r < n && less(q, r, m)) m = r; if (m === i) break; swap(q, i, m); i = m; }
};
