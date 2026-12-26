// Âm thanh WebAudio: hiệu ứng định vị theo người nghe, giới hạn số tiếng chồng nhau, nhạc nền theo cảnh.
import { softLimit } from '@hub/core/audio/limit.ts';
import type { AudioApi, Prefs, SoundKey, Track } from '../contracts.ts';
import type { V2 } from '../../../shared/types.ts';
import { cues, type CueCtx } from './events.ts';
import { Music } from './music.ts';
import { SOURCES } from './sounds.ts';
import { render } from './synth.ts';

const MAX_VOICES = 32, RANGE = 26;
/** tiếng báo đòn của quái: bịt tai thì tắt hẳn */
const WARN: ReadonlySet<SoundKey> = new Set(['foeSwing', 'foeShoot', 'foeCast', 'skullFuse']);
interface Voice { k: SoundKey; level: number; src: AudioBufferSourceNode[]; out: GainNode; end: number }

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null, master: GainNode, sfx: GainNode, mus: GainNode, music: Music | null = null;
  let track: Track | null = null;
  /** đang bị tách khỏi nhóm: nhạc 'dark' đè lên bài main.ts chọn */ let apart = false, muffled = false;
  let ears: BiquadFilterNode | null = null;
  const setMusic = () => { const t = apart ? 'dark' : track; if (t) music?.set(t); };
  const vol = { master: 0.8, music: 0.6, sfx: 1 };
  const files = new Map<string, AudioBuffer[]>(), synths = new Map<SoundKey, AudioBuffer>();
  const voices: Voice[] = [];
  const ear = { x: 0, z: 0, yaw: 0 };
  const memo: Pick<CueCtx, 'foes' | 'teles'> = { foes: new Map(), teles: new Map() };

  async function load(c: AudioContext) {
    try {
      const manifest: Record<string, string[]> = await (await fetch('/sfx/manifest.json')).json();
      await Promise.all([...new Set(Object.values(SOURCES).flatMap((s) => s.file ?? []))].map(async (k) => {
        files.set(k, await Promise.all((manifest[k] ?? []).map(async (f) => c.decodeAudioData(await (await fetch(`/sfx/${f}`)).arrayBuffer()))));
      }));
    } catch (e) { console.warn('Không tải được âm thanh', e); }
  }

  function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(vol.master, t, 0.03);
    sfx.gain.setTargetAtTime(vol.sfx, t, 0.03);
    mus.gain.setTargetAtTime(vol.music * 0.6, t, 0.03);
  }

  function drop(i: number) {
    const v = voices[i];
    voices.splice(i, 1);
    v.out.gain.setTargetAtTime(0, ctx!.currentTime, 0.008);
    for (const s of v.src) s.stop(ctx!.currentTime + 0.05);
  }

  function play(k: SoundKey, at?: V2 | null, o?: { vol?: number; rate?: number }) {
    const c = ctx;
    if (!c || (muffled && WARN.has(k))) return;
    let level = o?.vol ?? 1, pan = 0, cutoff = 0;
    if (at) {
      const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / RANGE);
      level *= near * near;
      // camera ở phía (sin yaw, cos yaw) nhìn về người chơi: bên phải màn hình là (cos, -sin)
      pan = d < 0.3 ? 0 : ((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d) * Math.min(0.8, d / 8);
      cutoff = 900 + 17000 * near * near;
      if (level < 0.01) return;
    }
    const s = SOURCES[k], now = c.currentTime;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);
    let same = 0, oldest = -1;
    for (let i = 0; i < voices.length; i++) if (voices[i].k === k) { same++; if (oldest < 0) oldest = i; }
    if (same >= (s.max ?? 3)) drop(oldest);
    else if (voices.length >= MAX_VOICES) {
      let q = 0;
      for (let i = 1; i < voices.length; i++) if (voices[i].level < voices[q].level) q = i;
      if (voices[q].level >= level) return;
      drop(q);
    }
    const out = c.createGain();
    out.gain.value = level;
    if (at) {
      const lp = c.createBiquadFilter(), p = c.createStereoPanner();
      lp.type = 'lowpass'; lp.frequency.value = cutoff; p.pan.value = pan;
      out.connect(lp).connect(p).connect(sfx);
    } else out.connect(sfx);
    const v: Voice = { k, level, src: [], out, end: now };
    const rate = (o?.rate ?? 1) * (k.startsWith('ui') || k === 'solved' || k === 'win' ? 1 : 0.93 + Math.random() * 0.14);
    const start = (buf: AudioBuffer, r: number, g: number) => {
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buf; src.playbackRate.value = r; gain.gain.value = g;
      src.connect(gain).connect(out);
      src.onended = () => { src.disconnect(); gain.disconnect(); };
      src.start();
      v.src.push(src); v.end = Math.max(v.end, now + buf.duration / r);
    };
    const list = s.file ? files.get(s.file) : undefined;
    if (list?.length) start(list[Math.floor(Math.random() * list.length)], rate * (s.rate ?? 1), s.vol ?? 1);
    if (s.synth) {
      let b = synths.get(k);
      if (!b) {
        const data = render(s.synth, c.sampleRate);
        b = c.createBuffer(1, data.length, c.sampleRate);
        b.copyToChannel(data, 0);
        synths.set(k, b);
      }
      start(b, rate, 0.8);
    }
    if (v.src.length) voices.push(v);
  }

  return {
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
      ctx = new AudioContext();
      master = ctx.createGain(); sfx = ctx.createGain(); mus = ctx.createGain();
      // nhiều tiếng chồng nhau vẫn không vỡ: nén rồi chặn đỉnh (WaveShaper chỉ nhận [-1, 1] nên hạ nửa trước)
      const comp = ctx.createDynamicsCompressor(), half = ctx.createGain(), shaper = ctx.createWaveShaper();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      half.gain.value = 0.5; shaper.curve = Float32Array.from({ length: 4097 }, (_, i) => softLimit((i / 2048 - 1) * 2, 0.8, 0.19));
      sfx.connect(master); mus.connect(master);
      ears = ctx.createBiquadFilter();
      ears.type = 'lowpass'; ears.frequency.value = muffled ? 600 : 20000;
      master.connect(ears).connect(comp).connect(half).connect(shaper).connect(ctx.destination);
      applyVolumes();
      music = new Music(ctx, mus);
      setMusic();
      setInterval(() => { if (ctx!.state === 'running') music!.pump(); }, 80);
      void load(ctx);
    },
    play,
    event(e, clsOf, at, me) {
      for (const [k, pos, v, rate] of cues(e, { ...memo, clsOf, at, me })) if (!(muffled && e.k === 'tele')) play(k, pos, { vol: v, rate });
      const was = apart;
      if (e.k === 'wipe') apart = false;
      else if ((e.k === 'taken' || e.k === 'back') && e.id === me) apart = e.k === 'taken';
      // sau gương không có 'taken'
      else if (e.k === 'trick' && e.what === 'mimic' && e.id === me) apart = e.on;
      if (was !== apart) setMusic();
    },
    track(t) { track = t; if (t === 'menu' || t === 'camp') apart = false; setMusic(); },
    muffle(on) {
      // main.ts gọi mỗi khung
      if (on === muffled) return;
      muffled = on;
      ears?.frequency.setTargetAtTime(on ? 600 : 20000, ctx!.currentTime, 0.15);
    },
    listener(p, yaw) { ear.x = p.x; ear.z = p.z; ear.yaw = yaw; },
    volume(p: Prefs) { vol.master = p.master; vol.music = p.music; vol.sfx = p.sfx; applyVolumes(); },
  };
}
