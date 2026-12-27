// Tiếng tổng hợp sẵn thành mẫu: súng xung, lõi rên, thở trong mũ, trại lên điện.
export type SynthKey = 'shot' | 'foeTele' | 'foeDie' | 'creak' | 'dock' | 'breath' | 'drop';
const TAU = Math.PI * 2;

export function synth(k: SynthKey, sr: number): Float32Array {
  const SEC: Record<SynthKey, number> = { shot: 0.18, foeTele: 0.6, foeDie: 0.5, creak: 0.7, dock: 2.4, breath: 1.3, drop: 0.35 };
  const sec = SEC[k], d = new Float32Array(Math.round(sr * sec)), e = (t: number, r: number) => Math.exp(-t * r);
  let lp = 0, ph = 0, max = 1e-6;
  const soft = (a: number) => (lp += a * (Math.random() * 2 - 1 - lp));
  /** sóng sin theo tần số đổi dần */
  const osc = (f: number) => Math.sin(ph += TAU * f / sr);
  for (let i = 0; i < d.length; i++) {
    const t = i / sr, u = t / sec;
    d[i] = k === 'shot' ? (Math.sign(osc(180 + 1400 * e(t, 28))) * 0.4 + Math.sin(ph) * 0.6) * e(t, 22) + soft(0.5) * e(t, 60)
      : k === 'foeTele' ? (osc(220 + 520 * u * u) + 0.4 * Math.sin(ph * 2.01)) * (0.6 + 0.4 * Math.sin(TAU * 18 * t)) * u
      : k === 'foeDie' ? osc(90 + 520 * e(t, 7)) * e(t, 6) + soft(0.2) * e(t, 9)
      : k === 'creak' ? (osc(62 + 14 * Math.sin(TAU * 3 * t)) + 0.5 * Math.sin(ph * 3.02) + 0.3 * Math.sin(ph * 5.4)) * Math.sin(Math.PI * u) * (0.7 + 0.3 * Math.sin(TAU * 11 * t))
      : k === 'dock' ? (osc(55 + 165 * Math.min(1, t / 1.4)) + 0.5 * Math.sin(ph * 2) + 0.25 * Math.sin(ph * 3)) * Math.min(1, t * 2) * e(t, 0.9) + (t > 1.4 ? (Math.sin(TAU * 587 * t) + Math.sin(TAU * 880 * t)) * 0.5 * e(t - 1.4, 3) : 0)
      : k === 'breath' ? soft(0.09) * Math.sin(Math.PI * u) ** 2
      : osc(110 * e(t, 6) + 40) * e(t, 12) + soft(0.15) * e(t, 30);
    max = Math.max(max, Math.abs(d[i]));
  }
  for (let i = 0; i < d.length; i++) d[i] *= (0.9 / max) * Math.min(1, i / (sr * 0.002), (d.length - i) / (sr * 0.02));
  return d;
}
