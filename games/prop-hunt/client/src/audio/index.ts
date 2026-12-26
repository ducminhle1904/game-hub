// Âm thanh WebAudio: hiệu ứng định vị, vòng lặp, nhạc.
// camYaw theo camera (controls.ts): nhìn = (-sin, -cos), bên phải = (cos, -sin).
import type { AudioApi, SoundKey, Track } from '../contracts.ts';
import type { V3 } from '../../../shared/types.ts';
import { createTrack, type MusicPlayer } from './music.ts';
import { limit } from './limit.ts';
import { keepAudio, resumeAudio } from '@hub/core/audio/unlock.ts';

const MAX_VOICES = 32;
const RANGE = 28;
/** tiếng bước chân và phát bắn: đổi cao độ ngẫu nhiên */
const JITTER = /^(step|bow|scatter|heavy|swing|hit|break)/;

interface Voice { src: AudioBufferSourceNode; gain: GainNode; level: number; nodes: AudioNode[]; dead: boolean }
interface Loop { v: Voice; k: SoundKey; pos: V3; lp: BiquadFilterNode; pan: StereoPannerNode }

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null;
  let master: GainNode, sfx: GainNode, mus: GainNode;
  const buffers = new Map<SoundKey, AudioBuffer[]>();
  const voices: Voice[] = [];
  const loops = new Map<string, Loop>();
  const pendingLoops = new Map<string, { k: SoundKey; pos: V3 }>();
  const ear = { x: 0, y: 0, z: 0, yaw: 0 };
  const vol = { master: 0.8, music: 0.6, sfx: 1 };
  let track: Track | null = null, player: MusicPlayer | null = null, level = 0;
  const at = { gain: 0, pan: 0, cutoff: 0 };

  function spatial(pos: V3, range: number) {
    const dx = pos.x - ear.x, dy = pos.y - ear.y, dz = pos.z - ear.z;
    const flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy);
    const k = Math.max(0, 1 - d / range);
    at.gain = k * k;
    at.pan = flat < 0.3 ? 0 : ((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / flat) * Math.min(0.85, flat / 4);
    at.cutoff = 900 + 17000 * k * k;
  }

  async function load(c: AudioContext) {
    try {
      const manifest: Record<string, string[]> = await (await fetch('/sfx/manifest.json')).json();
      await Promise.all(Object.entries(manifest).map(async ([k, files]) => {
        const list = await Promise.all(files.map(async (f) => c.decodeAudioData(await (await fetch(`/sfx/${f}`)).arrayBuffer())));
        buffers.set(k as SoundKey, list);
      }));
      for (const [id, p] of pendingLoops) api.loop(id, p.k, p.pos);
      pendingLoops.clear();
    } catch (e) {
      console.warn('Không tải được âm thanh', e);
    }
  }

  function kill(v: Voice) {
    if (v.dead || !ctx) return;
    v.dead = true;
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    const t = ctx.currentTime;
    v.gain.gain.setTargetAtTime(0, t, 0.008);
    v.src.stop(t + 0.05);
  }

  /** chiếm một chỗ; bỏ tiếng nhỏ nhất khi đầy */
  function room(level: number) {
    if (voices.length < MAX_VOICES) return true;
    let q = voices[0];
    for (const v of voices) if (v.level < q.level) q = v;
    if (q.level >= level) return false;
    kill(q);
    return true;
  }

  function start(buf: AudioBuffer, level: number, rate: number, chain: AudioNode[]): Voice {
    const c = ctx!;
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buf; src.playbackRate.value = rate; gain.gain.value = level;
    let n: AudioNode = src.connect(gain);
    for (const x of chain) n = n.connect(x);
    n.connect(sfx);
    const v: Voice = { src, gain, level, nodes: [src, gain, ...chain], dead: false };
    voices.push(v);
    src.onended = () => {
      const i = voices.indexOf(v);
      if (i >= 0) voices.splice(i, 1);
      v.dead = true;
      for (const x of v.nodes) x.disconnect();
    };
    return v;
  }

  function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(vol.master, t, 0.03);
    sfx.gain.setTargetAtTime(vol.sfx, t, 0.03);
    mus.gain.setTargetAtTime(vol.music * 0.55, t, 0.03);
  }

  function startMusic() {
    if (!ctx) return;
    player?.stop(ctx.currentTime, 1.5);
    player = track ? createTrack(ctx, mus, track, ctx.currentTime) : null;
    player?.intensity(level);
  }

  const api: AudioApi = {
    unlock() {
      if (ctx) { resumeAudio(ctx); return; }
      ctx = new AudioContext();
      master = ctx.createGain(); sfx = ctx.createGain(); mus = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      sfx.connect(master); mus.connect(master);
      // compressor có bù âm lượng tự động nên nhiều vụ nổ vẫn vượt 1: chặn thêm ở đầu ra.
      // WaveShaper chỉ nhận [-1, 1] nên hạ một nửa trước rồi đường cong nhân lại (đỡ được tới 2.0)
      const half = ctx.createGain(), shaper = ctx.createWaveShaper();
      half.gain.value = 0.5; shaper.curve = Float32Array.from({ length: 4097 }, (_, i) => limit((i / 2048 - 1) * 2));
      master.connect(comp).connect(half).connect(shaper).connect(ctx.destination);
      applyVolumes();
      startMusic();
      setInterval(() => { if (ctx!.state === 'running') player?.pump(ctx!.currentTime + 0.25); }, 60);
      void load(ctx);
    },
    play(k, pos, o) {
      const list = buffers.get(k);
      if (!ctx || !list) return;
      let gain = o?.vol ?? 1;
      const chain: AudioNode[] = [];
      if (pos) {
        spatial(pos, o?.range ?? RANGE);
        gain *= at.gain;
        if (gain < 0.01) return;
      }
      if (!room(gain)) return;
      if (pos) {
        const lp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner();
        lp.type = 'lowpass'; lp.frequency.value = at.cutoff; pan.pan.value = at.pan;
        chain.push(lp, pan);
      }
      const jitter = JITTER.test(k) ? 0.93 + Math.random() * 0.14 : 1;
      start(list[Math.floor(Math.random() * list.length)], gain, (o?.rate ?? 1) * jitter, chain).src.start();
    },
    loop(id, k, pos) {
      const old = loops.get(id);
      pendingLoops.delete(id);
      if (old) {
        if (old.k === k) { if (pos) old.pos = pos; return; }
        kill(old.v); loops.delete(id);
      }
      if (!k || !pos) return;
      const list = buffers.get(k);
      if (!ctx || !list || !room(0.5)) { pendingLoops.set(id, { k, pos }); return; }
      const lp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner();
      lp.type = 'lowpass';
      spatial(pos, RANGE);
      lp.frequency.value = at.cutoff; pan.pan.value = at.pan;
      const v = start(list[0], at.gain * 0.7, 1, [lp, pan]);
      // mức cao để không bị tiếng ngắn đẩy ra
      v.level = 2;
      v.src.loop = true;
      v.src.start();
      loops.set(id, { v, k, pos, lp, pan });
    },
    stopLoops() {
      for (const l of loops.values()) kill(l.v);
      loops.clear(); pendingLoops.clear();
    },
    listener(p, camYaw) {
      ear.x = p.x; ear.y = p.y; ear.z = p.z; ear.yaw = camYaw;
      if (!ctx || !loops.size) return;
      const t = ctx.currentTime;
      for (const l of loops.values()) {
        spatial(l.pos, RANGE);
        l.v.gain.gain.setTargetAtTime(at.gain * 0.7, t, 0.05);
        l.pan.pan.setTargetAtTime(at.pan, t, 0.05);
        l.lp.frequency.setTargetAtTime(at.cutoff, t, 0.05);
      }
    },
    music(t) {
      if (t === track) return;
      track = t;
      startMusic();
    },
    intensity(v) { level = v; player?.intensity(v); },
    volumes(m, mu, s) { vol.master = m; vol.music = mu; vol.sfx = s; applyVolumes(); },
  };
  keepAudio((gesture) => { if (gesture && !ctx) api.unlock(); return ctx; });
  return api;
}
