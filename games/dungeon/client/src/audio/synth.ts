// Tiếng phép và tiếng xương tổng hợp bằng số thuần: tính sẵn thành mẫu một lần, nên chạy được cả trong test.

export interface Layer {
  /** dạng sóng, noise = tiếng ồn */ w: 'sine' | 'tri' | 'square' | 'saw' | 'noise';
  /** tần số đầu và cuối (Hz), trượt theo hàm mũ */ f?: number; to?: number;
  /** bắt đầu, độ dài (giây) */ at?: number; dur: number;
  /** vuốt vào (giây), tắt dần (1/giây) */ a?: number; d?: number;
  g?: number;
  /** lọc thấp, lọc cao (Hz) */ lp?: number; hp?: number;
  /** rung: số lần mỗi giây, độ sâu theo tỉ lệ tần số */ vib?: [number, number];
}

export function render(layers: readonly Layer[], sr: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(Math.max(...layers.map((l) => (l.at ?? 0) + l.dur)) * sr));
  let seed = 7;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  for (const l of layers) {
    const n = Math.floor(l.dur * sr), off = Math.floor((l.at ?? 0) * sr), f0 = l.f ?? 440, k = Math.log((l.to ?? f0) / f0);
    const al = l.lp ? 1 - Math.exp((-2 * Math.PI * l.lp) / sr) : 1, ah = l.hp ? 1 - Math.exp((-2 * Math.PI * l.hp) / sr) : 0;
    let ph = 0, low = 0, high = 0;
    for (let i = 0; i < n && off + i < out.length; i++) {
      const t = i / sr;
      ph = (ph + (f0 * Math.exp((k * i) / n) * (l.vib ? 1 + l.vib[1] * Math.sin(2 * Math.PI * l.vib[0] * t) : 1)) / sr) % 1;
      let x = l.w === 'noise' ? noise() : l.w === 'sine' ? Math.sin(2 * Math.PI * ph) : l.w === 'tri' ? 1 - 4 * Math.abs(ph - 0.5) : l.w === 'square' ? (ph < 0.5 ? 0.6 : -0.6) : ph * 2 - 1;
      low += al * (x - low); x = low;
      if (ah) { high += ah * (x - high); x -= high; }
      // hai đầu vuốt cho khỏi lụp bụp
      out[off + i] += x * (l.g ?? 0.5) * Math.min(1, t / (l.a ?? 0.004), (l.dur - t) / 0.03) * Math.exp(-(l.d ?? 0) * t);
    }
  }
  for (let i = 0; i < out.length; i++) if (Math.abs(out[i]) > 0.95) out[i] = Math.sign(out[i]) * 0.95;
  return out;
}
