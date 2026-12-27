// Người chơi rê chuột để kéo cá trong khi không giữ nút: nhận ra để nhắc. Thuần.
import type { Hand } from '../ui/cue.ts';

const FAR = 150 /* px */, WINDOW = 1 /* s */, COOL = 6 /* s */;

export function createNudge() {
  let px = 0, age = 0, cool = 0;
  return {
    tick(dt: number): void { cool -= dt; if ((age += dt) > WINDOW) { age = 0; px = 0; } },
    /** Chuột vừa đi dx px; true = tới lúc nhắc. `down` = đang giữ chuột trái. */
    move(dx: number, hand: Hand, down: boolean): boolean {
      if (down || hand === 'free' || cool > 0) { px = 0; return false; }
      if (!px) age = 0;
      px += Math.abs(dx);
      if (px < FAR) return false;
      px = 0; cool = COOL; return true;
    },
    /** bấm chuột thì đếm lại từ đầu */
    reset(): void { px = 0; },
  };
}
