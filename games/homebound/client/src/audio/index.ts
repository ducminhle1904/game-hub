// Âm thanh: mp3 có sẵn cho tiếng đời thường, Web Audio tổng hợp phần còn lại, kèm nền (rừng ngày, đêm, bão, tàu, menu) và nhạc theo mức căng.
import { softLimit } from '@hub/core/audio/limit.ts';
import { impulse, hz, renderNote, type Tuned } from '@hub/core/audio/synth.ts';
import { keepAudio } from '@hub/core/audio/unlock.ts';
import { clamp } from '@hub/core/math.ts';
import type { Ambience, AudioApi, SoundKey } from '../contracts.ts';
import { synth, type SynthKey } from './synth.ts';

const RANGE = 40, MAX = 24;
/** khoá -> [tên trong sfx/manifest.json, âm lượng, tốc độ phát] */
const FILES: Partial<Record<SoundKey, [string, number, number?]>> = {
  uiHover: ['uiHover', 1], uiClick: ['uiClick', 2.4], uiBack: ['uiBack', 1.2],
  step: ['stepGrass', 1.3], jump: ['jump', 0.35], land: ['land', 1.3], empty: ['empty', 0.5], hitFoe: ['hitProp', 0.7, 1.15], hitGround: ['hitWorld', 1.4],
  foeDie: ['breakSoft', 0.8, 0.8], hurt: ['hurt', 0.8], down: ['death', 0.8], up: ['heal', 0.7], grab: ['pickup', 0.6, 0.7], drop: ['knock', 0.9, 0.6], lowO2: ['alarm', 0.25, 1.2],
  got: ['pickup', 0.45, 1.25], boom: ['grenadeBoom', 0.55], rock: ['breakWood', 0.4, 0.6], stow: ['knock', 0.5, 0.8],
};
/** âm lượng lớp tổng hợp; khoá không ghi thì 0 = chỉ dùng mp3 */
const SYNTHS: Partial<Record<SoundKey, number>> = {
  shot: 0.5, foeTele: 0.7, foeDie: 0.5, creak: 0.55, dock: 0.9, breath: 0.35, drop: 0.5,
  dig: 1.3, got: 0.3, full: 0.4, store: 0.55, put: 0.4, built: 0.7, made: 0.65, plant: 0.55, pick: 0.45, lay: 0.55, eat: 0.6, hop: 0.6, toss: 0.45, boom: 0.6, rock: 0.7, spit: 0.55,
  splash: 0.6, slam: 0.85, roar: 0.8, steal: 0.45, thunder: 0.75, horn: 0.5, shieldUp: 0.55, shieldDown: 0.65, shieldHit: 0.55, douse: 0.5, patch: 0.6, stow: 0.55, flare: 0.65, crash: 0.95,
  liftoff: 0.85, day: 0.45, bag: 0.35, lever: 0.65, splashStep: 1.1,
};

/** `offline`: dựng ngay trên context cho sẵn, để đo độ to; `ready` xong khi mp3 đã nạp */
export function createAudio(offline?: OfflineAudioContext): AudioApi & { readonly ready: Promise<void> } {
  let ctx: BaseAudioContext | null = null, ready = Promise.resolve();
  let master: GainNode, sfx: GainNode, mus: GainNode, hum: GainNode, wind: GainNode, rain: GainNode, birds: GainNode, night: GainNode, siren: GainNode, tense: GainNode, air: BiquadFilterNode;
  const vol = { master: 0.8, music: 0.6, sfx: 1 }, ear = { x: 0, z: 0, yaw: 0 };
  const amb: Ambience = { place: 'menu', night: 0, storm: 0, danger: 0, alarm: 0, power: false };
  let live = 0, next = 0, bar = 0, heard = false;
  const files = new Map<string, AudioBuffer[]>(), made = new Map<string, AudioBuffer>();

  async function load(c: BaseAudioContext) {
    try {
      const list: Record<string, string[]> = await (await fetch('/sfx/manifest.json')).json();
      await Promise.all(Object.values(FILES).map(async ([name]) => {
        files.set(name, await Promise.all((list[name] ?? []).map(async (f) => c.decodeAudioData(await (await fetch(`/sfx/${f}`)).arrayBuffer()))));
      }));
    } catch (e) { console.warn('Không tải được âm thanh', e); }
  }
  const apply = () => {
    if (!ctx) return;
    const t = ctx.currentTime, set = (g: AudioParam, v: number) => g.setTargetAtTime(v, t, 0.6);
    master.gain.setTargetAtTime(vol.master, t, 0.05); sfx.gain.setTargetAtTime(vol.sfx, t, 0.05); mus.gain.setTargetAtTime(vol.music, t, 0.05);
    const out = amb.place === 'reu', st = out ? amb.storm : 0, dn = amb.night, ship = amb.place !== 'reu';
    set(wind.gain, out ? 0.05 + 0.1 * st : 0.015); set(air.frequency, 350 + 900 * st - 150 * dn);
    set(rain.gain, st * 0.14); set(birds.gain, out ? (1 - dn) * (1 - st) * 0.07 : 0); set(night.gain, out ? dn * (1 - st) * 0.035 : 0);
    set(hum.gain, ship ? 0.04 : amb.power ? 0.03 : 0); set(siren.gain, amb.place === 'ship' ? amb.alarm * 0.07 : 0);
    set(tense.gain, amb.danger * amb.danger * 0.5);
  };

  /** một nốt nhạc cụ của core, tính một lần */
  function note(c: BaseAudioContext, inst: Tuned, midi: number, at: number, g: number, out: AudioNode) {
    const key = `${inst}${midi}`;
    let b = made.get(key);
    if (!b) made.set(key, b = renderNote(c, inst, midi));
    const s = c.createBufferSource(), v = c.createGain();
    s.buffer = b; v.gain.value = g; s.connect(v).connect(out); s.start(at);
    s.onended = () => { s.disconnect(); v.disconnect(); };
  }
  // Nhạc hoàng hôn: bốn hợp âm chậm, mỗi ô nhịp 6 giây; lúc căng thêm nhịp bass
  const CHORDS = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 52, 61, 64, 69]];
  function pump(c: BaseAudioContext) {
    if (!offline && c.state !== 'running') return;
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

  function build(c: BaseAudioContext) {
    const comp = c.createDynamicsCompressor(), half = c.createGain(), shaper = c.createWaveShaper();
    comp.threshold.value = -14; comp.ratio.value = 4; half.gain.value = 0.5;
    shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => softLimit((i / 1024 - 1) * 2, 0.8, 0.19));
    const gain = (to: AudioNode, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    master = c.createGain(); master.connect(comp).connect(half).connect(shaper).connect(c.destination);
    sfx = gain(master, 1); mus = gain(master, 1); tense = gain(mus); wind = gain(sfx); rain = gain(sfx); birds = gain(sfx); night = gain(sfx); hum = gain(sfx); siren = gain(sfx);
    const rev = c.createConvolver(), wet = c.createGain();
    rev.buffer = impulse(c); wet.gain.value = 0.35; mus.connect(wet).connect(rev).connect(master);
    const osc = (f: number, to: AudioNode | AudioParam, type: OscillatorType = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to as AudioNode); o.start(); return o; };
    const loop = (b: AudioBuffer, to: AudioNode) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(); };
    const make = (sec: number, f: (i: number, t: number) => number) => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i, i / c.sampleRate) * Math.min(1, i / 2000, (d.length - i) / 2000); return b; };
    // gió: ồn nâu qua bộ lọc, to nhỏ chậm
    let v = 0;
    const brown = make(4, () => (v = (v + 0.04 * (Math.random() * 2 - 1)) * 0.995));
    air = c.createBiquadFilter(); air.type = 'lowpass'; air.connect(wind);
    loop(brown, air);
    const depth = c.createGain(); depth.gain.value = 220; depth.connect(air.frequency); osc(0.09, depth);
    const hiss = c.createBiquadFilter(); hiss.type = 'bandpass'; hiss.frequency.value = 2400; hiss.Q.value = 0.6; hiss.connect(rain);
    loop(make(3, () => Math.random() * 2 - 1), hiss);
    // chim ban ngày, dế ban đêm: hai vòng lặp tính sẵn
    const calls = [[0.6, 2600, 3], [1.1, 3300, 2], [3.4, 2100, 4], [5.9, 2900, 3]];
    loop(make(8, (_, t) => { let x = 0; for (const [at, f, n] of calls) for (let j = 0; j < n; j++) { const u = (t - at - j * 0.13) / 0.09; if (u > 0 && u < 1) x += Math.sin(2 * Math.PI * (f + 500 * u) * u * 0.09) * Math.sin(Math.PI * u) * 0.5; } return x; }), birds);
    loop(make(2, (_, t) => Math.sin(2 * Math.PI * 4300 * t) * (Math.sin(2 * Math.PI * 24 * t) > 0 ? 1 : 0) * Math.max(0, Math.sin(2 * Math.PI * 1.5 * t)) * 0.6), night);
    for (const f of [55, 110.4, 165]) osc(f, hum);
    // còi: hai cao độ luân phiên
    const horn = c.createGain(); horn.gain.value = 0.5; horn.connect(siren);
    const sweep = c.createGain(); sweep.gain.value = 110; const tone = osc(560, horn, 'triangle'); sweep.connect(tone.frequency); osc(0.8, sweep, 'square');
    // đo ngoại tuyến thì để nền im tới khi gọi ambience, đo từng tiếng cho sạch
    if (!offline) apply();
  }
  if (offline) { ctx = offline; build(offline); ready = load(offline); }
  else keepAudio((gesture) => {
    if (ctx || !gesture) return ctx as AudioContext | null;
    const c = ctx = new AudioContext();
    build(c);
    setInterval(() => pump(c), 200);
    ready = load(c);
    return c;
  });

  return {
    get ready() { return ready; },
    play(k, at, o) {
      const c = ctx;
      if (!c || (!offline && c.state !== 'running') || live >= MAX) return;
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
    ambience(a) {
      // chỉ đổi khi lệch đủ nghe, khỏi xếp hàng lệnh mỗi khung
      if (heard && a.place === amb.place && a.power === amb.power && Math.abs(a.night - amb.night) < 0.03 && Math.abs(a.storm - amb.storm) < 0.03 && Math.abs(a.danger - amb.danger) < 0.03 && Math.abs(a.alarm - amb.alarm) < 0.03) return;
      heard = true; Object.assign(amb, a); apply();
      if (offline) pump(offline);
    },
  };
}
