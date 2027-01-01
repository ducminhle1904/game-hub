// Kho mốc của dòng thời gian, chạy trong Worker của lõi. Mỗi mốc là một bản chụp cả thành phố lúc 12 giờ trưa (trưa để kéo qua nhiều mốc thì ánh sáng đứng yên).
// Lúc mở trang không chụp gì để mở cho nhanh. Sau đó `dig` dựng lại quá khứ ở nền bằng một thế giới thứ hai sinh từ cùng seed: lõi tất định nên ra đúng quá khứ ấy.
import { pack, unpack } from '../../../sim/core/save.ts';
import { run } from '../../../sim/core/sim.ts';
import type { Plan } from '../../../sim/core/plan.ts';
import { DAY, HOUR, YEAR, type World } from '../../../sim/core/types.ts';

const NOON = 12 * HOUR;
/** một ngôi nhà trên dãy phố là bao lâu: thành phố càng nhiều tuổi thì càng dài, để dãy phố luôn chừng 24 tới 30 nhà */
export const spanOf = (now: number): number => (now <= 30 * DAY ? DAY : now <= 6 * YEAR ? YEAR / 4 : now <= 24 * YEAR ? YEAR : now <= 120 * YEAR ? 5 * YEAR : 10 * YEAR);
export const slots = (now: number): number[] => { const u = spanOf(now), a: number[] = []; for (let t = NOON; t <= now; t += u) a.push(t); return a; };
const through = async (b: BlobPart, s: CompressionStream | DecompressionStream): Promise<Blob> => new Response(new Blob([b]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).blob();

interface Mark { t: number; pop: number; data: string | Blob }
/** `plan`: kế hoạch đang dùng; `fresh`: thế giới mới tinh. Phải sinh trên kế hoạch lập mới, vì `create` ghi vào kế hoạch được đưa */
export function createHistory(plan: Plan, fresh: () => World) {
  let marks: Mark[] = [], deep: World | null = null;
  const at = (t: number): Mark | undefined => marks.find((m) => Math.abs(m.t - t) < 1);
  return {
    at, get size() { return marks.length; }, get bytes() { return marks.reduce((n, m) => n + (typeof m.data === 'string' ? m.data.length : m.data.size), 0); },
    /** mốc kế tiếp sau giờ này */ next: (t: number): number => { const u = spanOf(t); return NOON + Math.floor((t - NOON) / u + 1) * u; },
    keep(w: World): void { if (at(w.t)) return; const m: Mark = { t: w.t, pop: w.alive.length, data: pack(w) }; marks.push(m); marks.sort((a, b) => a.t - b.t); void through(m.data, new CompressionStream('gzip')).then((b) => { m.data = b; }); },
    /** dãy phố đổi sang đơn vị dài hơn thì bỏ bớt mốc ở giữa */ thin(now: number): void { const s = slots(now); marks = marks.filter((m) => s.some((t) => Math.abs(t - m.t) < 1)); },
    /** thế giới ở mốc gần nhất không muộn hơn `t`; người gọi tự chạy nốt phần còn thiếu */
    async wake(t: number): Promise<World> { const m = marks.findLast((x) => x.t <= t + 1); if (!m) return fresh(); return unpack(typeof m.data === 'string' ? m.data : await (await through(m.data, new DecompressionStream('gzip'))).text(), plan); },
    /** làm tiếp việc dựng lại quá khứ chừng `ms` mili giây; false là đã đủ mốc */
    async dig(now: number, ms: number): Promise<boolean> {
      const want = slots(now).find((t) => !at(t)); if (want === undefined) { deep = null; return false; }
      if (!deep || deep.t > want) { deep = await this.wake(want); return true; }
      for (const t0 = performance.now(); deep.t < want && performance.now() - t0 < ms; ) run(deep, Math.min(want, deep.t + 900)); if (deep.t >= want) this.keep(deep); return true;
    },
  };
}
export type History = ReturnType<typeof createHistory>;
