// Người chơi rê chuột để kéo hay ghìm cá: nhận ra để nhắc. Thuần.
import type { Hands } from '../ui/cue.ts';

const FAR = 150 /* px */, WINDOW = 1 /* s */, COOL = 6 /* s */;

export function createNudge() {
  let px = 0, age = 0, cool = 0;
  return {
    tick(dt: number): void { cool -= dt; if ((age += dt) > WINDOW) { age = 0; px = 0; } },
    /**
     * Chuột vừa đi dx px; khác null = tới lúc nhắc, về nút chuột hay phím ghìm. `down` = đang giữ chuột trái,
     * `steer` = đang ghìm về đâu (âm = trái). Cả hai cùng đúng thì nhắc nút chuột trước.
     */
    move(dx: number, h: Readonly<Hands>, down: boolean, steer: number): 'mouse' | 'side' | null {
      const what = !down && h.hand !== 'free' ? 'mouse' : h.side && !h.soon && Math.sign(steer) !== h.side ? 'side' : null;
      if (!what || cool > 0) { px = 0; return null; }
      if (!px) age = 0;
      px += Math.abs(dx);
      if (px < FAR) return null;
      px = 0; cool = COOL; return what;
    },
    /** bấm chuột thì đếm lại từ đầu */
    reset(): void { px = 0; },
  };
}
