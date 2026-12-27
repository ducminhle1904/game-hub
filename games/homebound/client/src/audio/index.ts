// Âm thanh: mp3 có sẵn cho tiếng đời thường, Web Audio tổng hợp cho súng xung, lõi, mũ, trại, gió và nhạc hoàng hôn.
import { softLimit } from '@hub/core/audio/limit.ts';
import { impulse, hz, renderNote, type Tuned } from '@hub/core/audio/synth.ts';
import { keepAudio } from '@hub/core/audio/unlock.ts';
import { clamp } from '@hub/core/math.ts';
import type { AudioApi, SoundKey } from '../contracts.ts';
import { synth, type SynthKey } from './synth.ts';

const RANGE = 40, MAX = 24;
/** khoá -> [tên trong sfx/manifest.json, âm lượng, tốc độ phát] */
const FILES: Partial<Record<SoundKey, [string, number, number?]>> = {
  uiHover: ['uiHover', 0.3], uiClick: ['uiClick', 0.6], uiBack: ['uiBack', 0.5],
  step: ['stepGrass', 0.3], jump: ['jump', 0.35], land: ['land', 0.5], empty: ['empty', 0.5], hitFoe: ['hitProp', 0.7, 1.15], hitGround: ['hitWorld', 0.35],
  foeDie: ['breakSoft', 0.8, 0.8], hurt: ['hurt', 0.8], down: ['death', 0.8], up: ['heal', 0.7], grab: ['pickup', 0.6, 0.7], drop: ['knock', 0.9, 0.6], lowO2: ['alarm', 0.25, 1.2],
};
const SYNTHS: Partial<Record<SoundKey, number>> = { shot: 0.5, foeTele: 0.7, foeDie: 0.5, creak: 0.55, dock: 0.9, breath: 0.35, drop: 0.5 };

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null, master: GainNode, sfx: GainNode, mus: GainNode, hum: GainNode, wind: GainNode, tense: GainNode, air: BiquadFilterNode;
  const vol = { master: 0.8, music: 0.6, sfx: 1 }, ear = { x: 0, z: 0, yaw: 0 };
  let mood = 0, powered = false, live = 0, next = 0, bar = 0;
  const files = new Map<string, AudioBuffer[]>(), made = new Map<string, AudioBuffer>();

  async function load(c: AudioContext) {
    try {
      const list: Record<string, string[]> = await (await fetch('/sfx/manifest.json')).json();
      await Promise.all(Object.values(FILES).map(async ([name]) => {
        files.set(name, await Promise.all((list[name] ?? []).map(async (f) => c.decodeAudioData(await (await fetch(`/sfx/${f}`)).arrayBuffer()))));
      }));
    } catch (e) { console.warn('Không tải được âm thanh', e); }
  }
  const apply = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(vol.master, t, 0.05); sfx.gain.setTargetAtTime(vol.sfx, t, 0.05); mus.gain.setTargetAtTime(vol.music, t, 0.05);
    wind.gain.setTargetAtTime(0.05 + 0.07 * mood, t, 0.8); air.frequency.setTargetAtTime(350 + 600 * mood, t, 1.5);
    tense.gain.setTargetAtTime(mood * mood * 0.5, t, 0.6); hum.gain.setTargetAtTime(powered ? 0.035 : 0, t, 1.2);
  };

  /** một nốt nhạc cụ của core, tính một lần */
  function note(c: AudioContext, inst: Tuned, midi: number, at: number, g: number, out: AudioNode) {
    const key = `${inst}${midi}`;
    let b = made.get(key);
    if (!b) made.set(key, b = renderNote(c, inst, midi));
    const s = c.createBufferSource(), v = c.createGain();
    s.buffer = b; v.gain.value = g; s.connect(v).connect(out); s.start(at);
    s.onended = () => { s.disconnect(); v.disconnect(); };
  }
  // Nhạc hoàng hôn: bốn hợp âm chậm, mỗi ô nhịp 6 giây; lúc căng thêm nhịp bass
  const CHORDS = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 52, 61, 64, 69]];
  function pump(c: AudioContext) {
    if (c.state !== 'running') return;
    if (next < c.currentTime) next = c.currentTime + 0.1;
    if (next - c.currentTime > 1) return;
    const ch = CHORDS[bar % 4], t = next;
    for (const m of ch.slice(0, 3)) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = Math.random() * 8 - 4;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 2); g.gain.linearRampToValueAtTime(0, t + 7.5);
      o.connect(g).connect(mus); o.start(t); o.stop(t + 7.6);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }
    [1, 3, 5, 8].forEach((beat, i) => { if (Math.random() < 0.75) note(c, i % 2 ? 'celesta' : 'hang', ch[2 + ((bar + i) % 3)] + (i % 2 ? 12 : 0), t + beat * 0.75, i % 2 ? 0.07 : 0.11, mus); });
    for (let i = 0; i < 12; i++) note(c, 'bass', ch[0] - 12, t + i * 0.5, i % 4 ? 0.14 : 0.24, tense);
    next += 6; bar++;
  }

  keepAudio((gesture) => {
    if (ctx || !gesture) return ctx;
    const c = ctx = new AudioContext();
    const comp = c.createDynamicsCompressor(), half = c.createGain(), shaper = c.createWaveShaper();
    comp.threshold.value = -14; comp.ratio.value = 4; half.gain.value = 0.5;
    shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => softLimit((i / 1024 - 1) * 2, 0.8, 0.19));
    master = c.createGain(); sfx = c.createGain(); mus = c.createGain(); hum = c.createGain(); wind = c.createGain(); tense = c.createGain(); air = c.createBiquadFilter();
    master.connect(comp).connect(half).connect(shaper).connect(c.destination);
    sfx.connect(master); mus.connect(master); tense.connect(mus);
    const rev = c.createConvolver(), wet = c.createGain();
    rev.buffer = impulse(c); wet.gain.value = 0.35; mus.connect(wet).connect(rev).connect(master);
    // gió: ồn nâu lặp qua bộ lọc, to nhỏ chậm
    const noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { v = (v + 0.04 * (Math.random() * 2 - 1)) * 0.995; d[i] = v * Math.min(1, i / 2000, (d.length - i) / 2000); }
    const src = c.createBufferSource(), gust = c.createOscillator(), depth = c.createGain();
    src.buffer = noise; src.loop = true; air.type = 'lowpass'; gust.frequency.value = 0.09; depth.gain.value = 220;
    gust.connect(depth).connect(air.frequency); src.connect(air).connect(wind).connect(sfx); src.start(); gust.start();
    hum.gain.value = 0; hum.connect(sfx);
    for (const f of [55, 110.4, 165]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(hum); o.start(); }
    apply();
    setInterval(() => pump(c), 200);
    void load(c);
    return c;
  });

  return {
    play(k, at, o) {
      const c = ctx;
      if (!c || c.state !== 'running' || live >= MAX) return;
      let level = o?.vol ?? 1, pan = 0;
      if (at) {
        const dx = at.x - ear.x, dz = at.z - ear.z, dist = Math.hypot(dx, dz), near = Math.max(0, 1 - dist / RANGE);
        level *= near * near;
        if (level < 0.01) return;
        // người nghe nhìn về (sin, cos), bên phải là (-cos, sin)
        if (dist > 0.3) pan = clamp((-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / dist, -1, 1) * Math.min(0.85, dist / 8);
      }
      const out = c.createGain(), p = c.createStereoPanner();
      out.gain.value = level; p.pan.value = pan; out.connect(p).connect(sfx);
      const rate = (o?.rate ?? 1) * (k.startsWith('ui') || k === 'dock' ? 1 : 0.94 + Math.random() * 0.12);
      let left = 0;
      const start = (buf: AudioBuffer, r: number, g: number) => {
        const s = c.createBufferSource(), v = c.createGain();
        s.buffer = buf; s.playbackRate.value = r; v.gain.value = g; s.connect(v).connect(out);
        left++; live++;
        s.onended = () => { s.disconnect(); v.disconnect(); live--; if (!--left) { out.disconnect(); p.disconnect(); } };
        s.start();
      };
      const f = FILES[k], list = f && files.get(f[0]);
      if (f && list?.length) start(list[Math.floor(Math.random() * list.length)], rate * (f[2] ?? 1), f[1]);
      const g = SYNTHS[k];
      if (g !== undefined) {
        let b = made.get(k);
        if (!b) {
          const data = synth(k as SynthKey, c.sampleRate);
          b = c.createBuffer(1, data.length, c.sampleRate);
          b.getChannelData(0).set(data);
          made.set(k, b);
        }
        start(b, rate, g);
      }
      if (!left) { out.disconnect(); p.disconnect(); }
    },
    listener(p, yaw) { ear.x = p.x; ear.z = p.z; ear.yaw = yaw; },
    volumes(m, mu, s) { vol.master = m; vol.music = mu; vol.sfx = s; apply(); },
    mood(k) { const v = clamp(k, 0, 1); if (Math.abs(v - mood) > 0.02) { mood = v; apply(); } },
    power(on) { if (on !== powered) { powered = on; apply(); } },
  };
}
