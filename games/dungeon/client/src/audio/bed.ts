// Tiếng nền của chương 3 và 4, tổng hợp bằng code như lớp gió ở music.ts nên không tải thêm file: lớp ồn lọc (gió, nước, mưa) chạy vòng, tiếng kêu (chim, dế, sóng vỗ) gọi thưa. Đi chung đường với nhạc nên lùi theo `duck`.
import type { ChapterId, LookId } from '../../../shared/chapters.ts';
import type { Bed as BedId } from '../contracts.ts';
import { render, type Layer } from './synth.ts';

/** f: tần số giữa (Hz), q: độ hẹp, g: âm lượng, sway: nhịp dâng hạ (lần/giây) */
interface Hum { f: number; q: number; g: number; sway: number }
/** every: giây giữa hai tiếng; đầu 0 giây nên tiếng đầu tới trong nửa khoảng đó */
interface Call { every: [number, number]; vol: number; voices: Layer[][]; /** tiếng có cao độ: giữ đúng nốt cho hợp bài đi của tầng, và im khi đổi sang bài khác (`Bed.sing`) */ tuned?: true }

const chirps = (list: [f: number, to: number, at: number, dur: number][], g = 0.5): Layer[] => list.map(([f, to, at, dur]) => ({ w: 'sine', f, to, at, dur, a: dur * 0.25, d: 4, g }));
/** tiếng rung nhanh: dế, ếch */
const trill = (f: number, n: number, gap: number, g: number, w: Layer['w'] = 'sine'): Layer[] => Array.from({ length: n }, (_, i) => ({ w, f, to: f * 0.985, at: i * gap, dur: gap * 0.7, a: gap * 0.15, d: 12, g, lp: w === 'saw' ? f * 5 : undefined }));
/** vọng lại `n` lần, mỗi lần trễ `gap` giây và nhỏ đi `k` lần */
const echo = (v: Layer[], n: number, gap: number, k: number): Layer[] => Array.from({ length: n + 1 }, (_, i) => v.map((l) => ({ ...l, at: (l.at ?? 0) + i * gap, g: (l.g ?? 0.5) * k ** i }))).flat();
/** thang năm nốt kiểu Nhật dựng trên La: La, Si, Đô, Mi, Fa; số quá 4 là lên quãng tám */
const scale = (i: number): number => 440 * 2 ** (Math.floor(i / 5) + [0, 2, 3, 7, 8][((i % 5) + 5) % 5] / 12);
/** thang năm nốt của nhạc hội, dựng trên La: La, Si, Đô thăng, Mi, Fa thăng */
const yo = (i: number): number => 440 * 2 ** (Math.floor(i / 5) + [0, 2, 4, 7, 9][((i % 5) + 5) % 5] / 12);
/** trống taiko ở xa: mặt da trầm tụt giọng, không còn tiếng gõ gắt */
const taiko = (hits: [at: number, g: number][]): Layer[] => hits.flatMap(([at, g]): Layer[] => [{ w: 'sine', f: 104, to: 58, at, dur: 0.6, a: 0.006, d: 7, g: 0.62 * g }, { w: 'sine', f: 168, to: 92, at, dur: 0.26, a: 0.005, d: 14, g: 0.2 * g }, { w: 'noise', at, dur: 0.12, lp: 420, a: 0.003, d: 30, g: 0.5 * g }]);
/** sáo tre: nốt hơi trượt lên lúc vào, rung nhẹ, kèm tiếng hơi */
const flute = (notes: [step: number, at: number, dur: number][]): Layer[] => notes.flatMap(([i, at, dur]): Layer[] => { const f = yo(i); return [{ w: 'sine', f: f * 0.985, to: f, at, dur, a: 0.07, d: 0.7, g: 0.5, vib: [5.2, 0.007] }, { w: 'sine', f: f * 2, at, dur: dur * 0.8, a: 0.09, d: 2, g: 0.09, vib: [5.2, 0.007] }, { w: 'noise', at, dur: dur * 0.7, a: 0.05, d: 2, lp: 3600, hp: 1500, g: 0.05 }]; });
/** chùm chuông nhỏ treo trên kiệu, lắc mấy nhịp */
const bells = (f: number, n: number, gap: number): Layer[] => Array.from({ length: n }, (_, i): Layer[] => [1, 1.51, 2.37].map((k, j) => ({ w: 'sine', f: f * k * (1 + (i % 2) * 0.012), at: i * gap + j * 0.004, dur: 0.5, a: 0.002, d: 9 + j * 4, g: (0.4 - j * 0.11) * (1 - (i / n) * 0.55) }))).flat();
/** giọng hát không lời, luyến từ nốt này sang nốt kia */
const song = (notes: [from: number, to: number, at: number, dur: number][]): Layer[] => notes.flatMap(([i, j, at, dur]): Layer[] => [1, 2, 3].map((k) => ({ w: 'sine', f: scale(i) * k, to: scale(j) * k, at, dur, a: 0.28, d: 0.5, g: [0.34, 0.12, 0.05][k - 1], vib: [5.6, 0.011] })));
/** đàn gảy: dây bật rồi tắt nhanh */
const pluck = (notes: [step: number, at: number][]): Layer[] => notes.flatMap(([i, at]): Layer[] => { const f = scale(i); return [{ w: 'saw', f: f * 1.012, to: f, at, dur: 1.1, a: 0.002, d: 6, lp: 1700, g: 0.42 }, { w: 'tri', f: f * 2, at, dur: 0.5, a: 0.002, d: 11, g: 0.14 }, { w: 'noise', at, dur: 0.03, lp: 4200, hp: 900, d: 90, g: 0.4 }]; });
const BIRDS: Call = { every: [1.6, 4.6], vol: 0.17, voices: [
  chirps([[3100, 4300, 0, 0.09], [3900, 3200, 0.13, 0.08], [3300, 4500, 0.27, 0.12]]),
  chirps([[2600, 2300, 0, 0.16], [2900, 2500, 0.22, 0.2]]),
  chirps([[4700, 4100, 0, 0.05], [4700, 4100, 0.09, 0.05], [4700, 4000, 0.18, 0.05], [4600, 3900, 0.27, 0.07]], 0.35),
  // chim gáy ở xa: cúc cù cu
  chirps([[520, 500, 0, 0.16], [610, 560, 0.26, 0.3], [520, 480, 0.66, 0.34]], 0.8),
] };
const WIND: Hum[] = [{ f: 420, q: 0.9, g: 0.2, sway: 0.07 }, { f: 3600, q: 0.7, g: 0.16, sway: 0.13 }];
/** gain: bù cho tiếng nền nằm dưới nhạc thu sẵn mà vẫn nghe ra, đo qua Mixer ở mức mặc định: -38 LUFS, như tiếng hang ở score.ts */
export const BEDS: Record<BedId, { hums: Hum[]; calls: Call[]; gain?: number }> = {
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
  /** đêm hội: đám đông rì rầm phía xa, lâu lâu vài tiếng taiko lẻ (không gõ thành nhịp, kẻo lệch nhịp bài nhạc), thỉnh thoảng một câu sáo, dế gần */
  fest: {
    gain: 2.05,
    hums: [{ f: 520, q: 1.1, g: 0.27, sway: 0.23 }, { f: 1150, q: 1.6, g: 0.12, sway: 0.41 }],
    calls: [
      { every: [6, 12], vol: 0.34, voices: [taiko([[0, 1]]), taiko([[0, 0.7], [0.5, 1]]), taiko([[0, 1], [0.9, 0.6]])] },
      { every: [10, 19], vol: 0.085, tuned: true, voices: [flute([[3, 0, 0.5], [4, 0.5, 0.25], [3, 0.75, 0.9], [2, 1.7, 0.3], [0, 2.0, 1.4]]), flute([[5, 0, 0.9], [4, 0.95, 0.3], [3, 1.25, 1.3]]), flute([[2, 0, 0.3], [3, 0.3, 0.3], [5, 0.6, 1.1], [3, 1.75, 1.2]])] },
      { every: [2, 5], vol: 0.045, voices: [trill(4400, 12, 0.045, 0.6), trill(4050, 16, 0.042, 0.5)] },
    ],
  },
  /** đèo: gió rít qua khe đá, chuông kiệu lắc theo bước */
  pass: {
    gain: 1.33,
    hums: [{ f: 300, q: 1.2, g: 0.46, sway: 0.06 }, { f: 900, q: 2.4, g: 0.24, sway: 0.1 }, { f: 3200, q: 0.8, g: 0.14, sway: 0.15 }],
    calls: [
      { every: [3.2, 7], vol: 0.075, voices: [bells(2350, 4, 0.3), bells(2640, 3, 0.34), bells(2100, 6, 0.28)] },
      { every: [5, 11], vol: 0.3, voices: [[{ w: 'noise', dur: 3, lp: 620, hp: 160, a: 1.3, d: 0.5, g: 0.9 }], [{ w: 'noise', dur: 2.4, lp: 900, hp: 260, a: 1, d: 0.6, g: 0.8 }]] },
    ],
  },
  /** hang cáo: hơi hang trầm, nước nhỏ giọt có vọng, tiếng hát xa, thỉnh thoảng một tiếng đàn gảy */
  den: {
    gain: 1.85,
    hums: [{ f: 170, q: 0.9, g: 0.66, sway: 0.05 }, { f: 620, q: 1.8, g: 0.17, sway: 0.08 }],
    calls: [
      { every: [0.9, 2.8], vol: 0.16, voices: [echo([{ w: 'sine', f: 880, to: 1720, dur: 0.07, d: 38, g: 0.55 }], 3, 0.19, 0.42), echo([{ w: 'sine', f: 1240, to: 2300, dur: 0.055, d: 46, g: 0.5 }], 3, 0.23, 0.4), echo([{ w: 'sine', f: 610, to: 1180, dur: 0.09, d: 30, g: 0.55 }], 2, 0.26, 0.45)] },
      { every: [13, 22], vol: 0.15, tuned: true, voices: [echo(song([[0, 2, 0, 1.3], [2, 0, 1.25, 1.7]]), 2, 0.46, 0.4), echo(song([[3, 2, 0, 1.5], [2, 1, 1.45, 0.8], [1, 0, 2.2, 1.8]]), 2, 0.46, 0.4), echo(song([[0, 3, 0, 1.9], [3, 2, 1.85, 1.6]]), 2, 0.46, 0.4)] },
      { every: [15, 28], vol: 0.14, tuned: true, voices: [echo(pluck([[-2, 0]]), 2, 0.33, 0.35), echo(pluck([[0, 0], [-3, 0.42]]), 2, 0.33, 0.35), echo(pluck([[-5, 0], [-2, 0.3], [0, 0.6]]), 2, 0.33, 0.35)] },
    ],
  },
  /** bình minh trên đầm: nước vỗ bờ khẽ, chim về */
  lake: {
    gain: 1.5,
    hums: [{ f: 460, q: 0.6, g: 0.25, sway: 0.13 }, { f: 3600, q: 0.7, g: 0.11, sway: 0.11 }],
    calls: [{ every: [2.4, 4.8], vol: 0.18, voices: [0, 1].map((k): Layer[] => [{ w: 'noise', dur: 1.3, lp: 700 + k * 200, hp: 160, a: 0.45, d: 2.6, g: 0.8 }]) }, { ...BIRDS, every: [2, 5.5], vol: 0.15 }],
  },
};
/** Tiếng nền của tầng: cọp bị giết thì rừng chương 3 im tiếng chim, mưa tạnh thì chim kêu lại. Tầng của hai chương đầu không có. */
export function bedOf(look: LookId, slain: boolean, cleared: boolean): BedId | null {
  const woods: BedId = slain ? 'hush' : 'dawn';
  return look === 'grove' ? woods : look === 'river' ? 'river' : look === 'village' ? (cleared ? woods : 'rain') : look === 'fair' ? 'fest' : look === 'pass' ? 'pass' : look === 'foxden' ? 'den' : null;
}
/** tiếng nền của màn kết ngoài trời */
export const endBedOf = (ch: ChapterId, win: boolean, slain: boolean): BedId => (ch === 4 ? (win ? 'lake' : 'den') : win ? bedOf('village', slain, true)! : 'rain');

const FADE = 3;
export class Bed {
  private c: BaseAudioContext; private dest: AudioNode; private noise: AudioBuffer;
  private cur: { id: BedId; out: GainNode; stop: (at: number) => void; next: number[] } | null = null;
  private cache = new Map<Layer[], AudioBuffer>();
  /** đang chơi bài hợp nốt với tiếng nền; bài đánh, giải đố, trùm khác giọng nên lúc đó tiếng có cao độ im */ sing = true;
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
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(BEDS[id].gain ?? 1, now + FADE); out.connect(this.dest);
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
        if (k.tuned && !this.sing) continue;
        const v = k.voices[Math.floor(Math.random() * k.voices.length)], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
        let b = this.cache.get(v);
        if (!b) { const data = render(v, c.sampleRate); b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); this.cache.set(v, b); }
        s.buffer = b; s.playbackRate.value = k.tuned ? 1 : 0.92 + Math.random() * 0.16; g.gain.value = k.vol * (0.55 + Math.random() * 0.45); p.pan.value = (Math.random() - 0.5) * 1.5;
        s.connect(g).connect(p).connect(m.out); s.onended = () => p.disconnect(); s.start(m.next[i]);
      }
    });
  }
}
