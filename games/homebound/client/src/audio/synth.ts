// Tiếng tổng hợp sẵn thành mẫu. Mỗi tiếng là vài lớp: nốt trượt cao độ hoặc ồn lọc trầm, có đường bao.

/** lúc bắt đầu, dài, f0, f1 (ồn: hệ số lọc 0..1), to, dạng: 0 sin, 1 vuông, 2 ồn, tắt dần (0 = phồng rồi xẹp) */
type Layer = [at: number, dur: number, f0: number, f1: number, gain: number, wave: 0 | 1 | 2, decay: number];
const n = (at: number, dur: number, lp: number, g: number, decay: number): Layer => [at, dur, lp, lp, g, 2, decay];
const s = (at: number, dur: number, f0: number, f1: number, g: number, decay: number): Layer => [at, dur, f0, f1, g, 0, decay];
/** chuỗi nốt ngân */
const chime = (notes: number[], step: number, len = 0.5): Layer[] => notes.flatMap((f, i) => [s(i * step, len, f, f, 0.7, 6), s(i * step, len, f * 2.01, f * 2.01, 0.2, 10)]);

const RECIPES = {
  shot: [[0, 0.18, 1500, 180, 0.4, 1, 22], s(0, 0.18, 1500, 180, 0.6, 22), n(0, 0.06, 0.5, 1, 60)],
  foeTele: [s(0, 0.6, 220, 740, 1, -1), s(0, 0.6, 442, 1490, 0.35, -1)],
  foeDie: [s(0, 0.5, 610, 90, 1, 6), n(0, 0.5, 0.2, 1, 9)],
  creak: [s(0, 0.7, 62, 70, 1, 0), s(0, 0.7, 187, 208, 0.5, 0), s(0, 0.7, 335, 320, 0.3, 0)],
  dock: [s(0, 2.2, 55, 220, 1, 0.9), s(0, 2.2, 110, 440, 0.4, 1.2), ...chime([587, 880], 0).map(([, , a, b, g, w, d]): Layer => [1.4, 1, a, b, g, w, d / 2])],
  breath: [n(0, 1.3, 0.09, 1, 0)],
  drop: [s(0, 0.35, 150, 40, 1, 12), n(0, 0.3, 0.15, 0.6, 30)],
  dig: [n(0, 0.14, 0.35, 1, 30), s(0, 0.12, 190, 90, 0.7, 28)],
  got: chime([660, 990], 0.06, 0.25), full: [[0, 0.14, 180, 170, 0.5, 1, 6], [0.18, 0.2, 140, 130, 0.5, 1, 6]],
  store: [n(0, 0.1, 0.2, 1, 30), s(0.07, 0.2, 240, 200, 0.8, 16), ...chime([520], 0, 0.3).map(([, d, a, b, g, w, k]): Layer => [0.14, d, a, b, g * 0.5, w, k])],
  put: [s(0, 0.16, 330, 520, 0.8, 16), n(0, 0.05, 0.5, 0.4, 50)],
  built: [...chime([392, 494, 587, 784], 0.1, 0.9), n(0, 0.3, 0.1, 0.6, 10)],
  made: [n(0, 0.08, 0.6, 0.8, 40), n(0.16, 0.08, 0.6, 0.8, 40), ...chime([523, 784, 1047], 0.08, 0.6).map(([a, ...r]): Layer => [a + 0.3, ...r])],
  plant: [n(0, 0.25, 0.08, 1, 12), s(0.05, 0.2, 200, 420, 0.5, 10)],
  pick: [s(0, 0.09, 500, 900, 1, 24), n(0, 0.1, 0.4, 0.4, 30)],
  lay: [s(0, 0.25, 300, 130, 1, 12), n(0, 0.15, 0.12, 0.7, 20)],
  eat: [n(0, 0.08, 0.3, 1, 30), n(0.14, 0.08, 0.25, 0.9, 30), n(0.28, 0.1, 0.2, 0.8, 25)],
  hop: [s(0, 0.4, 180, 760, 1, 5), s(0, 0.4, 362, 1500, 0.3, 8)],
  toss: [n(0, 0.3, 0.12, 1, 0), s(0, 0.3, 300, 600, 0.25, 0)],
  boom: [s(0, 0.9, 130, 30, 1, 5), n(0, 1.1, 0.12, 1, 4), n(0, 0.12, 0.7, 0.8, 30)],
  rock: [n(0, 0.8, 0.06, 1, 5), n(0, 0.1, 0.5, 0.7, 40), n(0.18, 0.12, 0.3, 0.6, 30), n(0.33, 0.14, 0.2, 0.5, 25), s(0, 0.5, 90, 45, 0.8, 7)],
  spit: [s(0, 0.25, 700, 160, 0.8, 9), n(0, 0.25, 0.25, 0.8, 12)],
  splash: [n(0, 0.55, 0.35, 1, 8), n(0.05, 0.4, 0.1, 0.8, 8), s(0.02, 0.2, 500, 200, 0.2, 14)],
  splashStep: [n(0, 0.2, 0.3, 1, 18), s(0.01, 0.1, 420, 260, 0.2, 25)],
  slam: [s(0, 0.7, 95, 28, 1, 5), n(0, 0.5, 0.07, 1, 8)],
  roar: [s(0, 1.4, 120, 70, 1, 0), [0, 1.4, 61, 38, 0.35, 1, 0], s(0, 1.4, 251, 150, 0.4, 0), n(0, 1.4, 0.08, 1, 0)],
  steal: [s(0, 0.09, 700, 1000, 0.7, 14), s(0.11, 0.09, 850, 1200, 0.7, 14), s(0.24, 0.2, 1100, 500, 0.7, 10)],
  thunder: [n(0, 0.15, 0.5, 0.7, 20), n(0.05, 2.4, 0.015, 1, 1.6), s(0, 1.6, 60, 30, 0.5, 2.5)],
  horn: [[0, 1.3, 147, 147, 0.3, 1, 0], s(0, 1.3, 220, 220, 0.8, 0), s(0, 1.3, 294, 294, 0.5, 0)],
  shieldUp: [s(0, 0.8, 200, 880, 0.8, 0), s(0, 0.8, 302, 1330, 0.4, 0), n(0, 0.8, 0.5, 0.15, 0)],
  shieldDown: [s(0, 0.9, 880, 90, 0.9, 2), [0, 0.9, 440, 45, 0.2, 1, 3], n(0, 0.3, 0.4, 0.6, 14)],
  shieldHit: [s(0, 0.35, 620, 560, 0.8, 10), s(0, 0.35, 933, 870, 0.5, 14), n(0, 0.05, 0.6, 0.5, 60)],
  douse: [n(0, 0.7, 0.55, 1, 0)],
  patch: [n(0, 0.06, 0.5, 1, 50), s(0, 0.2, 420, 400, 0.6, 18), n(0.18, 0.06, 0.5, 0.8, 50), s(0.18, 0.25, 520, 500, 0.6, 14)],
  stow: [s(0, 0.3, 170, 80, 1, 12), n(0, 0.2, 0.2, 0.6, 20), s(0.2, 0.3, 660, 660, 0.3, 10)],
  flare: [n(0, 0.9, 0.18, 1, 3.5), s(0, 0.4, 90, 250, 0.5, 5)],
  crash: [s(0, 2.8, 90, 22, 1, 1.4), n(0, 2.8, 0.09, 1, 1.5), n(0, 0.3, 0.8, 0.9, 12), n(0.7, 0.8, 0.3, 0.7, 5), n(1.5, 1, 0.2, 0.6, 4)],
  liftoff: [n(0, 4, 0.05, 1, 0), s(0, 4, 40, 190, 0.7, 0), n(1, 3, 0.3, 0.35, 0)],
  day: chime([523, 659, 784, 1047], 0.22, 1.4),
  bag: [n(0, 0.2, 0.25, 1, 0), s(0.12, 0.1, 300, 450, 0.3, 18)],
  lever: [n(0, 0.05, 0.6, 1, 60), s(0, 0.25, 120, 90, 0.8, 14), n(0.16, 0.08, 0.4, 0.9, 40), s(0.16, 0.3, 75, 60, 0.8, 9)],
} satisfies Record<string, Layer[]>;
export type SynthKey = keyof typeof RECIPES;

export function synth(k: SynthKey, sr: number): Float32Array {
  const layers = RECIPES[k] as Layer[], d = new Float32Array(Math.round(sr * Math.max(...layers.map((l) => l[0] + l[1]))));
  for (const [at, dur, f0, f1, gain, wave, decay] of layers) {
    const start = Math.round(at * sr), len = Math.min(d.length - start, Math.round(dur * sr));
    let ph = 0, lp = 0;
    // ồn qua lọc trầm càng mạnh càng nhỏ: bù lại
    const boost = wave === 2 ? gain / Math.sqrt(f0) : gain;
    for (let i = 0; i < len; i++) {
      const t = i / sr, u = i / len;
      let v: number;
      if (wave === 2) v = lp += f0 * (Math.random() * 2 - 1 - lp);
      else { v = Math.sin(ph += 2 * Math.PI * (f0 + (f1 - f0) * u) / sr); if (wave === 1) v = Math.sign(v); }
      // decay > 0 tắt dần, 0 phồng rồi xẹp, < 0 dâng dần
      const env = decay > 0 ? Math.exp(-t * decay) : decay < 0 ? u : Math.sin(Math.PI * u);
      d[start + i] += v * env * boost * Math.min(1, i / (sr * 0.002), (len - i) / (sr * 0.02));
    }
  }
  let max = 1e-6;
  for (let i = 0; i < d.length; i++) max = Math.max(max, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] *= 0.9 / max;
  return d;
}
