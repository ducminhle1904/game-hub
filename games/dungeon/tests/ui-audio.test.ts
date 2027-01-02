import { existsSync, readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { cues, type CueCtx } from '../client/src/audio/events.ts';
import { createAudio } from '../client/src/audio/index.ts';
import { Score, SONG_GAIN, songOf } from '../client/src/audio/score.ts';
import type { LookId } from '../shared/chapters.ts';
import { SOURCES } from '../client/src/audio/sounds.ts';
import { render } from '../client/src/audio/synth.ts';
import { fallOf } from '../shared/chapters.ts';
import { createUI, titles } from '../client/src/ui/index.ts';
import type { UIHandlers } from '../client/src/contracts.ts';
import { progress, recordRun } from '../hub/progress.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { CLASS_IDS } from '../shared/config.ts';
import { PF, type GameEvent, type ObjKind, type RunStats, type TrickId } from '../shared/types.ts';
import type { SoundKey } from '../client/src/contracts.ts';
import { CUES } from '../shared/tricks.ts';
import { TRICK_TEXT, trickCard } from '../client/src/ui/tricks.ts';

const manifest: Record<string, string[]> = JSON.parse(readFileSync(new URL('../../../packages/assets/public/sfx/manifest.json', import.meta.url), 'utf8'));
afterAll(() => vi.unstubAllGlobals());

describe('âm thanh', () => {
  it('mọi SoundKey có nguồn phát được', () => {
    for (const [k, s] of Object.entries(SOURCES)) {
      expect(s.file || s.synth || s.own, k).toBeTruthy();
      if (s.file) expect(manifest[s.file]?.length, `${k} -> ${s.file}`).toBeGreaterThan(0);
      if (s.synth) {
        const data = render(s.synth, 22050);
        let peak = 0, finite = true;
        for (const v of data) { finite &&= Number.isFinite(v); peak = Math.max(peak, Math.abs(v)); }
        expect(finite, k).toBe(true);
        expect(peak, k).toBeGreaterThan(0.03);
        expect(peak, k).toBeLessThanOrEqual(0.951);
      }
    }
  });

  const o = (kind: ObjKind, st: number): GameEvent => ({ k: 'obj', o: { id: 1, kind, x: 0, z: 0, r: 0, st, v: 0, room: 0 } });
  const base = { x: 1, z: 2 }, shape = { k: 'circle', r: 5 } as const;
  const events: GameEvent[] = [
    ...(['a', 'b', 'q', 'r'] as const).map((s): GameEvent => ({ k: 'skill', id: 1, s, n: 2, q: 0, ax: 0, az: 0, ...base })),
    { k: 'dash', id: 1, q: 0 }, { k: 'proj', pid: 1, by: -3, q: 0, look: 'bolt', yaw: 0, speed: 1, range: 1, ...base }, { k: 'projEnd', pid: 1, hit: false, ...base },
    { k: 'tele', tid: 1, kind: 'danger', shape, yaw: 0, t0: 0, t1: 1, ...base }, { k: 'tele', tid: 2, kind: 'stack', shape, yaw: 0, t0: 0, t1: 1, ...base }, { k: 'teleEnd', tid: 1, hit: true }, { k: 'teleEnd', tid: 99, hit: true },
    ...(['oil', 'fire', 'spring', 'rain', 'frost'] as const).map((kind): GameEvent => ({ k: 'zone', zid: 1, kind, r: 2, until: 1, ...base })), { k: 'zoneEnd', zid: 1 },
    { k: 'hit', id: 9, dmg: 5, by: 1, kill: true, ...base }, ...(['conduct', 'freeze', 'shatter', 'blaze', 'crit', 'rupture', 'resonate', 'wire', 'slam'] as const).map((kind): GameEvent => ({ k: 'react', id: 9, kind, duo: true, by: 1, ...base })),
    { k: 'hurt', id: 1, dmg: 5, ...base }, { k: 'hurt', id: 2, dmg: 5, blocked: true, ...base }, { k: 'heal', id: 1, n: 10, by: 2 }, { k: 'down', id: 1 }, { k: 'ghost', id: 1 }, { k: 'up', id: 1, by: 2 },
    { k: 'spawn', id: 9, kind: 'skull', yaw: 0, ...base }, { k: 'eatk', id: 9, n: 0, dur: 1 }, { k: 'stagger', id: 9, dur: 1 },
    ...(['intro', 'phase', 'split', 'join', 'dead'] as const).map((what): GameEvent => ({ k: 'boss', id: 9, what, n: 1 })),
    { k: 'throw', obj: 1, id: 1, fx: 0, fz: 0, dur: 1, ...base }, { k: 'boom', r: 3, ...base },
    ...(['door', 'plate', 'crate', 'oil', 'barrel', 'mirror', 'beam', 'crystal', 'altar', 'lever', 'brazier', 'chest', 'camp', 'stairs', 'crack', 'heart'] as const).flatMap((k) => [0, 1, 2].map((st) => o(k, st))),
    { k: 'use', id: 1, obj: 1 }, { k: 'spike', i: 0 }, ...(['enter', 'wave', 'clear', 'solved', 'hint'] as const).map((what): GameEvent => ({ k: 'room', id: 1, what, n: 0 })),
    { k: 'wipe', souls: 2 }, { k: 'mark', id: 1, e: 0, ...base }, { k: 'emote', id: 1, n: 0 },
  ];

  it('mọi GameEvent ra tiếng hợp lệ, không ném lỗi', () => {
    const ctx: CueCtx = { clsOf: () => 'warrior', at: () => null, me: 1, foes: new Map(), teles: new Map() };
    for (const cls of CLASS_IDS) for (const e of events) for (const [k] of cues(e, { ...ctx, clsOf: () => cls })) expect(SOURCES[k], `${e.k} -> ${k}`).toBeTruthy();
    const audio = createAudio();
    for (const e of events) expect(() => audio.event(e, () => 'mage', () => ({ x: 0, z: 0 }), 1)).not.toThrow();
  });

  it('bộ chiêu mới: tiếng kéo dài tắt khi huỷ, vòm đỡ đòn, hất tung rồi rơi', () => {
    const stopped: string[] = [], ctx: CueCtx = { clsOf: () => 'heracles', at: () => ({ x: 0, z: 0 }), me: 1, now: 10, server: 100, domes: new Map(), stop: (t) => stopped.push(t), foes: new Map(), teles: new Map() };
    const keys = (e: GameEvent) => cues(e, ctx).map(([k]) => k);
    const hurt: GameEvent = { k: 'hurt', id: 2, dmg: 0, blocked: true, ...base };
    expect(keys({ k: 'skill', id: 1, s: 'r', n: 0, q: 0, ax: 0, az: 0, ...base })).toEqual([]);
    expect(keys({ k: 'dome', id: 1, r: 6.5, until: 101.8, ...base })).toEqual(['dome']);
    expect(keys(hurt)).toEqual(['domeBlock']);
    expect(keys({ k: 'dome', id: 1, r: 6.5, until: 100, ...base })).toEqual([]);
    expect(stopped).toContain('dome:1');
    expect(keys(hurt)).toEqual(['shieldHit']);
    expect(keys({ k: 'train', id: 1, t0: 100, until: 100 })).toEqual([]);
    expect(stopped).toContain('train:1');
    expect(cues({ k: 'leap', id: 9, tid: 0, toss: true, x: 0, z: 0, tx: 0, tz: 0, fx: 0, fz: 0, t0: 100, t1: 100.8, up: 1.7 } as GameEvent, ctx).map(([k, , , , o]) => [k, Math.round((o?.delay ?? 0) * 10)])).toEqual([['tossUp', 0], ['tossDown', 8]]);
    expect(keys({ k: 'beat', id: 1, n: 3, ...base })).toEqual(['beatRing']);
  });

  it('sự kiện của các trò ra đúng tiếng', () => {
    const ctx: CueCtx = { clsOf: () => 'warrior', at: () => ({ x: 5, z: 6 }), me: 1, foes: new Map(), teles: new Map() };
    const keys = (e: GameEvent) => cues(e, ctx).map(([k]) => k);
    const cases: [GameEvent, SoundKey[]][] = [
      [{ k: 'bell', id: 1, t1: 2, how: 'cell', ...base }, ['bell']], [{ k: 'taken', id: 2, ...base }, ['taken']], [{ k: 'back', id: 2, how: 'free', ...base }, ['back']],
      [{ k: 'gate', id: 1, ok: true, left: 1 }, ['gateOk']], [{ k: 'gate', id: 1, ok: false, left: 1 }, ['gateBad']], [{ k: 'guide', by: 2, id: 1, obj: 3 }, ['guide']], [{ k: 'guide', by: 2, id: 3, obj: 3 }, []],
      [{ k: 'knock', obj: 3, id: 2 }, ['knock']], [o('coffin', 1), ['coffinBreak']], [o('coffin', 0), []], [{ k: 'crackOpen', obj: 3, full: true }, []], [o('grate', 0), ['grate']],
      [{ k: 'snuff', obj: 3, left: 2 }, ['snuff']], [{ k: 'unmask', id: 9, pid: 2, by: 1, ...base }, ['unmask']], [{ k: 'puff', id: -1, ...base }, ['puff']], [{ k: 'swap', a: 1, b: 2 }, ['swap']],
      [{ k: 'cloth', id: 1, on: true }, ['clothOn']], [{ k: 'cloth', id: 1, on: false }, ['clothOff']], [{ k: 'cross', id: 1, realm: 2, ...base }, ['cross']], [{ k: 'whisper', id: 2, boon: 'pact' }, ['whisper']],
      [{ k: 'trick', what: 'blind', on: true, id: 1 }, ['heartbeat']], [{ k: 'trick', what: 'blind', on: true, id: 2 }, []],
    ];
    for (const [e, want] of cases) expect(keys(e), e.k).toEqual(want);
    // cue theo số thứ tự trong CUES, định vị tại cổng
    CUES.forEach((c, n) => expect(cues({ k: 'cue', n, x: 3, z: 4, led: false, obj: 7 }, ctx)).toEqual([[`cue${c.id[0].toUpperCase()}${c.id.slice(1)}`, { x: 3, z: 4 }]]));
  });

  it('món đổi trạng thái thì kêu đúng một tiếng tại chỗ món', () => {
    const ctx: CueCtx = { clsOf: () => 'warrior', at: () => null, me: 1, foes: new Map(), teles: new Map() };
    const loud: [ObjKind, number, SoundKey][] = [
      ['door', 0, 'doorOpen'], ['plate', 1, 'plate'], ['mirror', 0, 'mirror'], ['crystal', 1, 'crystal'], ['lever', 1, 'lever'], ['brazier', 1, 'brazier'], ['chest', 1, 'chest'], ['camp', 1, 'camp'],
      ['stairs', 1, 'stairs'], ['crack', 1, 'break'], ['heart', 2, 'heart'], ['crate', 1, 'carry'], ['oil', 1, 'carry'], ['barrel', 1, 'carry'], ['oil', 2, 'break'], ['barrel', 2, 'break'],
    ];
    for (const [kind, st, k] of loud) expect(cues(o(kind, st), ctx).map(([key, at]) => [key, at]), `${kind} ${st}`).toEqual([[k, { x: 0, z: 0 }]]);
    // đã kêu ở chỗ khác, hoặc chỉ trở về trạng thái nghỉ
    const quiet: [ObjKind, number][] = [['door', 1], ['plate', 0], ['crystal', 0], ['lever', 0], ['brazier', 0], ['crate', 0], ['oil', 0], ['barrel', 0], ['gate', 1], ['candle', 0], ['glass', 2], ['cloth', 1], ['coffin', 2]];
    for (const [kind, st] of quiet) expect(cues(o(kind, st), ctx), `${kind} ${st}`).toEqual([]);
  });

  it('phát được khi đã mở tiếng', async () => {
    const node = (): any => new Proxy({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), threshold: param(), ratio: param(), attack: param(), release: param() } as any, {
      get: (t, p) => (p in t ? t[p] : p === 'connect' ? (n: unknown) => n : () => {}), set: (t, p, v) => { t[p] = v; return true; },
    });
    const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setValueCurveAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
    let started = 0;
    vi.stubGlobal('AudioContext', class {
      currentTime = 0; sampleRate = 8000; state = 'running'; destination = node();
      createBuffer(_: number, len: number, sr: number) { const d = new Float32Array(len); return { duration: len / sr, getChannelData: () => d, copyToChannel() {} }; }
      createBufferSource() { const n = node(); n.start = () => { started++; }; return n; }
      createGain = node; createBiquadFilter = () => node(); createStereoPanner = node; createWaveShaper = node; createDynamicsCompressor = node; createOscillator = node; createConvolver = node;
      decodeAudioData = async () => ({ duration: 1 });
    });
    // chỉ file hiệu ứng riêng là tải được
    vi.stubGlobal('fetch', async (url: string) => { if (!url.startsWith('/dungeon-audio/sfx/')) throw new Error('không tải trong test'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; });
    vi.useFakeTimers();
    const audio = createAudio();
    audio.unlock();
    await vi.advanceTimersByTimeAsync(10);
    for (const t of ['menu', 'explore', 'fight', 'puzzle', 'boss', 'camp', 'dark'] as const) { audio.track(t); vi.advanceTimersByTime(400); }
    for (const e of events) expect(() => audio.event(e, () => 'mage', () => ({ x: 0, z: 0 }), 1)).not.toThrow();
    for (let i = 0; i < 10; i++) audio.play('solved');
    expect(started).toBeGreaterThan(20);
    const count = (fn: () => void) => { const n = started; fn(); return started - n; };
    audio.muffle(true);
    for (const k of ['foeSwing', 'foeShoot', 'foeCast', 'warn', 'skullFuse'] as const) expect(count(() => audio.play(k)), k).toBe(0);
    expect(count(() => audio.event({ k: 'tele', tid: 5, kind: 'stack', shape, yaw: 0, t0: 0, t1: 1, ...base }, () => 'mage', () => null, 1))).toBe(0);
    expect(count(() => audio.play('bell'))).toBeGreaterThan(0);
    audio.muffle(false);
    expect(count(() => audio.play('foeCast'))).toBeGreaterThan(0);
    // đủ 32 tiếng to đang kêu: tiếng thường nhỏ hơn bị từ chối, tiếng báo đòn thì không
    for (const k of Object.keys(SOURCES) as SoundKey[]) if (!['foeSwing', 'foeShoot', 'foeCast', 'warn', 'skullFuse', 'mark'].includes(k)) for (let i = 0; i < 2; i++) audio.play(k, null, { vol: 2 });
    expect(count(() => audio.play('mark', null, { vol: 0.1 }))).toBe(0);
    expect(count(() => audio.play('warn', { x: 20, z: 0 }, { vol: 0.1 }))).toBeGreaterThan(0);
    vi.useRealTimers();
  });
});

const LOOKS_ALL: LookId[] = ['crypt', 'rite', 'throne', 'tide', 'sleep', 'lantern', 'grove', 'river', 'village', 'fair', 'pass', 'foxden'];
const TRACK_ALL = ['menu', 'camp', 'explore', 'fight', 'wake', 'sleep', 'puzzle', 'boss', 'dark'] as const;
/** context giả đủ cho Score: ghi lại bài nào đã phát */
function fakeScore(get: (url: string) => Promise<unknown>) {
  const param = () => ({ value: 0, setValueCurveAtTime() {} }), started: string[] = [], synth: (string | null)[] = [];
  const node = () => ({ gain: param(), connect: (n: unknown) => n, disconnect() {} });
  const c = { currentTime: 0, createGain: node, createBufferSource: () => { const s = { ...node(), buffer: null as any, start() { started.push(s.buffer.name); }, stop() {} }; return s; }, decodeAudioData: async (b: any) => ({ name: b.name }) };
  vi.stubGlobal('fetch', async (url: string) => {
    await get(url);
    const name = /([^/]+)\.mp3$/.exec(url)?.[1];
    return { ok: true, json: async () => Object.fromEntries(Object.keys(SONG_GAIN).map((k) => [k, { start: 1, end: 9 }])), arrayBuffer: async () => ({ name, slice: () => ({ name }) }) };
  });
  return { score: new Score(c as unknown as AudioContext, node() as unknown as AudioNode, { set: (t) => { synth.push(t); } }), started, synth };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

describe('nhạc thu sẵn', () => {
  it('mỗi diện mạo, mỗi cảnh ra đúng bài', () => {
    const table = Object.fromEntries(LOOKS_ALL.map((l) => [l, TRACK_ALL.map((t) => songOf(t, l) ?? '-').join(' ')]));
    const row = (e: string, f: string, boss = 'greekBoss') => `greek greek ${e} ${f} ${f} shrine mystic ${boss} -`;
    expect(table).toEqual({
      crypt: row('greek', 'pursuit'), rite: row('calm', 'pursuit'), throne: row('calm', 'pursuit'), tide: row('temple', 'qazi'), lantern: row('temple', 'qazi'),
      sleep: row('shrine', 'pursuit'), grove: row('forest', 'pursuit'), river: row('forest', 'qazi'), village: row('forest', 'pursuit'),
      fair: row('matsuri', 'ninja'), pass: row('mountain', 'taiko'), foxden: row('foxden', 'ninja', 'kotoBoss'),
    });
    expect([songOf('boss', 'crypt', true), songOf('boss', 'foxden', true), songOf('menu', null), songOf('fight', null)]).toEqual(['epicBoss', 'epicBoss', 'greek', null]);
    for (const l of LOOKS_ALL) for (const t of TRACK_ALL) for (const end of [false, true]) { const n = songOf(t, l, end); if (n) expect(SONG_GAIN[n], n).toBeGreaterThan(0); }
  });

  it('bài tải chậm mà cảnh đã đổi thì không phát', async () => {
    let release = () => {};
    const slow = new Promise<void>((r) => { release = r; });
    const { score, started } = fakeScore((url) => (url.includes('pursuit') ? slow : Promise.resolve()));
    score.set('fight', 'crypt');
    score.set('puzzle', 'crypt');
    await settle();
    release();
    await settle();
    expect(started).toEqual(['mystic']);
  });

  it('tải hỏng thì phát nhạc tổng hợp, đang tải thì chưa', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { score, started, synth } = fakeScore((url) => (url.includes('greek.mp3') ? Promise.reject(new Error('mất mạng')) : Promise.resolve()));
    score.set('menu', null);
    expect(synth).toEqual([]);
    await settle();
    expect([started, synth]).toEqual([[], ['menu']]);
    vi.restoreAllMocks();
  });

  it('báo đòn đi tiếng warn, và file riêng nào code gọi cũng có thật', () => {
    const ctx: CueCtx = { clsOf: () => 'warrior', at: () => null, me: 1, foes: new Map(), teles: new Map() };
    expect(cues({ k: 'tele', tid: 1, kind: 'danger', el: 'ice', shape: { k: 'circle', r: 2 }, x: 1, z: 2, yaw: 0, t0: 0, t1: 1 }, ctx)).toEqual([['warn', { x: 1, z: 2 }, 1, 1.3]]);
    const has = (p: string) => existsSync(new URL(`../../../packages/assets/public/dungeon-audio/${p}`, import.meta.url));
    for (const n of Object.values(SOURCES).flatMap((s) => s.own ?? [])) expect(has(`sfx/${n}.mp3`), n).toBe(true);
    for (const n of Object.keys(SONG_GAIN)) expect(has(`music/${n}.mp3`), n).toBe(true);
  });
});

/** DOM giả đủ cho UI: ghi lại mọi chỗ gán innerHTML */
function fakeDom() {
  const html: string[] = [];
  class El {
    children: any[] = []; className = ''; dataset = {}; hidden = false; style = { setProperty() {} } as any; attrs: any = {};
    value = ''; disabled = false;
    constructor(public tag: string) {}
    classList = { add() {}, remove() {}, toggle() {} };
    append(...k: any[]) { this.children.push(...k); }
    replaceChildren(...k: any[]) { this.children = k; }
    set innerHTML(v: string) { html.push(v); }
    set textContent(v: string) { this.children = [v]; }
    get textContent(): string { return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
    get firstChild() { return this.children[0]; }
    get lastChild() { return this.children.at(-1); }
    querySelector(sel: string): El | null { for (const c of this.children) if (typeof c !== 'string') { if (`.${c.className}` === sel) return c; const d = c.querySelector(sel); if (d) return d; } return null; }
    setAttribute(k: string, v: string) { this.attrs[k] = v; }
    onclick: () => void = () => {};
    addEventListener(t: string, f: () => void) { if (t === 'click') this.onclick = f; } remove() {} focus() {} blur() {} getBoundingClientRect() {} scrollTop = 0; scrollHeight = 0;
  }
  const body = new El('body');
  (body as any).appendChild = (c: any) => { body.append(c); return c; };
  vi.stubGlobal('HTMLElement', El);
  vi.stubGlobal('document', { createElement: (t: string) => new El(t), getElementById: () => null, body });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('location', { origin: 'http://x', pathname: '/' });
  return { body, html };
}

describe('giao diện', () => {
  it('luật CSS của một lớp đứng riêng không đè lên phần khác mượn cùng tên làm trạng thái', () => {
    // viền đỏ toàn màn `.hurt` từng làm ảnh chân dung `.port.hurt` trong suốt và bay khỏi chỗ
    const css = readFileSync(new URL('../client/src/ui/style.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, body]) => sel.split(',').map((s) => ({ s: s.trim(), body })));
    const states = new Set(rules.flatMap(({ s }) => [...s.matchAll(/\.[\w-]+((?:\.[\w-]+)+)/g)].flatMap((m) => m[1].slice(1).split('.'))));
    const clash = rules.filter(({ s, body }) => { const one = /^\.dg \.([\w-]+)$/.exec(s)?.[1]; return one && states.has(one) && /(^|;)\s*(position|inset|opacity|animation|transform)\s*:/.test(body); });
    expect(states.has('hurt')).toBe(true);
    expect(clash.map((c) => c.s)).toEqual([]);
  });

  it('bảng lúc gục: không còn ai cứu thì không đếm giây tới lúc thành hồn ma', () => {
    vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720);
    const note = (help: boolean, souls: number) => {
      const { body } = fakeDom(), ui = createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers);
      ui.hud({ floor: 1, floors: 3, room: 'Sân', souls, soulsMax: 3, me: { cls: 'warrior', hp: 0, mhp: 100, sh: 0, st: PF.DOWN, guard: 1, el: null, dash: 1, carry: null, boons: [], down: 9.4, up: 0, help }, skills: [], mates: [], boss: null, prompt: null, fate: null, signs: [], goal: null, ping: 0, fps: 60 });
      return /Còn \d+ giây nữa là thành hồn ma|Không còn ai cứu, [^.]*?(?:đứng dậy|lửa hồn)(?! để)/.exec(body.textContent)?.[0];
    };
    expect([note(true, 3), note(false, 3), note(false, 1)]).toEqual(['Còn 10 giây nữa là thành hồn ma', 'Không còn ai cứu, tốn một lửa hồn để đứng dậy', 'Không còn ai cứu, đã hết lửa hồn']);
  });

  it('tên chứa HTML chỉ thành chữ', () => {
    const { body, html } = fakeDom();
    const evil = '<img src=x onerror=alert(1)>';
    const ui = createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers);
    ui.rooms([{ code: 'ABCD', host: evil, players: 1, floor: 1, phase: 'lobby', chapter: 1 }]);
    ui.room({ code: 'ABCD', host: 1, phase: 'lobby', floor: 1, souls: 3, chapter: 1, settings: { level: 1, chapter: 1 }, players: [{ id: 1, name: evil, cls: 'mage', skin: 0, ready: false, bot: false, ping: 0, away: false, boons: [] }] }, 1, false);
    ui.chat(evil, evil, false);
    ui.toast(evil);
    ui.over({ chapter: 1, win: true, floor: 3, time: 60, stats: [stat(1, { name: evil })] }, 1);
    expect(body.textContent).toContain(evil);
    expect(html.length).toBeGreaterThan(0);
    expect(html.some((h) => h.includes('onerror'))).toBe(false);
  });

  it('menu nhớ chương và độ khó đã bấm, phòng mới dùng đúng hai thứ đó; giá trị hỏng thì về Chương 1, Vừa', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    const open = () => { const { body } = fakeDom(); return { body, ui: createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers) }; };
    const first = open();
    expect(first.ui.chosen()).toEqual({ chapter: 1, level: 1 });
    const press = (label: string) => { const find = (e: any): any => (e.tag === 'button' && e.textContent.startsWith(label) ? e : e.children?.map((c: any) => (typeof c === 'string' ? null : find(c))).find(Boolean)); find(first.body).onclick(); };
    press('Dễ'); press('Đường Xuống Âm');
    expect([first.ui.chosen(), open().ui.chosen()]).toEqual([{ chapter: 2, level: 0 }, { chapter: 2, level: 0 }]);
    store.set('dungeon.level', '7'); store.set('dungeon.chapter', 'x');
    expect(open().ui.chosen()).toEqual({ chapter: 1, level: 1 });
  });

  it('chương còn ẩn không có ở ô chọn, nút đi tiếp, và máy nhớ nó thì về Chương 1', () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'dungeon.chapter' ? '3' : null), setItem() {} });
    const text = () => {
      const { body } = fakeDom(), ui = createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers);
      ui.over({ chapter: 2, win: true, floor: 3, time: 60, stats: [stat(1, {})] }, 1);
      return [ui.chosen().chapter, body.textContent.split(CHAPTERS[3].name).length - 1];
    };
    const was = CHAPTERS[3].hidden;
    try {
      CHAPTERS[3].hidden = true;
      expect(text()).toEqual([1, 0]);
      delete CHAPTERS[3].hidden;
      // ô chọn ở menu, ở sảnh, và lời đi tiếp
      const [chapter, times] = text();
      expect(chapter).toBe(3); expect(times).toBeGreaterThanOrEqual(3);
    } finally { if (was) CHAPTERS[3].hidden = was; else delete CHAPTERS[3].hidden; }
  });

  it('biển tên theo bệ: chủ phòng mời ra được, chơi một mình không có biển trống', () => {
    const { body } = fakeDom();
    vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720);
    const ui = createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers);
    const player = (id: number, name: string) => ({ id, name, cls: 'archer' as const, skin: 0, ready: true, bot: false, ping: 0, away: id === 2, boons: [] });
    const info = { code: 'ABCD', host: 1, phase: 'lobby' as const, floor: 1, souls: 3, chapter: 1 as const, settings: { level: 1 as const, chapter: 1 as const }, players: [player(1, 'An'), player(2, 'Bình')] };
    const marks = [1, 2, 0, 0].map((id, i) => ({ id, x: 200 * i + 200, y: 300, hx: 0, hy: 0 }));
    ui.room(info, 1, false); ui.seats(marks);
    for (const s of ['An', 'Bình', 'đang rớt mạng', 'Mời ra', 'Mời bạn']) expect(body.textContent).toContain(s);
    ui.room({ ...info, players: [info.players[0]] }, 1, true); ui.seats([marks[0], { ...marks[2] }]);
    const find = (e: any): any => (e.className === 'signs' ? e : e.children?.map(find).find(Boolean));
    expect(find(body).children.map((c: any) => c.hidden)).toEqual([false, true, true, true]);
  });

  const stat = (id: number, o: Partial<RunStats>): RunStats => ({ id, name: `p${id}`, cls: 'mage', dmg: 0, heal: 0, taken: 0, kills: 0, downs: 0, revives: 0, combos: 0, ...o });
  it('mỗi người một danh hiệu', () => {
    const t = titles([stat(1, { revives: 3, dmg: 900 }), stat(2, { dmg: 500 }), stat(3, {})]);
    expect([t.get(1), t.get(2), t.get(3)]).toEqual(['Bác sĩ tuyến đầu', 'Cỗ máy nghiền xương', 'Người sống sót']);
    expect(titles([stat(1, { dmg: 5 }), stat(3, {})], false).get(3)).toBe('Ngã xuống cùng đồng đội');
    expect(titles([stat(3, {})], false).get(3)).toBe('Gục trước ngai vàng');
    // chương 3 thua sớm thì danh hiệu theo tầng, chưa tới tầng cuối thì không nhắc gốc cây của trùm
    expect([1, 2, 3].map((floor) => fallOf({ chapter: 3, floor }))).toEqual(['Gục giữa rừng cọp', 'Gục giữa dòng Bạch Hạc', 'Gục dưới gốc chiên đàn']);
    expect([1, 2, 3].map((floor) => fallOf({ chapter: 1, floor }))).toEqual(Array(3).fill('Gục trước ngai vàng'));
  });

  it('mỗi lượt chỉ cộng một lần', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    expect(progress()).toBeNull();
    const over = { win: true, floor: 3, time: 99, stats: [stat(1, { combos: 4 })] };
    recordRun(over, 1); recordRun(over, 1);
    expect(progress()!.stats.map((s) => s.value)).toEqual(['1', '1', '3', '4']);
    expect([...store.keys()]).toEqual(['dungeon.stats']);
  });
});

describe('thẻ trò', () => {
  const base = { mine: false, name: 'Lộc', hold: '', left: 0, st: 0 } as const;
  it('mọi trò có chữ cho nạn nhân và đồng đội', () => {
    for (const k of Object.keys(TRICK_TEXT) as TrickId[]) {
      expect(TRICK_TEXT[k].victim, k).toBeTruthy();
      expect(TRICK_TEXT[k].ally('Lộc'), k).toBeTruthy();
    }
    expect(trickCard({ ...base, what: 'blind' })!.line).toBe('Lộc bị dắt đi. Bấm G chỉ cổng đúng cho bạn ấy.');
    expect(trickCard({ ...base, what: 'senses', st: PF.MUTE })!.line).toContain('Chạm vào đồng đội');
    expect(trickCard({ ...base, what: null, hold: 'glass' })!.line).toContain('Giữ T');
  });
  it('đồng đội không biết gì về kẻ giả trước unmask', () => {
    expect(trickCard({ ...base, what: 'mimic' })).toBeNull();
    const { body } = fakeDom();
    const ui = createUI(new Proxy({}, { get: () => () => {} }) as UIHandlers);
    const c = { me: 1, nameOf: () => 'Lộc' };
    const view = { what: null, mind: { hold: '', obj: -1, sight: 0, until: 0, left: 0 }, st: 0, now: 0, gone: [{ id: 2, name: 'Lộc', cls: 'mage', ho: 'glass', re: 0 }], gates: [] } as const;
    ui.screen('game');
    ui.event({ k: 'back', id: 2, x: 0, z: 0, how: 'free' }, c);
    ui.tricks({ ...view, gone: [...view.gone], gates: [] });
    expect(body.textContent).not.toMatch(/kẻ giả|gương|Kẻ giả/);
    ui.event({ k: 'unmask', id: 9, pid: 2, x: 0, z: 0, by: 1 }, c);
    expect(body.textContent).toContain('Đó là kẻ giả! Lộc thật đã thoát khỏi gương.');
  });
});
