// Nhạc thu sẵn ở /dungeon-audio/music và tiếng nền hang. Tải khi cần, lặp liền mạch theo music.json; chỗ chưa có bài (hay tải hỏng) thì nhạc tổng hợp ở music.ts lo.
import type { Track } from '../contracts.ts';
import type { LookId } from '../../../shared/chapters.ts';

const DIR = '/dungeon-audio', FADE = 1.5, CAVE_FADE = 3;
const FLOOR: Partial<Record<LookId, [explore: string, fight: string, boss?: string]>> = {
  crypt: ['greek', 'pursuit'], rite: ['calm', 'pursuit'], throne: ['calm', 'pursuit'], tide: ['temple', 'qazi'], lantern: ['temple', 'qazi'],
  sleep: ['shrine', 'pursuit'], grove: ['forest', 'pursuit'], river: ['forest', 'qazi'], village: ['forest', 'pursuit'],
  fair: ['matsuri', 'ninja'], pass: ['mountain', 'taiko'], foxden: ['foxden', 'ninja', 'kotoBoss'],
};
/** Bài của cảnh, null = nhạc tổng hợp. */
export function songOf(track: Track, look: LookId | null, last = false): string | null {
  if (track === 'menu' || track === 'camp') return 'greek';
  const f = look && FLOOR[look];
  if (!f || track === 'dark') return null;
  return track === 'explore' ? f[0] : track === 'fight' || track === 'wake' ? f[1] : track === 'sleep' ? 'shrine' : track === 'puzzle' ? 'mystic' : last ? 'epicBoss' : (f[2] ?? 'greekBoss');
}
/** âm lượng từng bài (file -18 LUFS), đo qua Mixer ở mức mặc định: đi, giải đố -30, đánh -27, trùm -25; tiếng hang -38 */
export const SONG_GAIN: Record<string, number> = { greek: 0.87, calm: 0.87, mystic: 0.87, temple: 0.87, shrine: 0.87, forest: 0.87, pursuit: 1.23, qazi: 1.23, greekBoss: 1.55, epicBoss: 1.55, cave: 0.35, matsuri: 0.87, mountain: 0.87, foxden: 0.87, ninja: 1.23, taiko: 1.23, kotoBoss: 1.55 };

interface Voice { name: string; src: AudioBufferSourceNode; out: GainNode; at: number; from: number; start: number; end: number }
const curve = (f: (x: number) => number, k = 1) => Float32Array.from({ length: 33 }, (_, i) => f((i / 32) * Math.PI / 2) * k);

export class Score {
  private c: AudioContext; private dest: AudioNode; private synth: { set(t: Track | null): void };
  private cur: Voice | null = null; private hum: Voice | null = null; private wantHum = false;
  private want: string | null = null; private track: Track | null = null;
  private points: Promise<Record<string, { start: number; end: number }>> | null = null;
  private bytes = new Map<string, Promise<ArrayBuffer>>(); private decoding = new Map<string, Promise<AudioBuffer>>();
  /** chỉ giữ bài đang chơi và bài trước: giải mã ra 40 đến 90 MB */ private kept = new Map<string, AudioBuffer>();
  private resume = new Map<string, number>(); private queue = Promise.resolve();
  constructor(c: AudioContext, dest: AudioNode, synth: { set(t: Track | null): void }) { this.c = c; this.dest = dest; this.synth = synth; }

  set(track: Track, look: LookId | null, last = false): void {
    this.track = track;
    const name = (this.want = songOf(track, look, last));
    if (!name) { this.stop(); this.synth.set(track); return; }
    if (this.cur?.name === name) return;
    const ready = this.kept.get(name);
    if (ready) { void this.loop().then((p) => { if (this.want === name && this.cur?.name !== name) this.start(name, ready, p[name]); }); return; }
    void Promise.all([this.decode(name), this.loop()]).then(([b, p]) => {
      // bài khác đã được gọi trong lúc tải thì thôi
      if (this.want === name && this.cur?.name !== name) this.start(name, b, p[name]);
    }).catch((e) => {
      console.warn('Không tải được nhạc', name, e);
      if (this.want === name) { this.stop(); this.synth.set(this.track); }
    });
  }

  /** tải sẵn byte (chưa giải mã), lần lượt từng bài */
  prefetch(names: (string | null)[]): void {
    for (const n of new Set(names)) if (n) this.queue = this.queue.then(() => this.fetch(n)).then(() => {}, () => {});
  }

  /** tiếng nền hang, nằm dưới nhạc */
  cave(on: boolean): void {
    if (on === this.wantHum) return;
    this.wantHum = on;
    if (!on) { if (this.hum) this.fade(this.hum, CAVE_FADE); this.hum = null; return; }
    void Promise.all([this.decode('cave'), this.loop()]).then(([b, p]) => {
      if (this.wantHum && !this.hum) this.hum = this.voice('cave', b, p.cave, CAVE_FADE, 0);
    }).catch((e) => console.warn('Không tải được tiếng hang', e));
  }

  private loop() {
    return (this.points ??= fetch(`${DIR}/music.json`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).catch((e) => { this.points = null; throw e; }));
  }
  private fetch(name: string): Promise<ArrayBuffer> {
    let p = this.bytes.get(name);
    if (!p) {
      p = fetch(`${DIR}/music/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); });
      this.bytes.set(name, p);
      p.catch(() => this.bytes.delete(name));
    }
    return p;
  }
  private decode(name: string): Promise<AudioBuffer> {
    let p = this.decoding.get(name);
    if (!p) {
      // decodeAudioData lấy mất mảng đưa vào: đưa bản chép để còn giữ byte
      p = this.fetch(name).then((b) => this.c.decodeAudioData(b.slice(0))).finally(() => this.decoding.delete(name));
      this.decoding.set(name, p);
    }
    return p;
  }
  private start(name: string, buf: AudioBuffer, points: { start: number; end: number }): void {
    const prev = this.cur?.name;
    this.synth.set(null);
    this.stop();
    this.cur = this.voice(name, buf, points, FADE, this.resume.get(name) ?? 0);
    for (const k of this.kept.keys()) if (k !== prev) this.kept.delete(k);
    this.kept.set(name, buf);
  }
  private voice(name: string, buffer: AudioBuffer, { start, end }: { start: number; end: number }, sec: number, from: number): Voice {
    const c = this.c, now = c.currentTime, src = c.createBufferSource(), up = c.createGain(), out = c.createGain();
    src.buffer = buffer; src.loop = true; src.loopStart = start; src.loopEnd = end;
    up.gain.setValueCurveAtTime(curve(Math.sin, SONG_GAIN[name]), now, sec);
    src.connect(up).connect(out).connect(this.dest);
    src.onended = () => { src.disconnect(); up.disconnect(); out.disconnect(); };
    src.start(now, from);
    return { name, src, out, at: now, from, start, end };
  }
  private fade(v: Voice, sec: number): void {
    const now = this.c.currentTime;
    v.out.gain.setValueCurveAtTime(curve(Math.cos), now, sec);
    v.src.stop(now + sec);
  }
  private stop(): void {
    const v = this.cur;
    if (!v) return;
    // bài trùm lần sau đánh lại từ đầu
    if (!v.name.endsWith('Boss')) this.resume.set(v.name, this.position(v));
    this.fade(v, FADE);
    this.cur = null;
  }
  private position(v: Voice): number {
    const t = v.from + this.c.currentTime - v.at;
    return t < v.end ? t : v.start + ((t - v.start) % (v.end - v.start));
  }
}
