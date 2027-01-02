// Âm thanh WebAudio: hiệu ứng định vị theo người nghe, giới hạn số tiếng chồng nhau, nhạc nền theo cảnh.
import { Mixer } from '@hub/core/audio/mixer.ts';
import { impulse } from '@hub/core/audio/synth.ts';
import type { AudioApi, Prefs, SoundKey, Track } from '../contracts.ts';
import type { V2 } from '../../../shared/types.ts';
import { cues, type CueCtx } from './events.ts';
import { WeaponHits } from '../weapons.ts';
import { Bed } from './bed.ts';
import { Music } from './music.ts';
import { Score, songOf } from './score.ts';
import type { LookId } from '../../../shared/chapters.ts';
import { SOURCES } from './sounds.ts';
import { render } from './synth.ts';

const MAX_VOICES = 32, RANGE = 26;
/** tiếng báo đòn của quái: bịt tai thì tắt hẳn */
const WARN: ReadonlySet<SoundKey> = new Set(['foeSwing', 'foeShoot', 'foeCast', 'warn', 'skullFuse']);
/** tầng dưới đất: có vang; trong đó mấy tầng hang có thêm tiếng nền thu sẵn */
const UNDER: ReadonlySet<LookId> = new Set(['crypt', 'rite', 'throne', 'tide', 'sleep', 'lantern', 'foxden']);
const STEPS: Partial<Record<LookId, SoundKey>> = { grove: 'stepGrass', village: 'stepGrass', river: 'stepWood', fair: 'stepGrass', pass: 'stepGrass' };
/** mét đi được giữa hai tiếng chân */
const STRIDE = 1.5;
interface Voice { k: SoundKey; level: number; src: AudioBufferSourceNode[]; out: GainNode; /** giờ bắt đầu, giờ hết */ at: number; end: number; tag?: string }

export function createAudio(): AudioApi {
  let ctx: AudioContext | null = null, mix: Mixer | null = null, sfx: GainNode, send: GainNode, music: Music | null = null, bed: Bed | null = null, score: Score | null = null;
  /** `look`: tầng đang chơi; `songLook`: tầng gần nhất, để cảnh chuyển giữa hai tầng không đổi bài */ let look: LookId | null = null, songLook: LookId | null = null, last = false;
  let foot: V2 | null = null, walked = 0;
  let under: Parameters<AudioApi['bed']>[0] = null;
  let track: Track | null = null;
  /** đang bị tách khỏi nhóm: nhạc 'dark' đè lên bài main.ts chọn */ let apart = false, muffled = false;
  const setMusic = () => { const t = apart ? 'dark' : track; if (t) score?.set(t, songLook, last); if (bed) bed.sing = t === 'explore' || t === 'menu'; };
  const setBed = () => {
    if (!music) return;
    const cave = !!look && look !== 'foxden' && UNDER.has(look);
    music.drip = !under && !cave; bed!.set(under); score!.cave(cave);
  };
  const vol = { master: 0.8, music: 0.6, sfx: 1 };
  const files = new Map<string, AudioBuffer[]>(), synths = new Map<SoundKey, AudioBuffer>();
  const voices: Voice[] = [];
  const ear = { x: 0, z: 0, yaw: 0 };
  const memo: Pick<CueCtx, 'foes' | 'teles' | 'hits' | 'notes' | 'swings' | 'domes'> = { foes: new Map(), teles: new Map(), domes: new Map(), hits: new WeaponHits() };

  async function load(c: AudioContext) {
    try {
      const manifest: Record<string, string[]> = await (await fetch('/sfx/manifest.json')).json();
      await Promise.all([...new Set(Object.values(SOURCES).flatMap((s) => s.file ?? []))].map(async (k) => {
        files.set(k, await Promise.all((manifest[k] ?? []).map(async (f) => c.decodeAudioData(await (await fetch(`/sfx/${f}`)).arrayBuffer()))));
      }));
    } catch (e) { console.warn('Không tải được âm thanh', e); }
  }
  async function loadOwn(c: AudioContext) {
    await Promise.all([...new Set(Object.values(SOURCES).flatMap((s) => s.own ?? []))].map(async (n) => {
      try {
        const r = await fetch(`/dungeon-audio/sfx/${n}.mp3`);
        if (!r.ok) throw new Error(`${r.status}`);
        files.set(`own/${n}`, [await c.decodeAudioData(await r.arrayBuffer())]);
      } catch (e) { console.warn('Không tải được âm thanh', n, e); }
    }));
  }

  const applyVolumes = () => mix?.volumes(vol.master, vol.music * 0.6, vol.sfx);

  function drop(i: number) {
    const v = voices[i];
    voices.splice(i, 1);
    v.out.gain.setTargetAtTime(0, ctx!.currentTime, 0.008);
    for (const s of v.src) s.stop(ctx!.currentTime + 0.05);
  }

  /** tắt các tiếng có tên bắt đầu bằng `tag`, '' = mọi tiếng có tên */
  function stop(tag: string) {
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].tag?.startsWith(tag)) drop(i);
  }

  function play(k: SoundKey, at?: V2 | null, o?: { vol?: number; rate?: number; delay?: number; tag?: string }) {
    const c = ctx;
    const warn = WARN.has(k);
    if (!c || (muffled && warn)) return false;
    let level = o?.vol ?? 1, pan = 0, cutoff = 0;
    if (at) {
      const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / RANGE);
      // tiếng báo đòn nhỏ dần đều, xa vẫn nghe được
      level *= warn ? near : near * near;
      // camera ở phía (sin yaw, cos yaw) nhìn về người chơi: bên phải màn hình là (cos, -sin)
      pan = d < 0.3 ? 0 : ((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d) * Math.min(0.8, d / 8);
      cutoff = 900 + 17000 * near * near;
      if (level < 0.01) return false;
    }
    const s = SOURCES[k], now = c.currentTime, from = now + (o?.delay ?? 0);
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);
    if (s.gap && voices.some((v) => v.k === k && Math.abs(v.at - from) < s.gap!)) return false;
    let same = 0, oldest = -1;
    for (let i = 0; i < voices.length; i++) if (voices[i].k === k) { same++; if (oldest < 0) oldest = i; }
    if (same >= (s.max ?? 3)) drop(oldest);
    else if (voices.length >= MAX_VOICES) {
      // tiếng báo đòn không bị đẩy ra và không bị từ chối
      let q = -1;
      for (let i = 0; i < voices.length; i++) if (!WARN.has(voices[i].k) && (q < 0 || voices[i].level < voices[q].level)) q = i;
      if (!warn && (q < 0 || voices[q].level >= level)) return false;
      if (q >= 0) drop(q);
    }
    const out = c.createGain();
    out.gain.value = level * (s.gain ?? 1);
    const chain: AudioNode[] = [out];
    if (at) {
      const lp = c.createBiquadFilter(), p = c.createStereoPanner();
      lp.type = 'lowpass'; lp.frequency.value = cutoff; p.pan.value = pan;
      out.connect(lp).connect(p).connect(sfx);
      if (!s.own && look && UNDER.has(look)) p.connect(send);
      chain.push(lp, p);
    } else out.connect(sfx);
    let live = 0;
    const v: Voice = { k, level, src: [], out, at: from, end: from, tag: o?.tag };
    const rate = (o?.rate ?? 1) * (s.fixed || k.startsWith('ui') || k === 'note' || k === 'lyre' || k === 'hitString' || k === 'solved' || k === 'win' || k === 'wipe' || k === 'revive' ? 1 : 0.93 + Math.random() * 0.14);
    const start = (buf: AudioBuffer, r: number, g: number) => {
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buf; src.playbackRate.value = r; gain.gain.value = g;
      src.connect(gain).connect(out);
      src.onended = () => { src.disconnect(); gain.disconnect(); if (!--live) for (const n of chain) n.disconnect(); };
      live++;
      src.start(from);
      v.src.push(src); v.end = Math.max(v.end, from + buf.duration / r);
    };
    const own = s.own && [s.own].flat(), list = own ? files.get(`own/${own[Math.floor(Math.random() * own.length)]}`) : s.file ? files.get(s.file) : undefined;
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
    if (!v.src.length) return false;
    voices.push(v);
    return true;
  }

  return {
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return ctx; }
      ctx = new AudioContext();
      mix = new Mixer(ctx);
      sfx = mix.sfx;
      if (muffled) mix.muffle(true);
      applyVolumes();
      music = new Music(ctx, mix.music);
      bed = new Bed(ctx, mix.music);
      score = new Score(ctx, mix.music, music);
      const verb = ctx.createConvolver();
      verb.buffer = impulse(ctx); send = ctx.createGain(); send.gain.value = 0.18;
      send.connect(verb).connect(sfx);
      setMusic(); setBed();
      setInterval(() => { if (ctx!.state === 'running') { music!.pump(); bed!.pump(); } }, 80);
      void load(ctx); void loadOwn(ctx);
      return ctx;
    },
    play(k, at, o) { play(k, at, o); },
    hush() { stop(''); memo.domes!.clear(); },
    event(e, clsOf, at, me, server) {
      const c: CueCtx = { ...memo, clsOf, at, me, now: performance.now() / 1000, server, stop };
      const list = cues(e, c);
      memo.notes = c.notes; memo.swings = c.swings;
      for (const [k, pos, v, rate, o] of list) if (!(muffled && e.k === 'tele') && play(k, pos, { vol: v, rate, ...o }) && k === 'warn') mix!.duck(0.45, 0.75);
      const was = apart;
      if (e.k === 'wipe') apart = false;
      else if ((e.k === 'taken' || e.k === 'back') && e.id === me) apart = e.k === 'taken';
      // sau gương không có 'taken'
      else if (e.k === 'trick' && e.what === 'mimic' && e.id === me) apart = e.on;
      if (was !== apart) setMusic();
    },
    track(t, end = false) { track = t; last = end; if (t === 'menu' || t === 'camp') apart = false; setMusic(); },
    muffle(on) {
      // main.ts gọi mỗi khung
      if (on === muffled) return;
      muffled = on;
      mix?.muffle(on);
    },
    place(next, tracks) {
      if (next !== look) {
        look = next;
        if (next) { songLook = next; setMusic(); }
        setBed();
      }
      if (next && tracks) score?.prefetch(tracks.flatMap((t) => (t === 'boss' ? [songOf(t, next), songOf(t, next, true)] : [songOf(t, next)])));
    },
    walk(p) {
      // camera nhảy, dịch chuyển: đếm lại từ đầu
      const d = p && foot ? Math.hypot(p.x - foot.x, p.z - foot.z) : 0;
      foot = p && { x: p.x, z: p.z };
      if (!p || d > 1) { walked = 0; return; }
      if ((walked += d) < STRIDE || !look) return;
      walked -= STRIDE;
      play(STEPS[look] ?? 'step');
    },
    bed(b) { if (b !== under) { under = b; setBed(); } },
    duck(to, sec) { mix?.duck(to, sec); },
    listener(p, yaw) { ear.x = p.x; ear.z = p.z; ear.yaw = yaw; },
    volume(p: Prefs) { vol.master = p.master; vol.music = p.music; vol.sfx = p.sfx; applyVolumes(); },
  };
}
