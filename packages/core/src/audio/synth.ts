// Nhạc cụ tổng hợp: mỗi nốt tính sẵn một lần thành buffer, lúc chơi chỉ còn source + gain.

export type Inst = 'uke' | 'marimba' | 'celesta' | 'hang' | 'flute' | 'brass' | 'bass' | 'pad';
export type Drum = 'kick' | 'shaker' | 'rim' | 'tom' | 'taiko';

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const TAU = Math.PI * 2;
export type Tuned = Exclude<Inst, 'pad' | 'flute' | 'brass'>;
const LEN: Record<Tuned, number> = { uke: 1.4, marimba: 1.1, celesta: 2.4, hang: 2.6, bass: 1.2 };

function fill(c: BaseAudioContext, sec: number, f: (t: number, i: number) => number): AudioBuffer {
  const sr = c.sampleRate, len = Math.round(sr * sec), b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
  let max = 1e-6;
  for (let i = 0; i < len; i++) { d[i] = f(i / sr, i); max = Math.max(max, Math.abs(d[i])); }
  // chuẩn hoá và vuốt hai đầu cho khỏi lụp bụp
  for (let i = 0; i < len; i++) d[i] *= (0.9 / max) * Math.min(1, i / (sr * 0.002), (len - i) / (sr * 0.08));
  return b;
}

export function renderNote(c: BaseAudioContext, inst: Tuned, midi: number): AudioBuffer {
  const f = hz(midi), sr = c.sampleRate, w = TAU * f;
  const e = (t: number, k: number) => Math.exp(-t * k);
  if (inst === 'uke') {
    // Karplus-Strong, chu kỳ lẻ nội suy để đúng cao độ
    const period = sr / f - 0.5, n = Math.floor(period), a = period - n, line = new Float32Array(n + 1);
    let prev = 0;
    for (let i = 0; i <= n; i++) { prev += 0.55 * (Math.random() * 2 - 1 - prev); line[i] = prev; }
    const d = new Float32Array(Math.round(sr * LEN.uke));
    for (let i = 0; i < d.length; i++) d[i] = i <= n ? line[i] : 0.498 * ((1 - a) * (d[i - n] + d[i - n - 1]) + a * (d[i - n - 1] + (d[i - n - 2] ?? 0)));
    return fill(c, LEN.uke, (t, i) => d[i] + 0.18 * Math.sin(w * t) * e(t, 6));
  }
  if (inst === 'marimba') return fill(c, LEN.marimba, (t) => Math.sin(w * t + 1.6 * e(t, 30) * Math.sin(w * 4 * t)) * e(t, 4.5) + 0.25 * Math.sin(w * 3.93 * t) * e(t, 28) + 0.2 * Math.sin(w * 0.5 * t) * e(t, 9));
  if (inst === 'celesta') return fill(c, LEN.celesta, (t) => Math.sin(w * t + 1.1 * e(t, 5) * Math.sin(w * 3.5 * t)) * e(t, 2) + 0.3 * Math.sin(w * 2.002 * t) * e(t, 3.5) + 0.12 * Math.sin(w * 0.999 * t + 1) * e(t, 1.2));
  if (inst === 'hang') return fill(c, LEN.hang, (t) => (Math.sin(w * t + 0.7 * e(t, 7) * Math.sin(w * t)) * e(t, 1.8) + 0.5 * Math.sin(w * 2 * t) * e(t, 3) + 0.25 * Math.sin(w * 3 * t) * e(t, 4.5)) * Math.min(1, t * 120));
  return fill(c, LEN.bass, (t) => (Math.sin(w * t + 0.9 * e(t, 8) * Math.sin(w * t)) + 0.35 * Math.sin(w * 2 * t) * e(t, 5)) * e(t, 3));
}

export function renderDrum(c: BaseAudioContext, d: Drum): AudioBuffer {
  const e = (t: number, k: number) => Math.exp(-t * k), white = () => Math.random() * 2 - 1;
  /** sin trượt từ f0 xuống f1 */
  const drop = (t: number, f0: number, f1: number, k: number) => Math.sin(TAU * (f1 * t + (f0 - f1) / k * (1 - e(t, k))));
  let lp = 0;
  const soft = (a: number) => (lp += a * (white() - lp));
  if (d === 'kick') return fill(c, 0.35, (t) => drop(t, 150, 58, 35) * e(t, 14));
  if (d === 'taiko') return fill(c, 0.9, (t) => drop(t, 160, 78, 18) * e(t, 6) + 0.35 * drop(t, 310, 160, 25) * e(t, 14) + soft(0.15) * e(t, 25));
  if (d === 'tom') return fill(c, 0.5, (t) => drop(t, 260, 140, 20) * e(t, 10) + 0.3 * soft(0.3) * e(t, 40));
  if (d === 'rim') return fill(c, 0.12, (t) => (Math.sin(TAU * 820 * t) + 0.6 * Math.sin(TAU * 1730 * t)) * e(t, 70) + 0.4 * white() * e(t, 200));
  return fill(c, 0.12, (t) => (white() - soft(0.6)) * Math.min(1, t * 90) * e(t, 38));
}

/** Đáp ứng xung cho vang: ồn tắt dần, hơi tối về cuối. */
export function impulse(c: BaseAudioContext, sec = 2.2): AudioBuffer {
  const sr = c.sampleRate, len = Math.round(sr * sec), b = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) { const k = i / len; lp += (0.8 - 0.6 * k) * (Math.random() * 2 - 1 - lp); d[i] = lp * (1 - k) ** 3 * Math.min(1, i / (sr * 0.012)); }
  }
  return b;
}
