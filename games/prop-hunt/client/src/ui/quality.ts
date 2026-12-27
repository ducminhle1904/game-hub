// Mức đồ hoạ lúc đầu và khi đọc tuỳ chọn đã lưu.
import type { Prefs, Quality } from '../contracts.ts';

/** Người chơi mới: Tự động, máy cảm ứng bắt đầu ở Vừa, máy tính ở Cao. */
export const firstQuality = (touch: boolean): Pick<Prefs, 'quality' | 'auto'> => ({ quality: touch ? 'medium' : 'high', auto: true });
/** Tuỳ chọn lưu từ trước khi có Tự động: giữ nguyên mức đã lưu. */
export const upgradePrefs = (p: Partial<Prefs>): Partial<Prefs> => (p.quality && p.auto === undefined ? { ...p, auto: false } : p);
/** Chuyển sang Tự động từ mức đang dùng: Tự động không dùng tới Cực cao. */
export const autoFrom = (q: Quality): Quality => (q === 'ultra' ? 'high' : q);

/** Chỗ lọc duy nhất của rung màn hình: tắt hẳn theo cài đặt; máy bật giảm chuyển động mà vẫn để rung thì còn 30%. */
export const shakeAmp = (a: number, on: boolean, reduced: boolean): number => (on && a > 0.02 ? a * (reduced ? 0.3 : 1) : 0);
