// Nhạc sinh bằng code: hoà âm + giai điệu cố định (phần A/B), lập lịch trước (lookahead).
import type { Track } from '../contracts.ts';

type Lead = 'box' | 'marimba' | 'celesta' | 'theremin' | 'brass' | 'flute';
interface Song {
  bpm: number; lead: Lead; comp: 'pluck' | 'pad' | 'stab' | 'marimba';
  /** mẫu bass và trống trên 16 bước */ bass: string; kick: string; snare: string; hat: string; swing: number;
  /** hợp âm mỗi ô nhịp */ A: string; B: string;
  /** giai điệu: mỗi ô 8 nốt móc đơn, số bán cung so với C5, '.' nghỉ, '-' kéo dài */ mA: string[]; mB: string[];
}

const SONGS: Record<Track, Song> = {
  menu: { bpm: 104, lead: 'box', comp: 'pluck', swing: 0.12, bass: 'x.......x...x...', kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    A: 'C Am F G C Am Dm G', B: 'F G Em Am Dm G C G',
    mA: ['4 . 7 . 12 . 7 .', '9 - 7 . 4 . . .', '5 . 9 . 12 . 9 .', '7 - - . 2 . 4 .', '4 . 7 . 12 . 16 .', '14 - 12 . 9 . . .', '5 . 9 . 14 . 12 .', '11 - 9 . 7 . . .'],
    mB: ['9 9 . 12 9 . 5 .', '7 . 11 . 14 - 11 .', '11 . 7 . 4 . 7 .', '9 - - - . . 4 .', '5 . 9 . 14 . 9 .', '7 . 11 . 14 . 17 .', '16 - 12 . 7 . 4 .', '2 . 4 . 2 . . .'] },
  cozy: { bpm: 92, lead: 'marimba', comp: 'pluck', swing: 0.18, bass: 'x.....x.x.......', kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    A: 'F Dm Bb C F Am Bb C', B: 'Dm Am Bb F Gm Am Bb C',
    mA: ['9 . 5 . 0 . 5 .', '9 - . 5 2 . . .', '10 . 9 . 5 . 2 .', '4 - 7 - . . . .', '9 . 12 . 9 . 5 .', '7 . 4 . 0 . . .', '2 . 5 . 10 . 9 .', '7 - - . 4 . . .'],
    mB: ['14 - 12 . 9 . . .', '12 . 9 . 4 . 7 .', '5 . 10 . 14 . 10 .', '9 - - . 12 . . .', '10 . 7 . 2 . 7 .', '9 . 12 . 16 . 12 .', '14 . 10 . 5 . 2 .', '4 . . 7 4 . . .'] },
  spooky: { bpm: 84, lead: 'theremin', comp: 'marimba', swing: 0, bass: 'x.......x.......', kick: 'x...............', snare: '............x...', hat: '....x.......x...',
    A: 'Am F Dm E Am F Dm E', B: 'Dm Am E Am F Dm E E',
    mA: ['9 - - . 12 . 16 .', '17 - 16 - 12 - . .', '14 - - . 17 . 14 .', '16 - - - 8 - . .', '9 . 12 . 16 . 21 .', '17 - 21 - 17 . . .', '14 . 17 . 21 . 17 .', '16 - - - - - . .'],
    mB: ['14 - 9 - 5 - . .', '12 - 16 - 9 - . .', '8 . 11 . 16 . 14 .', '12 - 9 - - - . .', '5 . 9 . 12 . 17 .', '14 - 17 - 21 - . .', '20 - 16 - 11 - . .', '8 - - - . . . .'] },
  adventure: { bpm: 116, lead: 'flute', comp: 'pluck', swing: 0.05, bass: 'x..x..x.x..x..x.', kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx',
    A: 'G D Em C G D C D', B: 'Em C G D Am C D D',
    mA: ['7 - 11 . 14 . 11 .', '9 - . . 14 . 18 .', '19 - 16 . 11 . . .', '12 . 16 . 19 - 16 .', '14 . 11 . 7 . 11 .', '14 - 18 . 21 - . .', '19 . 16 . 12 . 16 .', '14 - - . . . 2 4'],
    mB: ['11 11 . 11 16 . 14 .', '12 - 7 . 12 . 16 .', '14 - 11 - 7 . . .', '9 . 14 . 18 . 14 .', '12 . 16 . 21 - 16 .', '19 - 16 . 12 . . .', '18 . 14 . 9 . 14 .', '18 - - - . . . .'] },
  city: { bpm: 108, lead: 'brass', comp: 'stab', swing: 0.2, bass: 'x..x.x..x.x..xx.', kick: 'x......xx.x.....', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    A: 'Em7 A7 Em7 A7 Cmaj7 B7 Em7 B7', B: 'Am7 D7 Gmaj7 Cmaj7 Am7 B7 Em7 B7',
    mA: ['. 4 7 . 11 . 7 .', '9 . . 7 4 . . .', '. 4 7 . 11 14 . .', '13 . 9 . 7 . . .', '. 12 . 11 7 . 4 .', '6 . 9 . 11 - . .', '4 . . 2 -1 . 2 4', '. . . . 3 . 6 .'],
    mB: ['9 . 12 . 16 . 12 .', '14 - . 9 6 . . .', '11 . 14 . 18 . 14 .', '16 - . 11 7 . . .', '12 12 . 9 . 12 . .', '11 . 15 . 18 . 15 .', '16 - - . 11 . 7 .', '6 . . 3 . . . .'] },
  space: { bpm: 76, lead: 'celesta', comp: 'pad', swing: 0, bass: 'x...............', kick: 'x.........x.....', snare: '................', hat: '..x...x...x...x.',
    A: 'Cmaj7 Em7 Fmaj7 Gsus Cmaj7 Am7 Fmaj7 Gsus', B: 'Am7 Fmaj7 Cmaj7 G Am7 Fmaj7 Dm7 Gsus',
    mA: ['7 - - . 11 . . .', '14 - - - 11 . . .', '12 . 16 . 9 - . .', '14 - - - - . . .', '4 . 7 . 11 . 14 .', '16 - - . 12 . . .', '9 . 12 . 16 . 17 .', '14 - - - . . . .'],
    mB: ['12 - 16 - 19 - . .', '17 - 16 - 12 - . .', '11 - 14 - 16 - . .', '14 - - - 7 . . .', '9 . 12 . 16 . 19 .', '21 - - - 16 - . .', '17 - 14 - 9 - . .', '12 - 14 - - - . .'] },
  kitchen: { bpm: 126, lead: 'marimba', comp: 'stab', swing: 0.08, bass: 'x..xx..xx..xx..x', kick: 'x..xx..xx..xx..x', snare: 'x..x..x...x.x...', hat: 'xxxxxxxxxxxxxxxx',
    A: 'Dm7 G7 Cmaj7 A7 Dm7 G7 Cmaj7 A7', B: 'Fmaj7 Fm Em7 A7 Dm7 G7 Cmaj7 A7',
    mA: ['9 . 5 9 - . 12 .', '11 . 7 11 - . 14 .', '16 - 14 11 . . 7 .', '13 - - . 9 . . .', '14 . 12 9 . 5 . .', '17 . 14 11 . 7 . .', '7 . 11 . 14 . 16 .', '13 . . 9 . . . .'],
    mB: ['12 12 . 9 12 . 16 .', '17 - 12 . 8 . . .', '11 . 14 . 16 . 14 .', '13 - - . 16 . . .', '14 . . 12 9 . 5 .', '11 . . 14 17 . 14 .', '16 . 12 . 7 . . .', '9 . 13 . 16 . . .'] },
};

const ROOT: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10, B: 11 };
const QUAL: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], sus: [0, 5, 7] };
/** bán cung so với C4 của hợp âm, gốc đứng đầu */
function chord(name: string): { root: number; notes: number[] } {
  const m = /^([A-G]b?)(.*)$/.exec(name)!;
  const root = ROOT[m[1]];
  return { root, notes: QUAL[m[2]].map((i) => root + i) };
}
export const hz = (semi: number) => 261.63 * 2 ** (semi / 12);

interface Parsed { chords: { root: number; notes: number[] }[]; lead: ([number, number] | null)[] }
function parse(chords: string, bars: string[]): Parsed {
  const tok = bars.flatMap((b) => b.split(' '));
  const lead = tok.map((t, i): [number, number] | null => {
    if (t === '.' || t === '-') return null;
    let len = 1;
    while (tok[i + len] === '-') len++;
    return [+t, len];
  });
  return { chords: chords.split(' ').map(chord), lead };
}

export interface MusicPlayer { /** lập lịch tới thời điểm này */ pump(until: number): void; intensity(v: number): void; stop(at: number, fade: number): void }

export function createTrack(ctx: BaseAudioContext, dest: AudioNode, track: Track, start: number, fadeIn = 1.2): MusicPlayer {
  const s = SONGS[track];
  const parts = [parse(s.A, s.mA), parse(s.A, s.mA), parse(s.B, s.mB), parse(s.A, s.mA)];
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(0.5, start + fadeIn);
  out.connect(dest);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0, x = 1; i < nd.length; i++) nd[i] = (x = (x * 16807) % 2147483647) / 1073741823.5 - 1;

  let level = 0, step = 0, when = start + 0.05, stopped = false;
  /** số node đang sống của bài: luôn dưới 40 */
  let live = 0;

  function voice(t: number, dur: number, f: number, vol: number, type: OscillatorType, attack = 0.004, glide = 0, vib = 0) {
    const cost = vib ? 4 : 2;
    if (live + cost > 38) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(glide ? f * glide : f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(out);
    let lfo: OscillatorNode | null = null, depth: GainNode | null = null;
    if (vib) {
      lfo = ctx.createOscillator(); depth = ctx.createGain();
      lfo.frequency.value = 5.5; depth.gain.value = f * vib;
      lfo.connect(depth).connect(o.frequency); lfo.start(t); lfo.stop(t + dur);
    }
    live += cost;
    o.onended = () => { live -= cost; o.disconnect(); g.disconnect(); lfo?.disconnect(); depth?.disconnect(); };
    o.start(t); o.stop(t + dur + 0.02);
  }
  function hit(t: number, dur: number, vol: number, type: BiquadFilterType, f: number) {
    if (live + 3 > 38) return;
    live += 3;
    const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; flt.type = type; flt.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(flt).connect(g).connect(out);
    src.onended = () => { live -= 3; src.disconnect(); flt.disconnect(); g.disconnect(); };
    src.start(t); src.stop(t + dur);
  }
  const kick = (t: number, v: number) => voice(t, 0.16, 55, v, 'sine', 0.002, 2.6);

  function lead(t: number, semi: number, dur: number) {
    const f = hz(semi + 12);
    switch (s.lead) {
      case 'box': voice(t, dur + 0.5, f, 0.16, 'sine'); voice(t, 0.18, f * 3, 0.035, 'sine'); break;
      case 'marimba': voice(t, 0.42, f, 0.22, 'sine'); voice(t, 0.07, f * 4, 0.05, 'sine'); break;
      case 'celesta': voice(t, dur + 0.9, f * 2, 0.07, 'sine'); voice(t, dur + 0.4, f, 0.11, 'sine', 0.02); break;
      case 'theremin': voice(t, dur + 0.15, f, 0.12, 'sine', 0.08, 0.93, 0.012); break;
      case 'flute': voice(t, dur + 0.1, f, 0.13, 'triangle', 0.03, 0, 0.006); voice(t, dur, f * 2, 0.02, 'sine', 0.05); break;
      case 'brass': voice(t, dur + 0.06, f / 2, 0.085, 'sawtooth', 0.025, 0.96); voice(t, dur, f, 0.035, 'square', 0.025); break;
    }
  }

  function playStep(i: number, t: number, sp: number) {
    const bar = Math.floor(i / 16), sec = parts[Math.floor(bar / 8) % parts.length], b = bar % 8, p = i % 16;
    const c = sec.chords[b];
    if (p % 2 === 0) {
      const n = sec.lead[b * 8 + p / 2];
      if (n) lead(t, n[0], n[1] * sp * 2);
    }
    if (s.bass[p] === 'x') {
      const semi = c.root - 24 + (p >= 8 && p % 4 !== 0 ? 7 : 0);
      voice(t, sp * 3.2, hz(semi), 0.24, 'triangle');
    }
    if (s.comp === 'pad') { if (p === 0) c.notes.forEach((n) => voice(t, sp * 17, hz(n), 0.035, 'triangle', 0.6)); }
    else if (s.comp === 'stab') { if (p === 4 || p === 10) c.notes.forEach((n) => voice(t, sp * 1.6, hz(n), 0.045, 'triangle')); }
    else if (p % 2 === 0) voice(t, sp * 3, hz(c.notes[(p / 2) % c.notes.length]), s.comp === 'marimba' ? 0.08 : 0.065, s.comp === 'marimba' ? 'sine' : 'triangle');

    if (s.kick[p] === 'x') kick(t, 0.3);
    if (s.snare[p] === 'x') hit(t, 0.11, 0.09, 'bandpass', track === 'kitchen' ? 3400 : 1800);
    if (s.hat[p] === 'x') hit(t, 0.035, 0.035, 'highpass', 7000);
    if (level > 0.5) { // bộ gõ thêm khi căng thẳng
      if (p % 4 === 0) kick(t, 0.2);
      if (p % 2 === 1) hit(t, 0.03, 0.05 * level, 'highpass', 5500);
      if (p === 14) hit(t, 0.09, 0.08 * level, 'bandpass', 900);
    }
  }

  return {
    pump(until) {
      if (stopped) return;
      // tab bị ngủ: bỏ qua phần đã trễ
      if (when < ctx.currentTime - 0.3) when = ctx.currentTime + 0.05;
      while (when < until) {
        const sp = 60 / (s.bpm * (1 + 0.08 * level)) / 4;
        playStep(step, when + (step % 4 === 2 ? s.swing * sp : 0), sp);
        when += sp; step++;
      }
    },
    intensity(v) { level = v; },
    stop(at, fade) {
      stopped = true;
      out.gain.cancelScheduledValues(at);
      out.gain.setValueAtTime(out.gain.value, at);
      out.gain.linearRampToValueAtTime(0, at + fade);
      if (typeof window !== 'undefined') setTimeout(() => out.disconnect(), (fade + 2.5) * 1000);
    },
  };
}
