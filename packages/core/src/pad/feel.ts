// Phản hồi khi bấm: rung; máy không rung được (iOS) thì tiếng trầm ngắn và báo false để giao diện chớp viền.
import { resumeAudio } from '../audio/unlock.ts';

const PATTERNS = { tick: [8], tap: [14], hit: [35], heavy: [60, 30, 90], ready: [12, 40, 12] };
export type Buzz = keyof typeof PATTERNS;

export function createFeel() {
  let ctx: AudioContext | null = null;
  return {
    /** gọi trong một cú chạm */
    unlock(): void {
      try { ctx ??= new AudioContext(); resumeAudio(ctx); } catch { /* không có WebAudio */ }
    },
    buzz(kind: Buzz): boolean {
      const pattern = PATTERNS[kind];
      try {
        if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return true; }
        if (!ctx) return false;
        let t = ctx.currentTime;
        pattern.forEach((ms, i) => {
          if (i % 2 === 0) { // phần tử lẻ là khoảng nghỉ
            const o = ctx!.createOscillator(), g = ctx!.createGain(), len = Math.max(0.03, ms / 1000);
            o.frequency.value = 90;
            g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
            o.connect(g).connect(ctx!.destination);
            o.start(t); o.stop(t + len);
          }
          t += ms / 1000;
        });
      } catch { /* trình duyệt từ chối */ }
      return false;
    },
  };
}
