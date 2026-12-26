// Âm thanh tổng hợp hoàn toàn bằng WebAudio: hiệu ứng, guồng, dây căng, sóng, hải âu và nhạc.
import type { Env, GameAudio, IsleId, Sfx } from '../contracts.ts';
import { spatial, type Ear } from './spatial.ts';
import { SONGS, chord, parseBar, type Chord, type SongId } from './songs.ts';
import { hz, impulse, renderDrum, renderNote, type Drum, type Inst, type Tuned } from '@hub/core/audio/synth.ts';
import { softLimit } from '@hub/core/audio/limit.ts';
import { keepAudio, resumeAudio } from '@hub/core/audio/unlock.ts';
import { clamp } from '@hub/core/math.ts';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const DRUM_VEL: Record<Drum, number> = { kick: 0.24, shaker: 0.09, rim: 0.09, tom: 0.14, taiko: 0.3 };
const MUSIC_LEVEL = 0.8;
const clamp01 = (v: number) => clamp(v || 0, 0, 1);

export interface ProceduralAudio extends GameAudio {
  /** xếp lịch nhạc + hải âu tới thời điểm `until` (s); trang dev dùng để render offline */ schedule(until: number): void;
}
/** Nốt đã xếp lịch, để đo nhạc khi render offline. */
export interface NoteLog { t: number; midi: number; dur: number; inst: Inst; song: SongId; bar: number; pcs: number[] }
/** nhạc lùi xuống khi có các hiệu ứng này: [mức còn lại, giữ bao lâu] */
const DUCK: Partial<Record<Sfx, [number, number]>> = { bite: [0.3, 0.7], warn: [0.45, 0.4], snap: [0.25, 0.9], omen: [0.4, 2], phase: [0.35, 1.2], legend: [0.2, 3] };
const REST_BARS = 4;

/** ctx chỉ truyền vào khi render offline. */
export function createAudio(ctx?: BaseAudioContext, log?: (n: NoteLog) => void): ProceduralAudio {
  let ac: BaseAudioContext | null = null;
  /** đích của hiệu ứng đang phát: sfx, hoặc nhánh có hướng trong lúc play() */
  let out: AudioNode;
  let ear: Ear | null = null;
  let sfx: GainNode, music: GainNode, duck: GainNode, noise: AudioBuffer;
  // đường nhạc: từng bè → song (tối đi ban đêm) → storm (mưa, đêm) → duck (sfx) → music
  let song: GainNode, storm: GainNode, tone2: BiquadFilterNode, verb: GainNode, driveBus: GainNode, padBus: BiquadFilterNode, ukeBus: BiquadFilterNode;
  let lineGain: GainNode, lineFilter: BiquadFilterNode, lineA: OscillatorNode, lineB: OscillatorNode, lineLfo: OscillatorNode;
  let waveGain: GainNode, reelGain: GainNode;
  let rainGain: GainNode, dripGain: GainNode, windGain: GainNode, howlGain: GainNode, howlFilter: BiquadFilterNode, motorGain: GainNode, motorOsc: OscillatorNode, motorChop: OscillatorNode, rumbleGain: GainNode;
  let isle: IsleId = 'bay', night = 0, rain = 0, nextCricket = 0;
  let volS = 0.8, volM = 0.6, mapMode = false, shoreAmt = 0.5;
  let nextBar = 0.1, bar = 0, nextGull = 4, nextTick = 0;
  let mood: 0 | 1 | 2 | 3 = 0, tense = 0, songId: SongId = 'bay';
  const buffers = new Map<string, AudioBuffer>();

  const gain = (v: number, to: AudioNode) => { const g = ac!.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const n = ac!.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };

  /** Nốt có đường bao mềm, cao độ trượt từ f0 tới f1. */
  function tone(t: number, f0: number, f1: number, dur: number, peak: number, to: AudioNode = out, type: OscillatorType = 'sine', attack = 0.006) {
    const o = ac!.createOscillator(), g = gain(0, to);
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.02);
    o.onended = () => g.disconnect();
  }
  /** Cụm ồn lọc: nước, gió, tiếng gõ. */
  function puff(t: number, type: BiquadFilterType, f0: number, f1: number, q: number, dur: number, peak: number, attack = 0.005, to: AudioNode = out) {
    const src = ac!.createBufferSource(), g = gain(0, to), f = filter(type, f0, q, g);
    src.buffer = noise; src.loop = true;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); src.start(t, rnd(0, 1.5)); src.stop(t + dur + 0.02);
    src.onended = () => g.disconnect();
  }
  const cached = (key: string, make: () => AudioBuffer) => { let b = buffers.get(key); if (!b) buffers.set(key, (b = make())); return b; };
  function shot(t: number, buf: AudioBuffer, vel: number, to: AudioNode, stop = 0, rate = 1) {
    const src = ac!.createBufferSource(), g = gain(vel, to);
    src.buffer = buf; src.playbackRate.value = rate;
    src.connect(g); src.start(t);
    if (stop) { g.gain.setValueAtTime(vel, t + stop); g.gain.setTargetAtTime(0, t + stop, 0.08); src.stop(t + stop + 0.45); }
    src.onended = () => g.disconnect();
  }
  const note = (t: number, inst: Tuned, midi: number, vel: number, to: AudioNode, stop = 0) => shot(t, cached(inst + midi, () => renderNote(ac!, inst, midi)), vel, to, stop);
  const drum = (t: number, d: Drum, vel: number, to: AudioNode = song, rate = 1) => shot(t, cached(d, () => renderDrum(ac!, d)), vel, to, 0, rate);
  /** Tiếng ngân (pad, sáo, kèn): vài dao động lệch nhau, đường bao chậm. */
  function sustain(t: number, inst: 'pad' | 'flute' | 'brass', midi: number, dur: number, vel: number, to: AudioNode) {
    const g = gain(0, to), f = hz(midi), rel = inst === 'pad' ? 0.7 : 0.16, att = inst === 'pad' ? Math.min(0.7, dur * 0.4) : inst === 'flute' ? 0.07 : 0.025;
    const env = g.gain;
    env.setValueAtTime(0, t);
    env.linearRampToValueAtTime(vel, t + att);
    env.setValueAtTime(vel, t + Math.max(att, dur - 0.05));
    env.linearRampToValueAtTime(0, t + dur + rel);
    let out: AudioNode = g;
    if (inst === 'brass') { const lp = filter('lowpass', f * 1.5, 1.2, g); lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 5, t + 0.07); lp.frequency.setTargetAtTime(f * 2.5, t + 0.1, 0.3); out = lp; }
    const oscs = (inst === 'flute' ? [['sine', 1, 0], ['triangle', 2, 3]] : [['sawtooth', 1, -7], ['sawtooth', 1, 7]]) as [OscillatorType, number, number][];
    let vib: OscillatorNode | null = null, depth: GainNode | null = null;
    if (inst !== 'pad') {
      vib = ac!.createOscillator(); depth = ac!.createGain();
      vib.frequency.value = 5.2; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(14, t + 0.5);
      vib.connect(depth); vib.start(t); vib.stop(t + dur + rel);
    }
    oscs.forEach(([type, mul, cents], i) => {
      const o = ac!.createOscillator(), mix = gain(i && inst === 'flute' ? 0.12 : 1, out);
      o.type = type; o.frequency.value = f * mul; o.detune.value = cents;
      depth?.connect(o.detune);
      o.connect(mix); o.start(t); o.stop(t + dur + rel);
      o.onended = () => { mix.disconnect(); if (i) { if (out !== g) out.disconnect(); g.disconnect(); depth?.disconnect(); } };
    });
    if (inst === 'flute') puff(t, 'bandpass', f * 2, f * 2, 3, Math.min(dur, 0.5), vel * 0.5, 0.03, to);
  }

  function play1(t: number, inst: Inst, midi: number, dur: number, vel: number, to: AudioNode, c: Chord) {
    log?.({ t, midi, dur, inst, song: songId, bar, pcs: c.pcs });
    if (inst === 'flute') sustain(t, inst, midi, dur, vel * 0.55, to);
    else if (inst === 'brass') sustain(t, inst, midi, dur, vel * 0.4, to);
    else if (inst === 'pad') sustain(t, inst, midi, dur, vel, to);
    else note(t, inst, midi, vel, to, inst === 'bass' ? dur : 0);
  }

  /** Xếp cả một ô nhịp. Đổi bài và đổi lớp chỉ xảy ra ở đây, đúng ranh giới ô. Trả độ dài ô (s). */
  function scheduleBar(t: number): number {
    const want: SongId = mood === 2 ? 'legend' : mood === 3 ? 'ending' : isle;
    if (want !== songId) { songId = want; bar = 0; }
    const s = SONGS[songId], step = 30 / s.bpm, len = step * 8;
    // vòng: A B, A B biến tấu, rồi (lúc thư giãn) nghỉ vài ô chỉ còn tiếng sóng
    const cycle = s.chords.length * 2 + REST_BARS;
    let pos = bar % cycle;
    if (pos >= s.chords.length * 2 && (mood !== 0 || mapMode)) { bar += cycle - pos; pos = 0; }
    tone2.frequency.setTargetAtTime(14000 - 10500 * night, t, 1);
    if (pos >= s.chords.length * 2) { bar++; return len; }
    const i = pos % s.chords.length, pass = pos < s.chords.length ? 0 : 1, c = chord(s.chords[i]);
    const quiet = night > 0.5 && mood < 2;

    // giai điệu; lượt hai đổi nhạc cụ, thêm láy và bè quãng tám cuối câu
    const lead = pass ? s.alt : s.lead;
    for (const n of parseBar(s.melody[i])) {
      if (quiet && n.step % 2) continue;
      const at = t + n.step * step + (n.step % 2 ? step * 0.08 : 0), dur = n.len * step;
      const vel = (n.step % 4 ? 0.2 : 0.26) * (quiet ? 0.75 : 1);
      if (pass && i % 4 === 0 && n.step === 0) play1(at - 0.07, lead, n.midi - (c.pcs.includes((n.midi + 9) % 12) ? 3 : 5), 0.07, vel * 0.4, song, c);
      play1(at, lead, n.midi, dur, vel, song, c);
      if (songId === 'ending' || songId === 'legend') play1(at, songId === 'legend' ? 'marimba' : 'celesta', songId === 'legend' ? n.midi - 12 : n.midi + 12, dur, vel * 0.35, song, c);
      else if (pass && i % 4 === 3 && n.len > 2) play1(at + step, 'celesta', n.midi + 12, dur - step, vel * 0.3, song, c);
    }
    // đệm
    const tones = [...c.voice, c.voice[0] + 12];
    for (let k = 0, hit = 0; k < 8; k++) {
      const a = s.arp[k];
      if (a === '.' || (quiet && k % 4)) continue;
      const at = t + k * step;
      if (a === 's') c.voice.forEach((m, j) => play1(at + j * 0.018, s.comp, m, step * 2, 0.085, ukeBus, c));
      else play1(at, s.comp, tones[[0, 1, 2, 3, 2, 1][hit % 6]] + (s.comp === 'celesta' ? 12 : 0), step, 0.09, ukeBus, c);
      hit++;
    }
    for (const m of c.voice) play1(t, 'pad', m, len, 0.016 * s.pad * (songId === 'legend' ? 1.3 : 1), padBus, c);
    // bè trầm và bộ gõ của bài
    for (let k = 0; k < 8; k++) if (s.bass[k] !== '.' && !(quiet && k)) play1(t + k * step, 'bass', s.bass[k] === 'f' ? c.root + 7 : c.root, step * (s.bass.includes('..') ? 3 : 0.9), 0.17, song, c);
    for (const [d, p] of Object.entries(s.drums) as [Drum, string][]) {
      for (let k = 0; k < 16; k++) if (p[k] === 'x') drum(t + k * step / 2, d, DRUM_VEL[d] * (quiet ? 0.4 : 1));
    }
    if (mapMode && !s.drums.shaker) for (let k = 1; k < 8; k += 2) drum(t + k * step, 'shaker', 0.05);
    // lớp kéo cá: gõ và bè trầm dồn, càng căng càng dày
    if (mood === 1) {
      for (let k = 0; k < 8; k++) {
        const at = t + k * step;
        play1(at, 'bass', k % 4 === 3 ? c.root + 7 : c.root, step * 0.7, k % 2 ? 0.1 : 0.17, driveBus, c);
        drum(at, 'shaker', 0.12, driveBus);
        if (tense > 0.35) drum(at + step / 2, 'shaker', 0.07, driveBus);
        if (k % 4 === 0) drum(at, 'kick', 0.3, driveBus);
        if (k % 4 === 2) drum(at, 'rim', 0.14, driveBus);
        if (tense > 0.55) play1(at, 'marimba', tones[k % 4] + 12, step, 0.07, driveBus, c);
      }
      if (tense > 0.75) for (let k = 0; k < 4; k++) drum(t + (6 + k / 2) * step, 'tom', 0.14 + 0.04 * k, driveBus, 1 + k * 0.08);
    }
    bar++;
    return len;
  }
  function gull(t: number) {
    const base = rnd(1100, 1400), v = 0.035 * shoreAmt;
    for (let i = 0, n = 2 + Math.floor(rnd(0, 2)); i < n; i++) {
      const s = t + i * 0.32;
      tone(s, base * 0.85, base * 1.25, 0.09, v, sfx, 'triangle', 0.03);
      tone(s + 0.07, base * 1.25, base * 0.8, 0.22, v, sfx, 'triangle', 0.02);
    }
  }
  function schedule(until: number) {
    while (nextBar < until) nextBar += scheduleBar(nextBar);
    // hải âu chỉ bay ban ngày, trời không mưa, không ở đảo băng
    while (nextGull < until) { if (shoreAmt > 0.15 && night < 0.5 && rain < 0.3 && isle !== 'frost') gull(nextGull); nextGull += rnd(7, 16); }
    while (nextCricket < until) {
      const v = 0.022 * night * (1 - clamp01(rain * 3));
      if (v > 0.002 && isle !== 'frost') for (let i = 0; i < 4; i++) tone(nextCricket + i * 0.045, 4300, 4200, 0.032, v, sfx, 'sine', 0.008);
      nextCricket += rnd(0.35, 0.8);
    }
  }

  function build(c: BaseAudioContext) {
    ac = c;
    // Nén rồi chặn mềm: đầu ra không bao giờ vượt 0,95
    const clip = c.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = softLimit(i / 1024 - 1, 0.7, 0.25);
    clip.curve = curve; clip.connect(c.destination);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 8; comp.attack.value = 0.004; comp.release.value = 0.22;
    comp.connect(clip);
    sfx = out = gain(volS, comp); music = gain(volM, comp); duck = gain(1, music);
    storm = gain(1, duck);
    tone2 = filter('lowpass', 14000, 0.4, filter('highpass', 70, 0.6, storm));
    song = gain(MUSIC_LEVEL, tone2);
    const wet = c.createConvolver();
    wet.buffer = impulse(c); wet.connect(gain(0.32, tone2));
    verb = gain(1, filter('highpass', 300, 0.5, wet)); song.connect(verb);
    ukeBus = filter('peaking', 320, 1, song); ukeBus.gain.value = 3;
    padBus = filter('lowpass', 1500, 0.5, filter('highpass', 200, 0.5, song));
    driveBus = gain(0.7, song);

    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (to: AudioNode) => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(); };

    // Sóng: ồn lọc thấp, hai LFO chậm lệch pha cho nhịp vỗ
    waveGain = gain(0, sfx);
    for (const [f, rate, depth] of [[420, 0.11, 0.6], [1500, 0.17, 0.16]] as const) {
      const swell = gain(depth, waveGain), lp = filter('lowpass', f, 0.5, swell), lfo = c.createOscillator(), amt = c.createGain();
      lfo.frequency.value = rate; amt.gain.value = depth * 0.8;
      lfo.connect(amt).connect(swell.gain); lfo.start(); loop(lp);
    }
    // Dây căng: hai răng cưa qua bộ lọc hẹp, rung theo LFO nghe kẽo kẹt
    lineGain = gain(0, sfx);
    const trem = gain(1, lineGain);
    lineFilter = filter('bandpass', 700, 6, trem);
    lineA = c.createOscillator(); lineB = c.createOscillator(); lineLfo = c.createOscillator();
    lineA.type = lineB.type = 'sawtooth'; lineLfo.type = 'triangle';
    lineA.frequency.value = 110; lineB.frequency.value = 113; lineLfo.frequency.value = 9;
    const lfoAmt = c.createGain(); lfoAmt.gain.value = 0.6;
    lineLfo.connect(lfoAmt).connect(trem.gain);
    lineA.connect(lineFilter); lineB.connect(lineFilter);
    lineA.start(); lineB.start(); lineLfo.start();
    reelGain = gain(0.9, sfx);

    // Mưa: lớp rào rào + lớp lộp độp
    rainGain = gain(0, sfx); loop(filter('lowpass', 5200, 0.3, filter('highpass', 900, 0.3, rainGain)));
    dripGain = gain(0, sfx); loop(filter('bandpass', 420, 1.2, dripGain));
    const lfoTo = (param: AudioParam, rate: number, depth: number) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(param); o.start();
    };
    // Gió: ồn dải rộng dập dềnh; đảo băng thêm tiếng hú cộng hưởng
    windGain = gain(0, sfx);
    const gust = gain(1, windGain), windFilter = filter('bandpass', 480, 0.8, gust);
    loop(windFilter); lfoTo(gust.gain, 0.13, 0.5); lfoTo(windFilter.frequency, 0.07, 160);
    howlGain = gain(0, sfx); howlFilter = filter('bandpass', 620, 14, howlGain);
    loop(howlFilter); lfoTo(howlFilter.frequency, 0.09, 190);
    // Máy thuyền lạch bạch: răng cưa trầm bị băm nhịp
    motorGain = gain(0, sfx);
    const chop = gain(0.6, motorGain), muffle = filter('lowpass', 380, 1, chop);
    motorOsc = c.createOscillator(); motorOsc.type = 'sawtooth'; motorOsc.frequency.value = 48; motorOsc.connect(muffle); motorOsc.start();
    motorChop = c.createOscillator(); motorChop.type = 'square'; motorChop.frequency.value = 7;
    const chopAmt = c.createGain(); chopAmt.gain.value = 0.4; motorChop.connect(chopAmt).connect(chop.gain); motorChop.start();
    // Núi lửa ầm ì
    rumbleGain = gain(0, sfx);
    const throb = gain(1, rumbleGain); loop(filter('lowpass', 95, 1.5, throb)); lfoTo(throb.gain, 0.23, 0.55);
  }

  /** Nốt của tiếng động, dựng rải ra ngay sau khi mở tiếng: dựng lúc cần thì khựng đúng khoảnh khắc bắt được cá. */
  const STOCK: [Tuned, number[]][] = [
    ['marimba', [60, 64, 66, 67, 69, 72, 76, 79, 81, 83, 84, 86, 88, 74, 78]], ['celesta', [72, 76, 79, 84, 88, 83, 86, 91, 93, 98, 90]], ['uke', [60, 64, 67, 72]], ['hang', [55, 52, 48, 62, 68, 69]],
  ];
  function stock() {
    const list = STOCK.flatMap(([inst, l]) => l.map((m) => [inst, m] as const));
    const next = () => { const n = list.shift(); if (!n) return; cached(n[0] + n[1], () => renderNote(ac!, n[0], n[1])); setTimeout(next, 60); };
    setTimeout(next, 400);
  }
  const bell = (t: number, inst: Tuned, midi: number, vel: number, r: number) => shot(t, cached(inst + midi, () => renderNote(ac!, inst, midi)), vel, out, 0, r);

  const SFX: Record<Sfx, (t: number, g: number, r: number) => void> = {
    // cá vọt khỏi nước: khối nước bị xé lên + đà trầm + bụi nước; cá càng to (g) càng trầm
    launch: (t, g, r) => {
      const p = r * (1.4 - 0.55 * Math.min(1, g));
      puff(t, 'lowpass', 1100 * p, 220 * p, 0.8, 0.5, 0.75 * g, 0.02);
      puff(t, 'bandpass', 320 * p, 2800 * p, 1.1, 0.55, 0.7 * g, 0.16);
      tone(t, 75 * p, 250 * p, 0.38, 0.4 * g, out, 'sine', 0.09);
      puff(t + 0.18, 'highpass', 3200, 5200, 0.7, 0.45, 0.14 * g, 0.08);
    },
    // bịch ướt vào xô thiếc: tiếng nặng + vành thiếc ngân ngắn (các bội lệch) + giọt nước
    stow: (t, g, r) => {
      tone(t, 170 * r, 68 * r, 0.16, 0.6 * g);
      puff(t, 'lowpass', 1500, 220, 0.8, 0.14, 0.5 * g);
      for (const [f, len, v] of [[540, 0.34, 0.11], [1270, 0.22, 0.07], [2110, 0.13, 0.04]] as const) tone(t + 0.008, f * r, f * r * 0.985, len, v * g, out, 'triangle', 0.002);
      tone(t + 0.11, 480 * r, 900 * r, 0.06, 0.1 * g);
    },
    // hụt: tõm một cái rồi hai nốt đi xuống
    miss: (t, g, r) => {
      tone(t, 460 * r, 140 * r, 0.13, 0.3 * g);
      puff(t, 'lowpass', 1400, 280, 0.7, 0.14, 0.14 * g);
      bell(t + 0.17, 'marimba', 69, 0.24 * g, r); bell(t + 0.33, 'marimba', 64, 0.2 * g, r);
    },
    // nắm xu đổ: 6 tới 9 tiếng, khoảng cách ngắn dần
    coins: (t, g, r) => {
      const n = 6 + Math.floor(rnd(0, 4));
      for (let i = 0, at = t, gap = 0.1; i < n; i++, at += gap, gap *= 0.84) {
        bell(at, 'celesta', [83, 86, 88, 91, 93][(i * 2 + Math.floor(rnd(0, 2))) % 5], (i === n - 1 ? 0.22 : 0.13) * g, r);
        drum(at, 'rim', 0.05 * g, out, rnd(1.7, 2.2) * r);
      }
    },
    charge: (t, g, r) => { tone(t, 220 * r, 520 * r, 0.45, 0.16 * g, out, 'triangle', 0.15); },
    cast: (t, g, r) => { puff(t, 'bandpass', 500 * r, 3200 * r, 1.4, 0.45, 0.6 * g, 0.14); tone(t, 700 * r, 250 * r, 0.3, 0.08 * g); },
    plop: (t, g, r) => { tone(t, 520 * r, 140 * r, 0.16, 0.5 * g); tone(t + 0.07, 300 * r, 700 * r, 0.09, 0.18 * g); puff(t, 'lowpass', 1800, 300, 0.7, 0.2, 0.25 * g); },
    nibble: (t, g, r) => { drum(t, 'rim', 0.22 * g, out, 0.7 * r); tone(t, 620 * r, 420 * r, 0.09, 0.22 * g); drum(t + 0.11, 'rim', 0.14 * g, out, 0.8 * r); tone(t + 0.11, 700 * r, 480 * r, 0.08, 0.16 * g); },
    bite: (t, g, r) => { drum(t, 'taiko', 0.55 * g, out, 1.2 * r); puff(t, 'lowpass', 2400, 250, 0.8, 0.35, 0.45 * g); bell(t + 0.05, 'marimba', 81, 0.4 * g, r); bell(t + 0.16, 'marimba', 86, 0.45 * g, r); bell(t + 0.16, 'celesta', 98, 0.14 * g, r); },
    strike: (t, g, r) => { puff(t, 'bandpass', 900 * r, 3600 * r, 2, 0.18, 0.7 * g, 0.03); tone(t, 180 * r, 420 * r, 0.14, 0.3 * g, out, 'triangle'); },
    warn: (t, g, r) => { for (const d of [0, 0.14]) { bell(t + d, 'marimba', 72, 0.35 * g, r); bell(t + d, 'marimba', 66, 0.3 * g, r); drum(t + d, 'tom', 0.2 * g, out, r); } },
    jump: (t, g, r) => { puff(t, 'bandpass', 700 * r, 2600, 0.9, 0.5, 0.6 * g, 0.05); tone(t, 240 * r, 700 * r, 0.3, 0.2 * g); },
    splash: (t, g, r) => { puff(t, 'lowpass', 4200 * r, 350, 0.6, 0.7, 0.7 * g); puff(t + 0.12, 'highpass', 2500, 4000, 0.7, 0.45, 0.16 * g, 0.08); tone(t, 200 * r, 70, 0.25, 0.3 * g); },
    snap: (t, g, r) => { puff(t, 'highpass', 2200 * r, 1200, 0.8, 0.07, 0.8 * g, 0.001); tone(t, 900 * r, 110, 0.35, 0.3 * g, out, 'triangle'); },
    escape: (t, g, r) => { [67, 64, 60].forEach((m, i) => { bell(t + i * 0.17, 'marimba', m, 0.38 * g, r); bell(t + i * 0.17, 'hang', m - 12, 0.18 * g, r); }); },
    land: (t, g, r) => { puff(t, 'lowpass', 3000, 400, 0.6, 0.35, 0.45 * g); [72, 76, 79, 84].forEach((m, i) => { bell(t + 0.08 + i * 0.09, 'marimba', m, 0.32 * g, r); bell(t + 0.08 + i * 0.09, 'uke', m - 12, 0.2 * g, r); }); },
    coin: (t, g, r) => { bell(t, 'celesta', 83, 0.22 * g, r); bell(t + 0.07, 'celesta', 88, 0.28 * g, r); drum(t, 'rim', 0.06 * g, out, 1.8 * r); },
    buy: (t, g, r) => { puff(t, 'bandpass', 2600, 1800, 3, 0.09, 0.3 * g); [79, 83, 86].forEach((m, i) => bell(t + 0.05 + i * 0.07, 'marimba', m, 0.26 * g, r)); bell(t + 0.19, 'celesta', 91, 0.15 * g, r); },
    click: (t, g, r) => { drum(t, 'rim', 0.18 * g, out, 0.9 * r); tone(t, 520 * r, 330 * r, 0.05, 0.18 * g); },
    open: (t, g, r) => { puff(t, 'bandpass', 600 * r, 1900 * r, 1, 0.22, 0.3 * g, 0.07); tone(t + 0.04, 440 * r, 660 * r, 0.14, 0.16 * g); },
    step: (t, g, r) => { puff(t, 'lowpass', 1300 * r, 300, 0.7, 0.11, 0.8 * g, 0.012); },
    stepWood: (t, g, r) => { tone(t, 170 * r, 110 * r, 0.09, 0.4 * g); puff(t, 'bandpass', 800 * r, 500, 2.5, 0.06, 0.25 * g); },
    meow: (t, g, r) => { tone(t, 520 * r, 820 * r, 0.2, 0.2 * g, out, 'triangle', 0.05); tone(t + 0.17, 820 * r, 470 * r, 0.32, 0.22 * g, out, 'triangle', 0.03); },
    purr: (t, g, r) => { for (let i = 0; i < 22; i++) puff(t + i * 0.043, 'lowpass', 320 * r, 150, 1, 0.04, (i < 11 ? 0.45 : 0.3) * g, 0.012); },
    newfish: (t, g, r) => { [72, 76, 79, 84, 88].forEach((m, i) => { bell(t + i * 0.1, 'celesta', m, 0.24 * g, r); bell(t + i * 0.1, 'marimba', m - 12, 0.2 * g, r); }); },
    thunder: (t, g, r) => {
      puff(t, 'lowpass', 2600, 200, 0.5, 0.25, 0.55 * g, 0.004);
      puff(t + 0.08, 'lowpass', 320 * r, 45, 0.8, 2.6, 0.9 * g, 0.12);
      puff(t + 0.7, 'lowpass', 190 * r, 40, 0.8, 1.8, 0.6 * g, 0.25);
      tone(t + 0.05, 62 * r, 30, 1.6, 0.3 * g, out, 'sine', 0.08);
    },
    page: (t, g, r) => { puff(t, 'bandpass', 2400 * r, 5200 * r, 0.8, 0.16, 0.35 * g, 0.05); puff(t + 0.13, 'highpass', 3000 * r, 2000, 0.7, 0.07, 0.18 * g); },
    quest: (t, g, r) => { [76, 79, 84, 83, 88].forEach((m, i) => bell(t + i * 0.11, 'marimba', m, 0.3 * g, r)); bell(t + 0.44, 'celesta', 88, 0.18 * g, r); },
    board: (t, g, r) => { tone(t, 140 * r, 80, 0.14, 0.45 * g); puff(t, 'bandpass', 600 * r, 300, 2, 0.1, 0.3 * g); tone(t + 0.16, 175 * r, 100, 0.12, 0.3 * g); puff(t + 0.1, 'lowpass', 1600, 300, 0.7, 0.4, 0.3 * g, 0.1); },
    horn: (t, g, r) => { for (const f of [146.8, 185, 220]) { tone(t, f * r * 0.96, f * r, 0.35, 0.13 * g, out, 'sawtooth', 0.12); tone(t + 0.3, f * r, f * r * 0.99, 1.1, 0.12 * g, out, 'sawtooth', 0.15); } },
      // xoáy nước lạ: trầm rền + chuông xa
    omen: (t, g, r) => { drum(t, 'taiko', 0.4 * g, out, 0.6 * r); puff(t, 'bandpass', 180, 900, 2, 2.2, 0.35 * g, 1.2); [62, 69, 68].forEach((m, i) => { bell(t + 0.2 + i * 0.45, 'hang', m, 0.35 * g, r); bell(t + 0.2 + i * 0.45, 'celesta', m + 24, 0.1 * g, r); }); },
    // sang hiệp mới: trống dồn + kèn gầm
    phase: (t, g, r) => { [0, 0.11, 0.2].forEach((d, i) => drum(t + d, 'taiko', (0.3 + 0.15 * i) * g, out, r)); for (const m of [50, 57, 62]) sustain(t + 0.2, 'brass', m, 0.55, 0.1 * g, out); puff(t, 'highpass', 800, 5000, 0.7, 0.45, 0.25 * g, 0.2); },
    firework: (t, g, r) => { puff(t, 'bandpass', 700 * r, 2600 * r, 6, 0.5, 0.3 * g, 0.3); puff(t + 0.55, 'lowpass', 3500 * r, 200, 0.6, 0.6, 0.6 * g); drum(t + 0.55, 'kick', 0.4 * g, out, r); for (let i = 0; i < 18; i++) puff(t + rnd(0.65, 1.5), 'highpass', rnd(3000, 7000), 5000, 1, 0.03, rnd(0.08, 0.2) * g, 0.001); },
    // bắt được huyền thoại: hợp âm khải hoàn
    legend: (t, g, r) => {
      [62, 66, 69, 74].forEach((m, i) => { bell(t + i * 0.14, 'marimba', m + 12, 0.3 * g, r); bell(t + i * 0.14, 'celesta', m + 24, 0.14 * g, r); });
      for (const m of [50, 57, 62, 66, 69]) sustain(t + 0.6, 'brass', m, 1.8, 0.06 * g, out);
      drum(t + 0.6, 'taiko', 0.6 * g, out, r); puff(t + 0.6, 'highpass', 5000, 7000, 0.7, 1.6, 0.14 * g, 0.02);
    },
  };

  if (ctx) build(ctx);
  else if (typeof document !== 'undefined') {
    // Ẩn tab thì dừng hẳn, hiện lại thì chạy tiếp
    document.addEventListener('visibilitychange', () => { if (document.hidden) void (ac as AudioContext | null)?.suspend(); });
    keepAudio(() => ac as AudioContext | null);
  }

  return {
    schedule,
    unlock() {
      if (!ac) { build(new AudioContext()); stock(); nextBar = ac!.currentTime + 0.2; nextGull = ac!.currentTime + 4; nextCricket = ac!.currentTime + 1; }
      if (!ctx) resumeAudio(ac as AudioContext);
    },
    volume(sound, musicVol) {
      volS = clamp(sound, 0, 1); volM = clamp(musicVol, 0, 1);
      if (!ac) return;
      sfx.gain.setTargetAtTime(volS, ac.currentTime, 0.05);
      music.gain.setTargetAtTime(volM, ac.currentTime, 0.05);
    },
    play(s, o) {
      if (!ac || (!ctx && ac.state !== 'running')) return;
      const t = ac.currentTime + 0.005, d = DUCK[s];
      if (d) { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(d[0], t, 0.03); duck.gain.setTargetAtTime(1, t + d[1], 0.4); }
      if (o?.at && ear) {
        // nhánh riêng cho tiếng này: bớt cao khi xa → đặt trái phải → vẫn qua sfx và bộ nén
        const k = spatial(ear, o.at), level = gain(k.gain, sfx), pan = ac.createStereoPanner();
        pan.pan.value = k.pan; pan.connect(level);
        out = filter('lowpass', k.cutoff, 0.5, pan);
      }
      SFX[s](t, o?.gain ?? 1, (o?.rate ?? 1) * rnd(0.97, 1.03));
      out = sfx;
    },
    update(_dt, s) {
      // nhớ cả khi chưa mở tiếng: main dùng lại một object nên phải chép ra
      if (s.ear) { ear ??= { x: 0, z: 0, yaw: 0 }; ear.x = s.ear.x; ear.z = s.ear.z; ear.yaw = s.ear.yaw; } else ear = null;
      if (!ac) return;
      const t = ac.currentTime, tension = clamp(s.tension, 0, 1), reel = Math.min(1.5, Math.abs(s.reel));
      mapMode = s.map; shoreAmt = clamp(s.shore, 0, 1);
      // Sau khi bị treo lâu, không xếp bù dồn dập
      if (nextBar < t) nextBar = t + 0.05;
      if (nextGull < t) nextGull = t + rnd(2, 8);
      // bản main cũ chưa gửi env/isle/boat thì coi như trời quang ở vịnh
      const env = s.env as Env | undefined, boat = clamp01(s.boat);
      isle = s.isle ?? 'bay'; night = clamp01(env?.night ?? 0); rain = clamp01(env?.rain ?? 0);
      const wind = clamp01(env?.wind ?? 0), snow = isle === 'frost';
      if (nextCricket < t) nextCricket = t + 0.1;
      mood = s.mood ?? 0; tense = tension;
      // mưa bão nhường chỗ cho tiếng mưa, đêm êm hơn
      storm.gain.setTargetAtTime((1 - 0.55 * rain) * (1 - 0.3 * night), t, 0.8);
      driveBus.gain.setTargetAtTime(0.5 + 0.7 * tension, t, 0.25);
      schedule(t + 0.3);
      // tuyết rơi gần như không có tiếng
      rainGain.gain.setTargetAtTime(snow ? 0.012 * rain : 0.16 * rain, t, 0.5);
      dripGain.gain.setTargetAtTime(snow ? 0 : 0.2 * rain * rain, t, 0.5);
      windGain.gain.setTargetAtTime(0.02 + 0.3 * wind * wind, t, 0.8);
      howlGain.gain.setTargetAtTime(snow ? 0.12 + 0.3 * wind : 0, t, 0.8);
      motorGain.gain.setTargetAtTime(boat > 0.02 ? 0.05 + 0.1 * boat : 0, t, 0.2);
      motorOsc.frequency.setTargetAtTime(44 + 40 * boat, t, 0.25);
      motorChop.frequency.setTargetAtTime(6 + 12 * boat, t, 0.25);
      rumbleGain.gain.setTargetAtTime(isle === 'ember' ? 0.5 : 0, t, 1);
      waveGain.gain.setTargetAtTime(0.06 + 0.3 * shoreAmt, t, 0.4);
      const k = Math.max(0, (tension - 0.15) / 0.85);
      lineGain.gain.setTargetAtTime(0.16 * k * k, t, 0.06);
      lineA.frequency.setTargetAtTime(90 + 190 * k, t, 0.08);
      lineB.frequency.setTargetAtTime(93 + 198 * k, t, 0.08);
      lineFilter.frequency.setTargetAtTime(500 + 1500 * k, t, 0.08);
      lineLfo.frequency.setTargetAtTime(6 + 20 * k, t, 0.1);
      if (reel > 0.02) {
        if (nextTick < t) nextTick = t;
        while (nextTick < t + 0.07) {
          puff(nextTick, 'bandpass', rnd(2500, 2900), 2400, 5, 0.025, 0.4, 0.001, reelGain);
          tone(nextTick, rnd(1500, 1650), 1100, 0.018, 0.07, reelGain, 'triangle', 0.001);
          nextTick += 1 / (8 + 22 * reel);
        }
      }
    },
  };
}
