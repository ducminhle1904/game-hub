// Tiếng nền của chương 3, tổng hợp bằng code như lớp gió ở music.ts nên không tải thêm file: lớp ồn lọc (gió, nước, mưa) chạy vòng, tiếng kêu (chim, dế, sóng vỗ) gọi thưa. Đi chung đường với nhạc nên lùi theo `duck`.
import type { LookId } from '../../../shared/chapters.ts';
import type { Bed as BedId } from '../contracts.ts';
import { render, type Layer } from './synth.ts';

/** f: tần số giữa (Hz), q: độ hẹp, g: âm lượng, sway: nhịp dâng hạ (lần/giây) */
interface Hum { f: number; q: number; g: number; sway: number }
/** every: giây giữa hai tiếng; đầu 0 giây nên tiếng đầu tới trong nửa khoảng đó */
interface Call { every: [number, number]; vol: number; voices: Layer[][] }

const chirps = (list: [f: number, to: number, at: number, dur: number][], g = 0.5): Layer[] => list.map(([f, to, at, dur]) => ({ w: 'sine', f, to, at, dur, a: dur * 0.25, d: 4, g }));
/** tiếng rung nhanh: dế, ếch */
const trill = (f: number, n: number, gap: number, g: number, w: Layer['w'] = 'sine'): Layer[] => Array.from({ length: n }, (_, i) => ({ w, f, to: f * 0.985, at: i * gap, dur: gap * 0.7, a: gap * 0.15, d: 12, g, lp: w === 'saw' ? f * 5 : undefined }));
const BIRDS: Call = { every: [1.6, 4.6], vol: 0.17, voices: [
  chirps([[3100, 4300, 0, 0.09], [3900, 3200, 0.13, 0.08], [3300, 4500, 0.27, 0.12]]),
  chirps([[2600, 2300, 0, 0.16], [2900, 2500, 0.22, 0.2]]),
  chirps([[4700, 4100, 0, 0.05], [4700, 4100, 0.09, 0.05], [4700, 4000, 0.18, 0.05], [4600, 3900, 0.27, 0.07]], 0.35),
  // chim gáy ở xa: cúc cù cu
  chirps([[520, 500, 0, 0.16], [610, 560, 0.26, 0.3], [520, 480, 0.66, 0.34]], 0.8),
] };
const WIND: Hum[] = [{ f: 420, q: 0.9, g: 0.2, sway: 0.07 }, { f: 3600, q: 0.7, g: 0.16, sway: 0.13 }];
export const BEDS: Record<BedId, { hums: Hum[]; calls: Call[] }> = {
  dawn: { hums: WIND, calls: [BIRDS] },
  /** cọp đã chết: rừng chỉ còn gió */ hush: { hums: WIND, calls: [] },
  river: {
    hums: [{ f: 380, q: 0.5, g: 0.3, sway: 0.11 }, { f: 1500, q: 0.8, g: 0.3, sway: 0.37 }],
    calls: [
      // nước vỗ mạn bè: ào nhẹ rồi một tiếng ì oạp trong lòng gỗ
      { every: [1.1, 2.6], vol: 0.3, voices: [0, 1, 2].map((k): Layer[] => [{ w: 'noise', dur: 0.7, lp: 900 + k * 250, hp: 180, a: 0.18, d: 4, g: 0.8 }, { w: 'sine', f: 150 - k * 18, to: 82, at: 0.16, dur: 0.22, a: 0.03, d: 12, g: 0.5 }]) },
      { ...BIRDS, every: [6, 13], vol: 0.11 },
    ],
  },
  rain: {
    hums: [{ f: 900, q: 0.4, g: 0.1, sway: 0.05 }, { f: 5200, q: 0.5, g: 0.22, sway: 0.09 }],
    calls: [
      // dế kêu từng hồi, ếch xa sau luỹ tre, giọt rơi trên lá
      { every: [1.2, 3.4], vol: 0.07, voices: [trill(4300, 14, 0.045, 0.6), trill(4700, 9, 0.05, 0.6), trill(3900, 20, 0.04, 0.5)] },
      { every: [5, 11], vol: 0.14, voices: [trill(190, 5, 0.09, 0.6, 'saw'), trill(150, 7, 0.08, 0.6, 'saw')] },
      { every: [0.25, 0.9], vol: 0.1, voices: [[{ w: 'sine', f: 1500, to: 2300, dur: 0.05, d: 50, g: 0.5 }], [{ w: 'noise', dur: 0.05, lp: 3000, hp: 700, d: 70, g: 0.9 }], [{ w: 'sine', f: 980, to: 1500, dur: 0.06, d: 45, g: 0.5 }]] },
    ],
  },
};
/** Tiếng nền của tầng: cọp bị giết thì rừng im tiếng chim, mưa tạnh thì chim kêu lại. Tầng của chương khác không có. */
export function bedOf(look: LookId, slain: boolean, cleared: boolean): BedId | null {
  const woods: BedId = slain ? 'hush' : 'dawn';
  return look === 'grove' ? woods : look === 'river' ? 'river' : look === 'village' ? (cleared ? woods : 'rain') : null;
}

const FADE = 3;
export class Bed {
  private c: BaseAudioContext; private dest: AudioNode; private noise: AudioBuffer;
  private cur: { id: BedId; out: GainNode; stop: (at: number) => void; next: number[] } | null = null;
  private cache = new Map<Layer[], AudioBuffer>();
  constructor(c: BaseAudioContext, dest: AudioNode) {
    this.c = c; this.dest = dest;
    // 5 giây ồn trắng, nửa giây cuối hoà vào đầu để chạy vòng không nghe chỗ nối
    const n = c.sampleRate * 5, x = Math.floor(c.sampleRate / 2), d = (this.noise = c.createBuffer(1, n, c.sampleRate)).getChannelData(0), raw = Float32Array.from({ length: n + x }, () => Math.random() * 2 - 1);
    for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = (raw[i] * Math.sqrt(k) + (i < x ? raw[n + i] * Math.sqrt(1 - k) : 0)) * 0.3; }
  }
  set(id: BedId | null): void {
    if (id === (this.cur?.id ?? null)) return;
    const { c } = this, now = c.currentTime, old = this.cur;
    if (old) { old.out.gain.cancelScheduledValues(now); old.out.gain.setValueAtTime(old.out.gain.value, now); old.out.gain.linearRampToValueAtTime(0, now + FADE); old.stop(now + FADE); }
    this.cur = null;
    if (!id) return;
    const out = c.createGain(), src: AudioScheduledSourceNode[] = [];
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(1, now + FADE); out.connect(this.dest);
    BEDS[id].hums.forEach((h, i) => {
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
      s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = h.f; bp.Q.value = h.q;
      g.gain.value = h.g; lfo.frequency.value = h.sway; depth.gain.value = h.g * 0.45;
      lfo.connect(depth).connect(g.gain); s.connect(bp).connect(g).connect(out);
      s.start(now, i * 1.7); lfo.start(now); src.push(s, lfo);
    });
    src[0].onended = () => out.disconnect();
    this.cur = { id, out, stop: (at) => { for (const s of src) s.stop(at); }, next: BEDS[id].calls.map((k) => now + 0.5 + Math.random() * k.every[0]) };
  }
  /** lập lịch trước một đoạn ngắn, gọi đều bằng setInterval */
  pump(ahead = 0.3): void {
    const m = this.cur, { c } = this;
    if (!m) return;
    BEDS[m.id].calls.forEach((k, i) => {
      if (m.next[i] < c.currentTime - 0.3) m.next[i] = c.currentTime + 0.05;
      for (; m.next[i] < c.currentTime + ahead; m.next[i] += k.every[0] + Math.random() * (k.every[1] - k.every[0])) {
        const v = k.voices[Math.floor(Math.random() * k.voices.length)], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
        let b = this.cache.get(v);
        if (!b) { const data = render(v, c.sampleRate); b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); this.cache.set(v, b); }
        s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = k.vol * (0.55 + Math.random() * 0.45); p.pan.value = (Math.random() - 0.5) * 1.5;
        s.connect(g).connect(p).connect(m.out); s.onended = () => p.disconnect(); s.start(m.next[i]);
      }
    });
  }
}
