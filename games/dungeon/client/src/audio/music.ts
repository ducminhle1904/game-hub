// Nhạc nền tổng hợp theo lớp: tiếng nền (gió, nước nhỏ), đệm, bè trầm, trống, giai điệu. Đổi bài thì hai bài hoà vào nhau.
import { type Drum, type Tuned, hz, renderDrum, renderNote } from '@hub/core/audio/synth.ts';
import type { Track } from '../contracts.ts';

interface Song {
  bpm: number; /** nốt gốc MIDI mỗi ô nhịp, hợp âm thứ hay trưởng (m/M) */ bars: [number, 'm' | 'M'][];
  pad: number; bass: string; drums: Partial<Record<Drum, string>>;
  lead?: { inst: Tuned; /** bậc trong hợp âm trên 16 bước, '.' nghỉ */ pat: string; vol: number };
  /** gió và nước nhỏ, 0..1 */ air: number; /** số ô nhịp để trống dày dần */ build?: number;
}
const Am: [number, 'm'] = [45, 'm'], F: [number, 'M'] = [41, 'M'], Dm: [number, 'm'] = [38, 'm'], E: [number, 'M'] = [40, 'M'], C: [number, 'M'] = [48, 'M'], G: [number, 'M'] = [43, 'M'], Em: [number, 'm'] = [40, 'm'];

export const SONGS: Record<Track, Song> = {
  // bị tách: thưa, trầm, trống đập như tim
  dark: { bpm: 56, bars: [Am, Am, F, E], pad: 0.045, bass: 'x...............', drums: { taiko: 'x..x............' }, air: 1 },
  menu: { bpm: 80, bars: [Am, F, Dm, E], pad: 0.05, bass: 'x.......x.......', drums: {}, lead: { inst: 'celesta', pat: '0...2...1...3.2.', vol: 0.18 }, air: 0.5 },
  explore: { bpm: 68, bars: [Am, Am, Dm, Am], pad: 0.055, bass: 'x...............', drums: {}, lead: { inst: 'hang', pat: '0.........2.....', vol: 0.22 }, air: 1 },
  fight: { bpm: 112, bars: [Am, Am, F, E], pad: 0.035, bass: 'x..x..x.x..x..x.', drums: { taiko: 'x.......x.....x.', tom: '....x.......x.x.', shaker: '..x...x...x...x.' }, lead: { inst: 'marimba', pat: '0..2..1.3..2....', vol: 0.16 }, air: 0.2 },
  puzzle: { bpm: 72, bars: [C, Em, F, G], pad: 0.045, bass: 'x...............', drums: {}, lead: { inst: 'celesta', pat: '0.1.2...3...2...', vol: 0.14 }, air: 0.4 },
  boss: { bpm: 132, bars: [Am, F, Dm, E], pad: 0.04, bass: 'x.xx..x.x.xx..xx', drums: { taiko: 'x..x..x.x..x..x.', kick: 'x.......x.......', tom: '....x.......x.xx', rim: '..x...x...x...x.', shaker: 'xxxxxxxxxxxxxxxx' }, lead: { inst: 'marimba', pat: '0.2.3.2.1.3.2.3.', vol: 0.18 }, air: 0.15, build: 16 },
  // Điện Ngủ: chỉ đệm trầm như tiếng thở và một nhịp mạch khẽ
  sleep: { bpm: 52, bars: [Am, F, Am, E], pad: 0.065, bass: 'x.......x.......', drums: {}, air: 0.7 },
  // có con dậy thì trống vào
  wake: { bpm: 104, bars: [Am, F, Am, E], pad: 0.05, bass: 'x..x....x..x....', drums: { taiko: 'x.....x.x.......', tom: '....x.......x.x.', rim: '..x...x...x...x.' }, air: 0.3 },
  camp: { bpm: 76, bars: [C, G, F, C], pad: 0.05, bass: 'x.......x.......', drums: {}, lead: { inst: 'uke', pat: '0.1.2.3.2.1.2...', vol: 0.3 }, air: 0.35 },
};

const FADE = 2.2;
export class Music {
  private c: AudioContext; private dest: AudioNode;
  private cache = new Map<string, AudioBuffer>();
  private cur: { out: GainNode; song: Song; step: number; when: number; wind: AudioBufferSourceNode } | null = null;
  private track: Track | null = null;
  private noise: AudioBuffer;
  /** giọt nước của hang: tắt khi tầng có tiếng nền riêng */ drip = true;
  constructor(c: AudioContext, dest: AudioNode) {
    this.c = c; this.dest = dest;
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0, lp = 0; i < d.length; i++) { lp += 0.04 * (Math.random() * 2 - 1 - lp); d[i] = lp * 3 * Math.min(1, i / 4000, (d.length - i) / 4000); }
  }
  /** null = im: nhạc thu sẵn đang lo */ set(t: Track | null) {
    if (t === this.track) return;
    this.track = t;
    const c = this.c, now = c.currentTime, old = this.cur;
    if (old) {
      old.out.gain.cancelScheduledValues(now);
      old.out.gain.setValueAtTime(old.out.gain.value, now);
      old.out.gain.linearRampToValueAtTime(0, now + FADE);
      old.wind.stop(now + FADE);
      setTimeout(() => old.out.disconnect(), (FADE + 3) * 1000);
    }
    this.cur = null;
    if (!t) return;
    const song = SONGS[t], out = c.createGain();
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(1, now + FADE); out.connect(this.dest);
    const wind = c.createBufferSource(), wg = c.createGain(), bp = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
    wind.buffer = this.noise; wind.loop = true; bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 1.4;
    wg.gain.value = 0.16 * song.air; lfo.frequency.value = 0.09; depth.gain.value = 160;
    lfo.connect(depth).connect(bp.frequency); wind.connect(bp).connect(wg).connect(out);
    wind.start(); lfo.start(); wind.onended = () => lfo.stop();
    this.cur = { out, song, step: 0, when: now + 0.08, wind };
  }
  private buf(key: string, make: () => AudioBuffer) {
    let b = this.cache.get(key);
    if (!b) this.cache.set(key, (b = make()));
    return b;
  }
  private hit(b: AudioBuffer, t: number, vol: number, rate = 1) {
    const s = this.c.createBufferSource(), g = this.c.createGain();
    s.buffer = b; g.gain.value = vol; s.playbackRate.value = rate;
    s.connect(g).connect(this.cur!.out);
    s.onended = () => { s.disconnect(); g.disconnect(); };
    s.start(t);
  }
  private tone(f: number, t: number, dur: number, vol: number, type: OscillatorType, attack: number, to = f) {
    const o = this.c.createOscillator(), g = this.c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(this.cur!.out);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    o.start(t); o.stop(t + dur + 0.02);
  }
  /** lập lịch trước một đoạn ngắn, gọi đều bằng setInterval */
  pump(ahead = 0.3) {
    const m = this.cur, c = this.c;
    if (!m) return;
    if (m.when < c.currentTime - 0.3) m.when = c.currentTime + 0.05;
    const sp = 60 / m.song.bpm / 4;
    for (; m.when < c.currentTime + ahead; m.when += sp, m.step++) {
      const s = m.song, p = m.step % 16, bar = Math.floor(m.step / 16), [root, q] = s.bars[bar % s.bars.length], t = m.when;
      const chord = [0, q === 'm' ? 3 : 4, 7, 12];
      const grow = s.build ? Math.min(1, bar / s.build) : 1;
      if (p === 0) for (const n of chord.slice(0, 3)) this.tone(hz(root + 12 + n), t, sp * 18, s.pad, 'triangle', sp * 5);
      if (s.bass[p] === 'x') this.hit(this.buf(`bass${root}`, () => renderNote(c, 'bass', root)), t, 0.28);
      let i = 0;
      for (const [d, pat] of Object.entries(s.drums) as [Drum, string][]) {
        // boss: lớp sau vào muộn hơn lớp trước
        if (s.build && i++ > 1 + grow * 4) break;
        if (pat[p] === 'x') this.hit(this.buf(d, () => renderDrum(c, d)), t, d === 'shaker' ? 0.07 : 0.2 + 0.14 * grow);
      }
      const l = s.lead, ch = l?.pat[p];
      // bè giai điệu nghỉ xen kẽ cho đỡ lặp
      if (l && ch && ch !== '.' && (s.build || bar % 4 !== 3)) {
        const midi = root + 24 + chord[+ch];
        this.hit(this.buf(`${l.inst}${midi}`, () => renderNote(c, l.inst, midi)), t, l.vol);
      }
      if (this.drip && s.air > 0 && Math.random() < 0.035 * s.air) { const f = 900 + Math.random() * 900; this.tone(f, t, 0.09, 0.07 * s.air, 'sine', 0.004, f * 2.1); }
    }
  }
}
